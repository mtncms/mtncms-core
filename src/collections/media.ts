import {
    sharpTransformer,
    type SharpCollectionConfig,
} from "@payloadcms/transformer-sharp";
import type { CollectionConfig, UploadTransformer } from "payload";

import { anyone, editors, scoped } from "../access.ts";
import { ADMIN_GROUPS } from "../admin/groups.ts";
import { inSpan } from "../telemetry.ts";
import { cacheUploads } from "./shared.ts";

/**
 * Widths each upload is also saved at, as WebP, for `srcset`: from a card
 * on a phone up to a full-width hero on a large screen. Sizes wider than
 * the original are skipped. Changing the names changes database columns.
 */
export const IMAGE_SIZES = [
    ["small", 480],
    ["medium", 960],
    ["large", 1600],
    ["xlarge", 2400],
] as const;

/**
 * The largest file an editor can upload, to any collection, unless the
 * site's Payload config sets its own (`upload.limits.fileSize`).
 */
export const UPLOAD_LIMIT_BYTES = 25 * 1024 * 1024;

/**
 * The most an upload's own file (its `url`, the widest in `srcset`) keeps
 * of a larger image, on each side: a camera's 6000px photo would otherwise
 * be served whole to a large screen. Payload keeps the file as it came,
 * too, as the upload's `original`.
 */
export const MAIN_IMAGE_MAX = 3200;

const imageProcessing: SharpCollectionConfig = {
    resizeOptions: {
        width: MAIN_IMAGE_MAX,
        height: MAIN_IMAGE_MAX,
        fit: "inside",
        withoutEnlargement: true,
    },
    variants: IMAGE_SIZES.map(([name, width]) => ({
        name,
        width,
        formatOptions: { format: "webp", options: { quality: 80 } },
    })),
};

/**
 * A request context key: an upload made with it set to true is stored as
 * it is, with no resized copies. For the seed's sample photo, which is
 * there to be replaced: resizing it is most of the seed's time on a small
 * machine, for copies no one will need for long.
 */
export const ORIGINAL_ONLY_CONTEXT = "mtncmsOriginalOnly";

/**
 * Resizes the media collection's uploads (`IMAGE_SIZES`), except those made
 * with `ORIGINAL_ONLY_CONTEXT` (Payload makes no sizes when the main file's
 * `canTransform` refuses), each file Sharp makes in a span of its own
 * (`sharp small images`). Payload adds the `variants` fields only when
 * a transformer resizes the collection, so it's there on every host,
 * keeping the schema the same everywhere.
 */
export function mediaTransformer(slug: string): UploadTransformer {
    const transformer = sharpTransformer({
        collections: { [slug]: imageProcessing },
    });
    // Changed in place: Payload checks a collection has one Sharp
    // transformer by identity.
    const canTransform = transformer.canTransform;
    transformer.canTransform = (args) =>
        args.operation === "upload" &&
        args.req.context?.[ORIGINAL_ONLY_CONTEXT] === true
            ? false
            : (canTransform?.(args) ?? true);
    // The main file goes through `transformFile`, each size through
    // `transformVariant`, a call per size.
    const transformFile = transformer.transformFile;
    if (transformFile) {
        transformer.transformFile = (args) =>
            sharpSpan(
                args.collectionSlug,
                "original",
                { type: args.file.type, bytes: args.file.size },
                // "continue": the original, kept as it is.
                () => transformFile(args)
            );
    }
    const transformVariant = transformer.transformVariant;
    if (transformVariant) {
        transformer.transformVariant = (args) =>
            sharpSpan(
                args.collectionSlug,
                args.variantName,
                {
                    type: args.originalSource.mimeType,
                    bytes: args.originalSource.sizeInBytes,
                },
                // "skip": a size wider than the original, not made.
                () => transformVariant(args)
            );
    }
    return transformer;
}

/** One file Sharp makes, `size` "original" for the upload's own. */
function sharpSpan<T extends { status: string; file?: File }>(
    collectionSlug: string,
    size: string,
    input: { type: string; bytes: number },
    transform: () => Promise<T>
): Promise<T> {
    const width = IMAGE_SIZES.find(([name]) => name === size)?.[1];
    return inSpan(
        `sharp ${size} ${collectionSlug}`,
        {
            "db.collection.name": collectionSlug,
            "mtncms.image.size": size,
            ...(width && { "mtncms.image.width": width }),
            "mtncms.image.type": input.type,
            "mtncms.image.bytes": input.bytes,
        },
        async (span) => {
            const result = await transform();
            span.setAttribute("mtncms.image.result", result.status);
            if (result.file) {
                span.setAttribute(
                    "mtncms.image.result_bytes",
                    result.file.size
                );
            }
            return result;
        }
    );
}

/**
 * The admin's thumbnail of an upload: its small copy's address as it was
 * saved, else the file's own (an upload stored without copies, as the
 * seed's sample photo is). Payload's own, for a size's name, keeps the
 * copy's address only when it's absolute: a storage that serves files at a
 * path on the site would get Payload's file route in its place, which
 * can't serve them.
 */
function thumbnail({ doc }: { doc: Record<string, unknown> }): string | null {
    const variants = doc.variants as
        Record<string, { url?: unknown } | null | undefined> | undefined;
    const small = variants?.[IMAGE_SIZES[0][0]]?.url;
    if (typeof small === "string" && small) return small;
    return typeof doc.url === "string" && doc.url ? doc.url : null;
}

/** Added only when the Payload config doesn't already have this collection. */
export function createMedia(
    slug: string,
    staticDir?: string
): CollectionConfig {
    return {
        slug,
        labels: { singular: "Image", plural: "Images" },
        admin: { group: ADMIN_GROUPS.files },
        access: {
            read: scoped(anyone),
            create: scoped(editors),
            update: scoped(editors),
            delete: scoped(editors),
        },
        upload: {
            mimeTypes: ["image/*"],
            adminThumbnail: thumbnail,
            modifyResponseHeaders: cacheUploads,
            ...(staticDir ? { staticDir } : {}),
        },
        fields: [
            { name: "alt", type: "text", required: true, localized: true },
        ],
    };
}
