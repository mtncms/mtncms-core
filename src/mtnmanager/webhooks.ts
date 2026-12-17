import { createPublicKey, verify } from "crypto";

import type { ChangeReceiver, ChangeResult } from "../data/types.ts";
import type { LiveFacet } from "../liveCache.ts";
import type { Resort } from "../options.ts";
import { apiBaseUrl } from "./client.ts";
import {
    ServiceKeysUnavailable,
    type ServiceKey,
    type ServiceKeys,
} from "./serviceKeys.ts";

/**
 * MtnManager's webhooks, which tell a site its resort's report changed:
 * MtnManager sends `report.changed` once it has cleared its own cache, so
 * what the site loads next is the new report. They follow Standard
 * Webhooks (https://www.standardwebhooks.com):
 *
 * - `webhook-id`: the message's, the same on every retry;
 * - `webhook-timestamp`: when this attempt was sent, in Unix seconds;
 * - `webhook-signature`: `v1a,` and the base64 Ed25519 signature of
 *   `{id}.{timestamp}.{body}`, space-separated when there are several,
 *   made with the resort's key (`serviceKeys.ts`).
 *
 * The body: `{ type: "report.changed", timestamp, data: { account,
 * resource_types } }`, where `account` is the resort's slug and
 * `resource_types` what changed, as MtnManager's audit log names them
 * (`RESOURCE_TYPES`).
 *
 * MtnManager also sends `user.deleted` when one of the resort's users is
 * deleted: `{ type: "user.deleted", timestamp, data: { account, user } }`,
 * where `user` is their uuid, the `sub` they sign in to the site with. The
 * site deletes the user their sign-in made.
 */
export const WEBHOOK_PATH = "/mtnmanager/webhook";

/**
 * What a change to each of MtnManager's resource types touches on a site:
 * parts of the report (`LiveFacet`), the weather, or every page. Types not
 * here touch nothing a site shows: those it doesn't read (custom data, the
 * app's banners), and any MtnManager adds later, which a site can't show
 * until MtnCMS reads them, and maps them here.
 */
export const RESOURCE_TYPES: Record<
    string,
    readonly LiveFacet[] | "weather" | "everything"
> = {
    // The resort's name, units, features and text alerts; a custom
    // hostname is in every image's and webcam's address.
    account: "everything",
    custom_hostname: "everything",
    lift: ["lifts"],
    lift_hours: ["lifts"],
    run: ["runs"],
    // A run's or park's grooming is its latest record.
    grooming_record: ["runs", "terrainParks"],
    terrain_park: ["terrainParks"],
    terrain_park_feature: ["terrainParks"],
    summer_trail: ["summerTrails"],
    // Their names group what's in them.
    area: [
        "lifts",
        "runs",
        "summerTrails",
        "terrainParks",
        "snowReports",
        "webcams",
    ],
    snow_report: ["snowReports"],
    snow_accumulation: ["snowReports"],
    news: ["news"],
    parking_lot: ["parkingLots"],
    amenity: ["amenities"],
    amenity_hours: ["amenities"],
    amenity_menu: ["amenities"],
    operating_hours: ["hours"],
    webcam: ["webcams"],
    trail_map: ["trailMaps"],
    // Sites only show parks', features' and amenities' images.
    image: ["terrainParks", "amenities"],
    weather_provider: "weather",
};

/**
 * What a change to `types` touches, or all of the report and the webcams
 * when MtnManager didn't say.
 */
export function changeOf(
    types: unknown
): Pick<
    Extract<ChangeResult, { ok: true }>,
    "kinds" | "facets" | "everything"
> {
    if (!Array.isArray(types)) return { kinds: ["report", "webcams"] };
    const facets = new Set<LiveFacet>();
    let weather = false;
    for (const type of types) {
        const touches =
            typeof type === "string" && Object.hasOwn(RESOURCE_TYPES, type)
                ? RESOURCE_TYPES[type]
                : [];
        if (touches === "everything") return { kinds: [], everything: true };
        if (touches === "weather") weather = true;
        else for (const facet of touches) facets.add(facet);
    }
    return {
        kinds: weather ? ["weather"] : [],
        ...(facets.size && { facets: [...facets] }),
    };
}

/** How far a webhook's timestamp may be from now, either way. */
export const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

/** Whether MtnManager sends a resort's site webhooks. */
export type Webhooks =
    boolean | ((resort: Resort) => boolean | Promise<boolean>);

/** Whether `webhooks` are on for `resort`. */
export async function webhooksOn(
    webhooks: Webhooks | undefined,
    resort: Resort
): Promise<boolean> {
    const on =
        typeof webhooks === "function" ? await webhooks(resort) : webhooks;
    return on === true;
}

/** The largest webhook taken: MtnManager's are a few hundred bytes. */
export const MAX_WEBHOOK_BYTES = 64 * 1024;

