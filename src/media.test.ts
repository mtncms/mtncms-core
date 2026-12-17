import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import {
    BasicTracerProvider,
    InMemorySpanExporter,
    SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { crc32, deflateSync } from "node:zlib";

import type { FileSource, PayloadRequest } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
    createMedia,
    mediaTransformer,
    ORIGINAL_ONLY_CONTEXT,
} from "./collections/media.ts";

function upload(context: Record<string, unknown>) {
    return {
        collectionSlug: "images",
        doc: {},
        mimeType: "image/webp",
        operation: "upload" as const,
        originalDoc: {},
        req: { context } as unknown as PayloadRequest,
    };
}

describe("mediaTransformer", () => {
    it("resizes uploads, except one made to be stored as it is", async () => {
        const transformer = mediaTransformer("images");
        expect(await transformer.canTransform?.(upload({}))).toMatchObject({
            canTransform: true,
        });
        expect(
            await transformer.canTransform?.(
                upload({ [ORIGINAL_ONLY_CONTEXT]: true })
            )
        ).toBe(false);
    });
});

describe("tracing the media collection's image processing", () => {
    const exporter = new InMemorySpanExporter();

    beforeAll(() => {
        context.setGlobalContextManager(
            new AsyncLocalStorageContextManager().enable()
        );
        trace.setGlobalTracerProvider(
            new BasicTracerProvider({
                spanProcessors: [new SimpleSpanProcessor(exporter)],
            })
        );
    });

    afterAll(() => {
        trace.disable();
        context.disable();
    });

    it("puts each file Sharp makes in a span", async () => {
        const transformer = mediaTransformer("images");
        const file = png(1000, 500);
        const req = {
            context: {},
            payload: { collections: {} },
        } as unknown as PayloadRequest;
        const source = fileSource(file);
        await transformer.transformFile?.({
            collectionSlug: "images",
            doc: {},
            file,
            options: undefined,
            originalDoc: {},
            originalSource: source,
            req,
            source,
        });
        for (const variantName of ["small", "xlarge"]) {
            await transformer.transformVariant?.({
                collectionSlug: "images",
                doc: {},
                options: undefined,
                originalSource: source,
                req,
                signal: new AbortController().signal,
                source,
                variantName,
            });
        }
        const spans = exporter.getFinishedSpans().map((span) => ({
            name: span.name,
            attributes: span.attributes,
        }));
        const input = {
            "db.collection.name": "images",
            "mtncms.image.type": "image/png",
            "mtncms.image.bytes": file.size,
        };
        expect(spans).toEqual([
            {
                name: "sharp original images",
                attributes: {
                    ...input,
                    "mtncms.image.size": "original",
                    "mtncms.image.result": "continue",
                    "mtncms.image.result_bytes": expect.any(Number),
                },
            },
            {
                name: "sharp small images",
                attributes: {
                    ...input,
                    "mtncms.image.size": "small",
                    "mtncms.image.width": 480,
                    "mtncms.image.result": "complete",
                    "mtncms.image.result_bytes": expect.any(Number),
                },
            },
            {
                // Wider than the original: not made.
                name: "sharp xlarge images",
                attributes: {
                    ...input,
                    "mtncms.image.size": "xlarge",
                    "mtncms.image.width": 2400,
                    "mtncms.image.result": "skip",
                },
            },
        ]);
    });
});

/** A grey PNG, `width` by `height`, made without Sharp. */
function png(width: number, height: number): File {
    const chunk = (type: string, data: Buffer) => {
        const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(data.length);
        const crc = Buffer.alloc(4);
        crc.writeUInt32BE(crc32(body));
        return Buffer.concat([length, body, crc]);
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.set([8, 0, 0, 0, 0], 8); // 8-bit greyscale
    // Each row: filter type 0, then its pixels.
    const rows = Buffer.alloc((width + 1) * height, 0x80);
    for (let row = 0; row < height; row++) rows[row * (width + 1)] = 0;
    const bytes = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk("IHDR", header),
        chunk("IDAT", deflateSync(rows)),
        chunk("IEND", Buffer.alloc(0)),
    ]);
    return new File([bytes], "photo.png", { type: "image/png" });
}

/** Payload's view of an uploaded file, read from `file`. */
function fileSource(file: File): FileSource {
    const slice = (start = 0, length = file.size - start) =>
        file.slice(start, start + length);
    return {
        filename: file.name,
        mimeType: file.type,
        sizeInBytes: file.size,
        readFileBytes: async ({ startByte, numberOfBytes }) =>
            new Uint8Array(await slice(startByte, numberOfBytes).arrayBuffer()),
        streamFile: async (range) =>
            slice(range?.startByte, range?.numberOfBytes).stream(),
    };
}

describe("the media collection's admin thumbnail", () => {
    const upload = createMedia("images").upload;
    const thumbnail =
        typeof upload === "object" ? upload.adminThumbnail : undefined;
    const of = (doc: Record<string, unknown>) =>
        typeof thumbnail === "function" ? thumbnail({ doc }) : thumbnail;

    it("is the small copy, at the address its storage gave it", () => {
        expect(
            of({
                url: "/files/images/1e51/lift.webp",
                variants: {
                    small: { url: "/files/images/1e51/lift-480x320.webp" },
                },
            })
        ).toBe("/files/images/1e51/lift-480x320.webp");
    });

    it("is the file itself when it has no small copy", () => {
        expect(
            of({
                url: "/files/images/1e51/sample-hero.webp",
                variants: { small: { url: null } },
            })
        ).toBe("/files/images/1e51/sample-hero.webp");
        expect(of({})).toBeNull();
    });
});
