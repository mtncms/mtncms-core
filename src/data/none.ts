import type { DataSource, ResortData } from "./types.ts";

/**
 * The source of a site without live resort data (`dataSource: null`). It
 * provides nothing, so the admin offers only the blocks that need nothing
 * from a source, and tells editors that the others need `suggested`, e.g.
 * "MtnManager". Nothing calls its data: every method needs a capability.
 */
export function withoutLiveData(suggested: string): DataSource {
    return {
        name: suggested,
        connected: false,
        capabilities: [],
        connect: () => NO_DATA,
    };
}

const unavailable = () =>
    Promise.reject(new Error("MtnCMS: this site has no live resort data"));

const NO_DATA: ResortData = {
    getResort: unavailable,
    getConditions: unavailable,
    getRuns: unavailable,
    getAmenities: unavailable,
    getMenus: unavailable,
    getWebcams: unavailable,
    getTrailMaps: unavailable,
    getParkingLots: unavailable,
    getHours: unavailable,
    getCalendar: unavailable,
    getNews: unavailable,
    getSnowReports: unavailable,
    getWeather: unavailable,
    getLifts: unavailable,
    getTerrainParks: unavailable,
    getSummerTrails: unavailable,
    getPowderAlerts: unavailable,
    listEntities: unavailable,
};
