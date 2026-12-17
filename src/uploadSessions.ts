import type { CollectionConfig, Config, StorageAdapter } from "payload";

/** Payload's slug for it (`uploadSessionsCollectionSlug`). */
export const UPLOAD_SESSIONS_COLLECTION = "payload-upload-sessions";

/**
 * Payload keeps a browser's upload to a bucket in a collection of its own,
 * which it adds only when an upload collection's storage uploads in
 * segments: an S3 bucket's, when it's enabled. So a site with local files
 * would have a schema without the table, and moving to a bucket would be
 * a schema change its migrations don't make. This storage entry, last in
 * the list, adds the same collection when no adapter made Payload add it,
 * so every site's schema has it, whatever its storage.
 *
 * A copy of Payload's `getUploadSessionsCollection()`, which it doesn't
 * export, without its endpoints: nothing uploads in segments without a
 * bucket. `uploadSessions.test.ts` fails when Payload's changes.
 */
export function uploadSessionsStorage(): StorageAdapter {
    return {
        name: "mtncms-upload-sessions",
        collections: [],
        init: (config: Config): Config =>
            config.collections?.some(
                ({ slug, upload }) =>
                    slug === UPLOAD_SESSIONS_COLLECTION ||
                    (typeof upload === "object" &&
                        upload.uploadInstructions?.segmented)
            )
                ? config
                : {
                      ...config,
                      collections: [
                          ...(config.collections ?? []),
                          uploadSessionsCollection(),
                      ],
                  },
    };
}

const denyAccess = () => false;

function uploadSessionsCollection(): CollectionConfig {
    return {
        slug: UPLOAD_SESSIONS_COLLECTION,
        access: {
            create: denyAccess,
            delete: denyAccess,
            read: denyAccess,
            update: denyAccess,
        },
        admin: { hidden: true },
        authorship: false,
        fields: [
            {
                name: "status",
                type: "select",
                index: true,
                options: [
                    "pending",
                    "active",
                    "completed",
                    "failed",
                    "cancelled",
                ],
                required: true,
            },
            {
                name: "ownerCollection",
                type: "text",
                index: true,
                required: true,
            },
            { name: "ownerID", type: "text", index: true, required: true },
            { name: "collectionSlug", type: "text", required: true },
            {
                name: "operation",
                type: "select",
                options: ["create", "update"],
                required: true,
            },
            { name: "targetID", type: "text" },
            { name: "reservedFilename", type: "text", index: true },
            {
                name: "reservationKey",
                type: "text",
                required: true,
                unique: true,
            },
            { name: "file", type: "json", required: true },
            { name: "storage", type: "json", required: true },
            { name: "transfer", type: "json", required: true },
            { name: "error", type: "json" },
            { name: "intent", type: "json" },
            {
                name: "cancelReason",
                type: "select",
                options: ["user", "expired"],
            },
            { name: "documentID", type: "text" },
            { name: "expiresAt", type: "date", index: true, required: true },
            { name: "lastActivityAt", type: "date", required: true },
            { name: "finalizingUntil", type: "date" },
            { name: "fileReferencesValidUntil", type: "date" },
            { name: "storageCompletedAt", type: "date" },
            { name: "completedAt", type: "date" },
            { name: "cancelledAt", type: "date" },
            { name: "cleanupCompletedAt", type: "date", index: true },
            { name: "stagingCleanupDueAt", type: "date", index: true },
            { name: "stagingCleanupAttempts", type: "number" },
        ],
        graphQL: false,
        lockDocuments: false,
        versions: false,
    };
}