const SIGNATURE_PREFIX = "v1a,";
const SIGNATURE_BYTES = 64;

/** A webhook's signed content, and the signatures it came with. */
export interface SignedWebhook {
    message: Buffer;
    signatures: Buffer[];
}

/**
 * What a request's headers say was signed, or undefined when they're not a
 * signed webhook from within the tolerance of `now` (ms). Checked first: it
 * costs nothing, where checking the signature may mean fetching keys.
 */
export function readWebhook(
    headers: Headers,
    body: string,
    now: number = Date.now()
): SignedWebhook | undefined {
    const id = headers.get("webhook-id");
    const timestamp = Number(headers.get("webhook-timestamp"));
    const header = headers.get("webhook-signature");
    if (!id || !Number.isInteger(timestamp) || !header) return undefined;
    if (Math.abs(now / 1000 - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
        return undefined;
    }
    const signatures = header
        .split(" ")
        .filter((signature) => signature.startsWith(SIGNATURE_PREFIX))
        .map((signature) =>
            Buffer.from(signature.slice(SIGNATURE_PREFIX.length), "base64")
        )
        .filter((signature) => signature.length === SIGNATURE_BYTES);
    if (!signatures.length) return undefined;
    return { message: Buffer.from(`${id}.${timestamp}.${body}`), signatures };
}

/** Whether one of `keys` made one of the webhook's signatures. */
export function signedBy(
    { message, signatures }: SignedWebhook,
    keys: ServiceKey[]
): boolean {
    return keys.some((key) => {
        const publicKey = createPublicKey({ key: { ...key }, format: "jwk" });
        return signatures.some((signature) =>
            verify(null, message, publicKey, signature)
        );
    });
}

export interface MtnManagerChangesOptions {
    /** The domain resorts' accounts are subdomains of. */
    apiBaseDomain?: string;
    /** The time, in ms: a test's own. */
    now?: () => number;
}

/** Receives MtnManager's webhooks for each resort's site. */
export function mtnManagerChanges(
    webhooks: Webhooks | undefined,
    keys: ServiceKeys,
    {
        apiBaseDomain = "mtnmanager.com",
        now = Date.now,
    }: MtnManagerChangesOptions = {}
): ChangeReceiver {
    return {
        path: WEBHOOK_PATH,
        receive: async (request, resort): Promise<ChangeResult> => {
            if (!(await webhooksOn(webhooks, resort))) {
                return refused(404, "This site doesn't take webhooks.");
            }
            // The headers first, before anyone's body is read.
            if (!readWebhook(request.headers, "", now())) {
                return refused(401, "The signature doesn't match.");
            }
            const length = Number(request.headers.get("content-length"));
            if (length > MAX_WEBHOOK_BYTES) {
                return refused(413, "The webhook is too large.");
            }
            const body = await request.text();
            if (Buffer.byteLength(body) > MAX_WEBHOOK_BYTES) {
                return refused(413, "The webhook is too large.");
            }
            const signed = readWebhook(request.headers, body, now());
            if (!signed) return refused(401, "The signature doesn't match.");
            let verified: boolean;
            try {
                verified =
                    signedBy(signed, await keys.get(resort.slug)) ||
                    signedBy(signed, await keys.refresh(resort.slug));
            } catch (error) {
                if (!(error instanceof ServiceKeysUnavailable)) throw error;
                // MtnManager sends it again.
                return refused(503, "The resort's keys aren't available.");
            }
            if (!verified) return refused(401, "The signature doesn't match.");
            let message: {
                type?: unknown;
                data?: {
                    account?: unknown;
                    resource_types?: unknown;
                    user?: unknown;
                } | null;
            };
            try {
                message = JSON.parse(body) as typeof message;
            } catch {
                return refused(400, "Send JSON.");
            }
            if (message.data?.account !== resort.slug) {
                return refused(403, "This is another resort's site.");
            }
            if (message.type === "user.deleted") {
                const { user } = message.data;
                if (typeof user !== "string" || !user) {
                    return refused(400, "Say which user was deleted.");
                }
                // The issuer MtnManager's sign-in has for the resort
                // (`mtnManagerSignIn()`): the site deletes the user only if
                // it signs in there.
                return {
                    ok: true,
                    kinds: [],
                    removedUsers: {
                        issuer: apiBaseUrl(resort, { apiBaseDomain }),
                        subjects: [user],
                    },
                };
            }
            if (message.type !== "report.changed")
                return { ok: true, kinds: [] };
            // A retry is acted on again, which only clears the cache once
            // more: telling it from a repeat of one that's still running,
            // or that failed, isn't worth the risk of losing a change.
            return { ok: true, ...changeOf(message.data.resource_types) };
        },
    };
}

function refused(
    status: 400 | 401 | 403 | 404 | 413 | 503,
    error: string
): ChangeResult {
    return { ok: false, status, error };
}
