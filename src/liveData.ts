import type { ConditionsOptions, ResortData } from "./data/types.ts";
import {
    facetTag,
    type CachePlan,
    type LiveFacet,
    type LiveKind,
} from "./liveCache.ts";
import { declareLifetime } from "./pageLifetime.ts";

/** What each read is: its kind of data, and the facets it shows. */
type Read = { kind: LiveKind; facets: readonly LiveFacet[] };

/**
 * Every read a page can make, so a new one doesn't compile without saying
 * what a change to it touches. The conditions' are the caller's
 * (`ConditionsOptions.facets`). What has no facets (the resort's name and
 * units, its text alerts) changes with its account, which clears the
 * whole site.
 */
const READS: Record<Exclude<keyof ResortData, "listEntities">, Read> = {
    getResort: { kind: "report", facets: [] },
    getConditions: { kind: "report", facets: [] },
    getRuns: { kind: "report", facets: ["runs"] },
    getAmenities: { kind: "report", facets: ["amenities"] },
    // Shown on amenities' pages, so cleared with them.
    getMenus: { kind: "report", facets: ["amenities"] },
    getWebcams: { kind: "webcams", facets: ["webcams"] },
    getTrailMaps: { kind: "report", facets: ["trailMaps"] },
    getParkingLots: { kind: "report", facets: ["parkingLots"] },
    getHours: { kind: "report", facets: ["hours"] },
    // Amenities' and lifts' hours are on the calendar too.
    getCalendar: { kind: "report", facets: ["hours", "amenities", "lifts"] },
    getNews: { kind: "report", facets: ["news"] },
    getSnowReports: { kind: "report", facets: ["snowReports"] },
    getWeather: { kind: "weather", facets: [] },
    getLifts: { kind: "report", facets: ["lifts"] },
    getTerrainParks: { kind: "report", facets: ["terrainParks"] },
    getSummerTrails: { kind: "report", facets: ["summerTrails"] },
    getPowderAlerts: { kind: "report", facets: [] },
};

/** What the conditions show of the report, all told. */
const CONDITIONS_FACETS: readonly LiveFacet[] = [
    "hours",
    "lifts",
    "runs",
    "terrainParks",
    "summerTrails",
    "snowReports",
];

/**
 * `data`, telling the page being rendered how long it may be kept for each
 * kind of data it reads (`plan.page()`), or briefly when a read fails: the
 * page then renders without that section, and shouldn't be kept so. The
 * page is also tagged with what it shows of the report (`facetTag()`), so
 * a change clears only the pages that show it.
 */
export function withLifetimes(data: ResortData, plan: CachePlan): ResortData {
    const slug = plan.slug;
    function read<T>(reads: Read[], load: () => Promise<T>): Promise<T> {
        const declared = Promise.all(
            reads.map(({ kind, facets }) =>
                declareLifetime(
                    [
                        ...plan.tags(kind),
                        ...facets.map((facet) => facetTag(slug, facet)),
                    ],
                    plan.page(kind)
                )
            )
        );
        return Promise.all([load(), declared]).then(
            ([value]) => value,
            async (error: unknown) => {
                await declareLifetime(plan.tags(), plan.failed());
                throw error;
            }
        );
    }
    const wrap =
        <K extends keyof typeof READS>(method: K) =>
        () =>
            read<Awaited<ReturnType<ResortData[K]>>>([READS[method]], () =>
                (
                    data[method] as () => Promise<
                        Awaited<ReturnType<ResortData[K]>>
                    >
                ).call(data)
            );

    return {
        getResort: wrap("getResort"),
        getConditions: (options?: ConditionsOptions) =>
            read(
                [
                    {
                        kind: "report",
                        facets: options?.facets ?? CONDITIONS_FACETS,
                    },
                    ...(options?.weather
                        ? [{ kind: "weather" as const, facets: [] }]
                        : []),
                ],
                () => data.getConditions(options)
            ),
        getRuns: wrap("getRuns"),
        getAmenities: wrap("getAmenities"),
        getMenus: wrap("getMenus"),
        getWebcams: wrap("getWebcams"),
        getTrailMaps: wrap("getTrailMaps"),
        getParkingLots: wrap("getParkingLots"),
        getHours: wrap("getHours"),
        getCalendar: wrap("getCalendar"),
        getNews: wrap("getNews"),
        getSnowReports: wrap("getSnowReports"),
        getWeather: wrap("getWeather"),
        getLifts: wrap("getLifts"),
        getTerrainParks: wrap("getTerrainParks"),
        getSummerTrails: wrap("getSummerTrails"),
        getPowderAlerts: wrap("getPowderAlerts"),
        // For the admin's entity picker, which no page caches.
        listEntities: (type) => data.listEntities(type),
    };
}
