import {
    SpanStatusCode,
    trace,
    type Attributes,
    type Span,
} from "@opentelemetry/api";
import type { Payload } from "payload";

import type { ResortData } from "./data/types.ts";
import type { Resort } from "./options.ts";

/**
 * OpenTelemetry spans for what Next.js doesn't trace itself: Payload's
 * database operations, reads of live resort data, and the media
 * collection's image processing (`collections/media.ts`). Only the API is used
 * here, which does nothing until the site registers an SDK (the site's
 * `instrumentation.ts`), so a site that doesn't trace pays next to nothing.
 */
const tracer = () => trace.getTracer("@mtncms/core");

/** Runs `run` in a span, which records its error and ends when it settles. */
export function inSpan<T>(
    name: string,
    attributes: Attributes,
    run: (span: Span) => Promise<T>
): Promise<T> {
    return tracer().startActiveSpan(name, { attributes }, async (span) => {
        try {
            return await run(span);
        } catch (error) {
            if (!nextControlFlow(error)) {
                if (error instanceof Error) span.recordException(error);
                span.setStatus({
                    code: SpanStatusCode.ERROR,
                    message: errorMessage(error),
                });
            }
            throw error;
        } finally {
            span.end();
        }
    });
}

/**
 * A step of a page's render in a span of its own, `render {name}`, so a
 * trace shows the render's steps and what each waited on, not only the
 * queries under the request. For a site's routes: wrap the body of each
 * `"use cache"` function (after the directive) and anything slow they wait
 * on.
 */
export function traced<T>(
    name: string,
    run: () => Promise<T>,
    attributes: Attributes = {}
): Promise<T> {
    return inSpan(`render ${name}`, attributes, run);
}

/**
 * An error's message, with its causes' and their codes: fetch's says only
 * "fetch failed", and the MtnManager SDK's only that the request failed,
 * so `fetch failed: other side closed (UND_ERR_SOCKET)` says why.
 */
export function errorMessage(error: unknown): string {
    const parts: string[] = [];
    for (let at = error, depth = 0; at != null && depth < 5; depth++) {
        if (!(at instanceof Error)) {
            parts.push(String(at));
            break;
        }
        const { code, cause } = at as { code?: unknown; cause?: unknown };
        parts.push(
            typeof code === "string" ? `${at.message} (${code})` : at.message
        );
        at = cause;
    }
    return parts.join(": ");
}

/**
 * What Next.js throws to stop a render on purpose: `notFound()`,
 * `redirect()`, and a prerender giving up on a dynamic read. Not failures.
 */
function nextControlFlow(error: unknown): boolean {
    const digest = (error as { digest?: unknown } | null)?.digest;
    return (
        typeof digest === "string" &&
        (digest.startsWith("NEXT_") || digest === "DYNAMIC_SERVER_USAGE")
    );
}

/**
 * The database adapter's operations: every query Payload makes goes through
 * one, from the local API, REST, GraphQL and the admin alike. Its SQL is
 * traced under it where the driver is (Postgres's).
 */
const DATABASE_OPERATIONS = [
    "count",
    "countGlobalVersions",
    "countVersions",
    "create",
    "createGlobal",
    "createGlobalVersion",
    "createVersion",
    "deleteMany",
    "deleteOne",
    "deleteVersions",
    "find",
    "findDistinct",
    "findGlobal",
    "findGlobalVersions",
    "findOne",
    "findVersions",
    "queryDrafts",
    "updateGlobal",
    "updateGlobalVersion",
    "updateJobs",
    "updateMany",
    "updateOne",
    "updateVersion",
    "upsert",
] as const;

const TRACED = Symbol.for("mtncms.traced");

/**
 * Wraps each of Payload's database operations in a span, `payload find
 * pages`, with the collection or global it's on. Once per adapter: Payload
 * keeps its instance between reloads in development.
 */
export function traceDatabase(payload: Payload): void {
    const db = payload.db as unknown as Record<PropertyKey, unknown>;
    if (!db || db[TRACED]) return;
    db[TRACED] = true;
    for (const operation of DATABASE_OPERATIONS) {
        const original = db[operation];
        if (typeof original !== "function") continue;
        db[operation] = function (this: unknown, ...args: unknown[]) {
            const target = targetOf(args[0]);
            return inSpan(
                `payload ${operation}${target.name ? ` ${target.name}` : ""}`,
                {
                    "db.system.name": payload.db.name,
                    "db.operation.name": operation,
                    ...(target.name && { "db.collection.name": target.name }),
                    ...(target.global && { "payload.global": true }),
                },
                () => Promise.resolve(original.apply(this, args))
            );
        };
    }
}

function targetOf(args: unknown): { name?: string; global?: boolean } {
    if (!args || typeof args !== "object") return {};
    const { collection, collectionSlug, global, globalSlug, slug } =
        args as Record<string, unknown>;
    // The versions' operations name it `collectionSlug` or `globalSlug`.
    const inCollection = collection ?? collectionSlug;
    if (typeof inCollection === "string") return { name: inCollection };
    // The globals' operations name it `slug`.
    const inGlobal = global ?? globalSlug ?? slug;
    if (typeof inGlobal === "string") return { name: inGlobal, global: true };
    return {};
}

/** Every read of `ResortData`: a new one won't compile until it's here. */
const RESORT_DATA_READS: Record<keyof ResortData, true> = {
    getResort: true,
    getConditions: true,
    getRuns: true,
    getAmenities: true,
    getMenus: true,
    getWebcams: true,
    getTrailMaps: true,
    getParkingLots: true,
    getHours: true,
    getCalendar: true,
    getNews: true,
    getSnowReports: true,
    getWeather: true,
    getLifts: true,
    getTerrainParks: true,
    getSummerTrails: true,
    getPowderAlerts: true,
    listEntities: true,
};

/**
 * `data`, with each read in a span, `data getLifts`, with the resort and
 * source. A read the cache answered has no request under it.
 */
export function traceResortData(
    data: ResortData,
    resort: Resort,
    source: string
): ResortData {
    const traced: Record<string, unknown> = {};
    for (const key of Object.keys(RESORT_DATA_READS) as (keyof ResortData)[]) {
        const read = data[key] as (...args: unknown[]) => unknown;
        traced[key] = (...args: unknown[]) =>
            inSpan(
                `data ${key}`,
                { "mtncms.resort": resort.slug, "mtncms.source": source },
                () => Promise.resolve(read.apply(data, args))
            );
    }
    return traced as unknown as ResortData;
}
