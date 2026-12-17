import type {
    Amenity as SdkAmenity,
    CalendarDay as SdkCalendarDay,
    CurrentWeather as SdkCurrentWeather,
    FullReport,
    Lift as SdkLift,
    LiftSchedule,
    Menu as SdkMenu,
    MenuItem as SdkMenuItem,
    MtnManagerApi,
    Run as SdkRun,
    Schedule,
    SeasonPeriod as SdkSeasonPeriod,
    SnowReport as SdkSnowReport,
    SummerTrail as SdkSummerTrail,
    TerrainPark as SdkTerrainPark,
    Weather as SdkWeather,
    Webcam as SdkWebcam,
} from "@mtnmanager/sdk";

import { ENTITY_TYPES, entityCapability } from "../data/entities.ts";
import { safeHtml } from "../data/html.ts";
import {
    ALLERGENS,
    DIETARY_TAGS,
    type Allergen,
    type DietaryTag,
    type Menu,
    type MenuItem,
} from "../data/types.ts";
import type {
    Amenity,
    CalendarDay,
    CurrentWeather,
    DailyHours,
    DataSource,
    EntityOption,
    EntityType,
    Lift,
    NewsPost,
    OpenCount,
    OpeningSchedule,
    PowderAlerts,
    ResortConditions,
    ResortData,
    ResortInfo,
    Run,
    SnowReport,
    SummerTrail,
    TerrainPark,
    WeatherReport,
    Webcam,
} from "../data/types.ts";
import { apiBaseUrl, createMtnManagerClient } from "./client.ts";
import { MTNMANAGER_LOGO } from "./logo.ts";
import { mtnManagerServiceKeys } from "./serviceKeys.ts";
import { mtnManagerChanges, webhooksOn, type Webhooks } from "./webhooks.ts";
import { MTNMANAGER_WIDGETS, widgetUrl } from "./widgets.ts";

export interface MtnManagerSourceOptions {
    /** Base domain of the public report API. */
    apiBaseDomain?: string;
    /**
     * Whether MtnManager has a webhook endpoint for the site, or a resort's,
     * for a deployment serving several. When it does, it tells the site when
     * the resort's report changes, at `/api/mtnmanager/webhook`, so its pages
     * keep the report longer (an hour, by default, rather than 5 minutes).
     * Each webhook is checked against the keys MtnManager publishes for the
     * resort, so there's no secret to set.
     */
    webhooks?: Webhooks;
}

/** The languages MtnManager writes its text in; it falls back to English. */
export const MTNMANAGER_LOCALES = ["en", "fr", "de", "it", "es"] as const;

/**
 * The resort's MtnCMS settings in MtnManager, with the site's address filled
 * in to connect it: saving it there turns on webhooks and, if the manager
 * chooses, sign-in. MtnManager only fills it in; the manager confirms.
 */
export function mtnManagerSetupUrl(accountUrl: string, siteUrl: string) {
    const url = new URL("/settings/mtncms", accountUrl);
    url.searchParams.set("siteUrl", siteUrl);
    return url.href;
}

/** MtnManager's public report API and hosted widgets. The default source. */
export function mtnManager(options: MtnManagerSourceOptions = {}): DataSource {
    const apiBaseDomain = options.apiBaseDomain ?? "mtnmanager.com";
    return {
        name: "MtnManager",
        capabilities: [
            "conditions",
            "runs",
            "amenities",
            "menus",
            "webcams",
            "webcamDaylight",
            "trailMaps",
            "parkingLots",
            "hours",
            "news",
            "snowReports",
            "weather",
            "lifts",
            "terrainParks",
            "summerTrails",
            "powderAlerts",
            ...ENTITY_TYPES.map(entityCapability),
        ],
        widgets: MTNMANAGER_WIDGETS,
        attribution: {
            name: "MtnManager",
            href: "https://mtnmanager.com",
            logo: { url: MTNMANAGER_LOGO, width: 148, height: 22 },
        },
        locales: MTNMANAGER_LOCALES,
        pushesChanges: (resort) => webhooksOn(options.webhooks, resort),
        changes: mtnManagerChanges(
            options.webhooks,
            mtnManagerServiceKeys(apiBaseDomain),
            { apiBaseDomain }
        ),
        setupUrl: (resort, siteUrl) =>
            mtnManagerSetupUrl(apiBaseUrl(resort, { apiBaseDomain }), siteUrl),
        connect: (resort, { cache, attributionRequired, locale }) =>
            mtnManagerData(
                createMtnManagerClient(resort, {
                    apiBaseDomain,
                    cache,
                    attributionRequired,
                }),
                apiBaseUrl(resort, { apiBaseDomain }),
                locale
            ),
    };
}

/**
 * `baseUrl` is the resort's API, which the browser calls itself: guests sign
 * up for text alerts there, and webcams' earlier images load from it.
 * `locale` picks the language of the news and other text MtnManager writes.
 */
export function mtnManagerData(
    api: MtnManagerApi,
    baseUrl: string,
    locale?: string
): ResortData {
    // Next.js keys its cache on the request's headers, so each language is
    // cached separately.
    const request = { acceptLanguage: locale };
    // One request for everything the report holds (the resort, its status
    // and news, snow, lifts, runs, parks, trails, parking and hours), so
    // the page's sections agree with each other and a render asks once:
    // once per connection (a render, a seed), as Next.js's cache does within
    // a render but nothing does outside one. Only amenities, webcams, trail
    // maps and the weather have endpoints of their own.
    // A failed request isn't kept, so the next call tries again.
    let pending: Promise<FullReport> | undefined;
    const report = () =>
        (pending ??= api.getFullReport(request).catch((error: unknown) => {
            pending = undefined;
            throw error;
        }));
    // The weather has its own endpoint, kept the same way.
    let pendingWeather: Promise<SdkWeather[]> | undefined;
    const weather = () =>
        (pendingWeather ??= api.getWeather(request).catch((error: unknown) => {
            pendingWeather = undefined;
            throw error;
        }));
    return {
        getResort: async () => toResortInfo(await report()),
        getConditions: async (options) => {
            // The conditions show without the weather rather than not at all.
            const [full, current] = await Promise.all([
                report(),
                options?.weather ? weather().catch(() => []) : [],
            ]);
            return toConditions(full, current);
        },
        getRuns: async () => (await report()).runs.map(toRun),
        getAmenities: async () =>
            (await api.getAmenities(request)).map(toAmenity),
        getMenus: async () => (await api.getMenus(request)).map(toMenu),
        getWebcams: async () =>
            (await api.getWebcams(request)).map((webcam) =>
                toWebcam(webcam, baseUrl)
            ),
        getTrailMaps: async () =>
            (await api.getTrailMaps(request)).map((map) => ({
                id: map.uuid,
                name: map.name,
                url: widgetUrl(map.hostedUrl, locale),
            })),
        getParkingLots: async () =>
            (await report()).parkingLots.map((lot) => ({
                id: lot.uuid,
                name: lot.name,
                status: lot.status,
                capacity: lot.capacity,
                shuttle: lot.shuttle,
                paid: lot.paid,
                reservationRequired: lot.reservationRequired,
            })),
        getHours: async () =>
            (await report()).hours.schedules.map(toOpeningSchedule),
        getCalendar: async () =>
            (await report()).hours.calendarDays.map(toCalendarDay),
        getNews: async () => toNews(await report()),
        getSnowReports: async () => toSnowReports(await report()),
        getWeather: async () => toWeather(await weather()),
        getLifts: async () => {
            const { lifts, hours } = await report();
            return lifts.map((lift) => toLift(lift, hours.liftSchedules));
        },
        getTerrainParks: async () =>
            (await report()).terrainParks.map(toTerrainPark),
        getSummerTrails: async () =>
            (await report()).summerTrails.map(toSummerTrail),
        getPowderAlerts: async () => toPowderAlerts(await report(), baseUrl),
        listEntities: (type) => listEntities(api, type),
    };
}

export function toResortInfo(report: FullReport): ResortInfo {
    return {
        name: report.resort.name,
        timezone: report.resort.timezone,
        units:
            report.resort.unitPreference === "imperial" ? "imperial" : "metric",
        region: report.resort.region === "eu" ? "eu" : "na",
    };
}

/**
 * Text alerts, offered when the resort's account has them. Guests sign up
 * on the resort's API host, which takes requests from any site, and agree to
 * the privacy policy the API names; without one, there's nothing to agree to.
 */
export function toPowderAlerts(
    report: FullReport,
    baseUrl: string
): PowderAlerts {
    const alerts = report.status.powderAlerts;
    const privacyPolicyUrl = alerts?.privacyPolicyUrl ?? "";
    return {
        offered: alerts?.text === true && privacyPolicyUrl !== "",
        signupUrl: `${baseUrl}/api/notifications/v1/text/powder/signup`,
        privacyPolicyUrl,
    };
}

/** `entries` is the weather from its own endpoint, `getWeather()`. */
export function toConditions(
    report: FullReport,
    entries: SdkWeather[] = []
): ResortConditions {
    const { status } = report;
    const snow = resortWide(report.snow);
    const weather = resortWide(entries);

    return {
        units:
            report.resort.unitPreference === "imperial" ? "imperial" : "metric",
        season:
            status.season === "summer" || status.season === "closed"
                ? status.season
                : "winter",
        previousSeason: seasonPeriod(status.previousSeason),
        nextSeason: seasonPeriod(status.nextSeason),
        hoursToday: dailyHours(status),
        lifts: count(status.lifts),
        runs: count(status.runs),
        groomedRuns: status.runs.groomed,
        terrainParks: count(status.terrainParks),
        summerTrails: count(status.summerTrails),
        // MtnManager counts a groom as an update to runs and terrain parks.
        updatedAt: {
            lifts: status.lifts.updatedAt.toISOString(),
            runs: status.runs.updatedAt.toISOString(),
            terrainParks: status.terrainParks.updatedAt.toISOString(),
            summerTrails: status.summerTrails.updatedAt.toISOString(),
        },
        snow: snow
            ? {
                  baseDepthCm: snow.baseDepthCm,
                  baseDepthIn: snow.baseDepthIn,
                  snowfallCm: snow.snowfallCm,
                  snowfallIn: snow.snowfallIn,
              }
            : null,
        weather: weather
            ? {
                  temperatureC: weather.current.metric.temperature,
                  temperatureF: weather.current.imperial.temperature,
                  windKph: weather.current.metric.windSpeed,
                  windMph: weather.current.imperial.windSpeed,
                  windDirection: weather.current.windDirectionCardinal,
                  condition: weather.current.conditionCode,
                  conditionText: weather.current.condition,
              }
            : null,
    };
}

/**
 * The resort-wide entry, or else the first area's, for resorts that only
 * report per area. The app picks the same one.
 */
function resortWide<
    T extends { areaUuid?: string | null; areaDisplayOrder?: number | null },
>(entries: T[]): T | undefined {
    const byArea = (entry: T) => entry.areaDisplayOrder ?? 0;
    return (
        entries.find((entry) => !entry.areaUuid) ??
        entries.reduce<T | undefined>(
            (first, entry) =>
                !first || byArea(entry) < byArea(first) ? entry : first,
            undefined
        )
    );
}

function dailyHours(hours: {
    opensAt?: string | null;
    closesAt?: string | null;
}): DailyHours | null {
    return hours.opensAt && hours.closesAt
        ? { opens: hours.opensAt, closes: hours.closesAt }
        : null;
}

function seasonPeriod(
    period: SdkSeasonPeriod | null | undefined
): ResortConditions["previousSeason"] {
    if (!period || period.seasonType === "closed") return null;
    return {
        season: period.seasonType === "summer" ? "summer" : "winter",
        // The SDK reads "2026-04-15" as midnight UTC.
        startsOn: period.startsOn.toISOString().slice(0, 10),
        endsOn: period.endsOn.toISOString().slice(0, 10),
    };
}

/** Nothing when the resort doesn't report what's open. */
function count(counts: {
    open?: number | null;
    total?: number | null;
}): OpenCount | null {
    return counts.open == null || counts.total == null
        ? null
        : { open: counts.open, total: counts.total };
}

export function toRun(run: SdkRun): Run {
    return {
        id: run.uuid,
        name: run.name,
        number: run.number,
        difficulty: run.difficulty,
        status: run.status,
        groomedToday: run.groomedToday,
        nightSkiing: run.nightSkiing,
        snowmaking: run.snowmaking,
        conditionNotes: run.conditionNotes,
        imageUrls: (run.images ?? []).map((image) => image.url),
        areaId: run.areaUuid,
        areaName: run.areaName,
        areaOrder: run.areaDisplayOrder,
    };
}

/**
 * The primary news feed. A resort can publish several; the snow report
 * shows the primary one, as MtnManager's hosted report does.
 */
export function toNews(report: FullReport): NewsPost | null {
    const { news } = report.status;
    const primary = news.find((feed) => feed.isPrimary) ?? news[0];
    const html = safeHtml(primary?.html ?? "").trim();
    return primary && html
        ? { html, updatedAt: primary.updatedAt.toISOString() }
        : null;
}

/** The resort-wide report first, then the areas' in area order. */
export function toSnowReports(report: FullReport): SnowReport[] {
    const order = (snow: SdkSnowReport) =>
        snow.areaUuid
            ? (snow.areaDisplayOrder ?? Number.MAX_SAFE_INTEGER)
            : Number.MIN_SAFE_INTEGER;
    return [...report.snow]
        .sort((a, b) => order(a) - order(b))
        .map((snow) => ({
            areaId: snow.areaUuid,
            areaName: snow.areaName,
            areaOrder: snow.areaDisplayOrder,
            baseDepthCm: snow.baseDepthCm,
            baseDepthIn: snow.baseDepthIn,
            snowfallCm: snow.snowfallCm,
            snowfallIn: snow.snowfallIn,
            surface: [
                snow.surfaceCondition,
                snow.secondarySurfaceCondition,
            ].filter((condition) => condition != null),
            reportedAt: snow.reportedAt.toISOString(),
        }));
}

/**
 * The resort-wide weather and forecast, with each area's current weather.
 * Resorts that only report per area get the first area's.
 */
export function toWeather(entries: SdkWeather[]): WeatherReport | null {
    const main = resortWide(entries);
    if (!main) return null;
    return {
        current: toCurrentWeather(main.current),
        areas: entries
            .filter((entry) => entry !== main && entry.areaUuid)
            .map((entry) => ({
                ...toCurrentWeather(entry.current),
                areaName: entry.areaName ?? "Unnamed area",
            })),
        hourly: upcomingHours(main).map((hour) => ({
            time: hour.timestamp.toISOString(),
            condition: hour.conditionCode,
            temperatureC: hour.metric.temperature,
            temperatureF: hour.imperial.temperature,
            precipitationChance: hour.precipitationProbability,
        })),
        daily: main.dailyForecast.map((day) => ({
            // The SDK reads "2026-12-05" as midnight UTC.
            date: day.date.toISOString().slice(0, 10),
            condition: day.conditionCode,
            highC: day.metric.temperatureHigh,
            highF: day.imperial.temperatureHigh,
            lowC: day.metric.temperatureLow,
            lowF: day.imperial.temperatureLow,
            snowfallCm: day.metric.snowfallTotal,
            snowfallIn: day.imperial.snowfallTotal,
        })),
    };
}

function toCurrentWeather(current: SdkCurrentWeather): CurrentWeather {
    return {
        description: current.condition,
        condition: current.conditionCode,
        temperatureC: current.metric.temperature,
        temperatureF: current.imperial.temperature,
        feelsLikeC: current.metric.feelsLike,
        feelsLikeF: current.imperial.feelsLike,
        windKph: current.metric.windSpeed,
        windMph: current.imperial.windSpeed,
        windDirection:
            current.windDirectionCardinal ??
            (current.windDirection == null
                ? null
                : `${Math.round(current.windDirection)}°`),
    };
}

/** The forecast from the hour of the current weather on. */
function upcomingHours(weather: SdkWeather) {
    const hour = 60 * 60 * 1000;
    const from = Math.floor(weather.current.timestamp.getTime() / hour) * hour;
    return weather.hourlyForecast.filter(
        (forecast) => forecast.timestamp.getTime() >= from
    );
}

/** `liftSchedules`: the report's lift hours, when the resort sets them. */
export function toLift(
    lift: SdkLift,
    liftSchedules: readonly LiftSchedule[] = []
): Lift {
    const schedules =
        liftSchedules.find((entry) => entry.uuid === lift.uuid)?.schedules ??
        [];
    return {
        id: lift.uuid,
        name: lift.name,
        type: lift.liftType,
        highSpeed: lift.highSpeed,
        capacity: lift.capacity,
        status: lift.status,
        waitMinutes: lift.waitTimeMinutes,
        hours:
            lift.opensAt && lift.closesAt
                ? { opens: lift.opensAt, closes: lift.closesAt }
                : null,
        schedules: schedules.map(toOpeningSchedule),
        lengthM: lift.lengthM,
        lengthFt: lift.lengthFt,
        verticalRiseM: lift.verticalRiseM,
        verticalRiseFt: lift.verticalRiseFt,
        rideMinutes: lift.travelTime,
        imageUrls: (lift.images ?? []).map((image) => image.url),
        areaId: lift.areaUuid,
        areaName: lift.areaName,
        areaOrder: lift.areaDisplayOrder,
    };
}

export function toTerrainPark(park: SdkTerrainPark): TerrainPark {
    return {
        id: park.uuid,
        name: park.name,
        status: park.status,
        groomedToday: park.groomedToday,
        conditionNotes: park.conditionNotes,
        features: park.features.map((feature) => ({
            id: feature.uuid,
            name: feature.name,
            type: FEATURE_TYPES.has(feature.featureType)
                ? feature.featureType
                : null,
            size: feature.size,
            status: feature.status,
            imageUrls: (feature.images ?? []).map((image) => image.url),
        })),
        imageUrls: (park.images ?? []).map((image) => image.url),
        areaId: park.areaUuid,
        areaName: park.areaName,
        areaOrder: park.areaDisplayOrder,
    };
}

/** The SDK's feature types, without its stand-in for one it doesn't know. */
const FEATURE_TYPES = new Set<string>(["jump", "box", "rail", "other"]);

export function toSummerTrail(trail: SdkSummerTrail): SummerTrail {
    return {
        id: trail.uuid,
        name: trail.name,
        uses: trail.activities,
        difficulty: trail.difficulty,
        difficultyType: trail.difficultyType,
        status: trail.status,
        conditionNotes: trail.conditionNotes,
        imageUrls: (trail.images ?? []).map((image) => image.url),
        areaId: trail.areaUuid,
        areaName: trail.areaName,
        areaOrder: trail.areaDisplayOrder,
    };
}

/**
 * `baseUrl` is the resort's API, from which the browser loads a webcam's
 * earlier images itself: it takes requests from any site, and its answer is
 * what `Webcam.historyUrl` promises.
 */
export function toWebcam(webcam: SdkWebcam, baseUrl: string): Webcam {
    return {
        id: webcam.uuid,
        name: webcam.name,
        imageUrl: webcam.latestImageUrl,
        thumbnailUrl: webcam.latestThumbUrl || null,
        elevationM: webcam.elevationM,
        elevationFt: webcam.elevationFt,
        updatedAt: webcam.lastFrameAt,
        historyUrl: webcam.hasHistory
            ? `${baseUrl}/api/v1/report/webcam/${encodeURIComponent(webcam.uuid)}/history`
            : null,
        // Daylight counts civil twilight, and is always so for a resort
        // without a location.
        daylight:
            webcam.isDaylight === false && webcam.latestDaylightImageUrl
                ? {
                      imageUrl: webcam.latestDaylightImageUrl,
                      thumbhash: webcam.latestDaylightThumbhash || null,
                  }
                : null,
        areaId: webcam.areaUuid,
        areaName: webcam.areaName,
        areaOrder: webcam.areaDisplayOrder,
    };
}

export function toAmenity(amenity: SdkAmenity): Amenity {
    return {
        id: amenity.uuid,
        name: amenity.name,
        slug: amenity.slug,
        category: amenity.category,
        description: amenity.description,
        imageUrls: (amenity.images ?? []).map((image) => image.url),
        ...(amenity.logoUrl && { logoUrl: amenity.logoUrl }),
        status: amenity.status,
        hasHours: amenity.hasOperatingHours,
        hoursToday: dailyHours(amenity),
        // Current schedules first, then those starting later.
        schedules: [
            ...amenity.schedules.filter((schedule) => schedule.inEffect),
            ...amenity.schedules.filter((schedule) => !schedule.inEffect),
        ].map((schedule) => ({
            ...toOpeningSchedule(schedule),
            inEffect: schedule.inEffect,
        })),
        ...(amenity.bookingUrl && { bookingUrl: amenity.bookingUrl }),
    };
}

export function toMenu(menu: SdkMenu): Menu {
    const units = minorUnits(menu.currency);
    const price = (cents: number) => cents / 10 ** units;
    return {
        id: menu.uuid,
        amenityId: menu.amenityUuid,
        name: menu.name,
        description: menu.description,
        language: knownLanguage(menu.language),
        currency: menu.currency,
        // MtnManager numbers days from Sunday.
        servedAt: menu.availability.map((window) => ({
            days: window.days
                .map((day) => SUNDAY_FIRST[day])
                .filter((day): day is string => Boolean(day)),
            opens: window.start,
            closes: window.end,
        })),
        validFrom: menu.validFrom ?? null,
        validUntil: menu.validUntil ?? null,
        sections: menu.sections.map((section) => ({
            id: section.uuid,
            name: section.name,
            description: section.description,
            items: section.items.map((item) => toMenuItem(item, price)),
        })),
        pdf: menu.pdf
            ? {
                  url: menu.pdf.url,
                  size: menu.pdf.fileSize,
                  language: knownLanguage(menu.pdf.language),
              }
            : null,
    };
}

function toMenuItem(
    item: SdkMenuItem,
    price: (cents: number) => number
): MenuItem {
    return {
        id: item.uuid,
        name: item.name,
        description: item.description,
        price: item.price == null ? null : price(item.price),
        variants: item.variants.map((variant) => ({
            label: variant.label,
            price: price(variant.price),
        })),
        // Values a newer MtnManager adds are left out until MtnCMS knows them.
        dietary: item.dietary.filter(isDietaryTag),
        dietaryOptions: item.dietaryOptions.filter(isDietaryTag),
        allergens: item.allergens.filter(isAllergen),
        labels: item.labels,
        imageUrl: item.imageUrl ?? null,
        featured: item.featured,
        soldOut: item.soldOut,
    };
}

function isDietaryTag(value: string): value is DietaryTag {
    return (DIETARY_TAGS as readonly string[]).includes(value);
}

function isAllergen(value: string): value is Allergen {
    return (ALLERGENS as readonly string[]).includes(value);
}

/** The SDK's stand-in for a language it doesn't know isn't one. */
function knownLanguage(language: string): string | undefined {
    return /^[a-z]{2}(-[A-Z]{2})?$/.test(language) ? language : undefined;
}

/** How many decimal places a currency's prices have: 2 for USD, 0 for JPY. */
export function minorUnits(currency: string): number {
    try {
        return (
            new Intl.NumberFormat("en", {
                style: "currency",
                currency,
            }).resolvedOptions().maximumFractionDigits ?? 2
        );
    } catch {
        return 2;
    }
}

const SUNDAY_FIRST = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];

export function toOpeningSchedule(schedule: Schedule): OpeningSchedule {
    return {
        days: schedule.daysOfWeek.filter((day) => WEEKDAYS.has(day)),
        opens: schedule.opensAt,
        closes: schedule.closesAt,
        // The SDK reads "2026-12-01" as midnight UTC.
        validFrom: schedule.effectiveFrom.toISOString().slice(0, 10),
        validThrough: schedule.effectiveTo.toISOString().slice(0, 10),
    };
}

export function toCalendarDay(day: SdkCalendarDay): CalendarDay {
    return {
        // The SDK reads "2026-12-05" as midnight UTC.
        date: day.date.toISOString().slice(0, 10),
        open: day.isOpen,
        hours: day.isOpen ? dailyHours(day) : null,
        closure:
            day.closureReason && CLOSURE_REASONS.has(day.closureReason)
                ? day.closureReason
                : null,
        amenities: (day.amenities ?? []).map((amenity) => ({
            id: amenity.uuid,
            name: amenity.name,
            hours: dailyHours(amenity),
        })),
        lifts: (day.lifts ?? []).map((lift) => ({
            id: lift.uuid,
            name: lift.name,
            hours: dailyHours(lift),
        })),
    };
}

/** The SDK's codes, without its stand-in for one it doesn't know. */
const CLOSURE_REASONS = new Set<string>([
    "extreme_cold",
    "high_winds",
    "snow_conditions",
    "mechanical_issues",
]);

const WEEKDAYS = new Set<string>([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]);

/** Every entity of a type the resort shows publicly, in MtnManager's order. */
async function listEntities(
    api: MtnManagerApi,
    type: EntityType
): Promise<EntityOption[]> {
    switch (type) {
        case "area":
            return listAreas(api);
        case "lift":
            return toOptions(await api.getLifts({}));
        case "run":
            return toOptions(await api.getRuns({}));
        case "terrain_park":
            return toOptions(await api.getTerrainParks({}));
        case "summer_trail":
            return toOptions(await api.getSummerTrails({}));
        case "parking_lot":
            return toOptions(await api.getParkingLots({}));
        case "amenity":
            return toOptions(await api.getAmenities({}));
        case "webcam":
            return toOptions(await api.getWebcams({}));
        case "trail_map":
            return toOptions(await api.getTrailMaps({}));
    }
}

/** Areas have no endpoint of their own; they come from what's in them. */
async function listAreas(api: MtnManagerApi): Promise<EntityOption[]> {
    const [lifts, runs, summerTrails] = await Promise.all([
        api.getLifts({}),
        api.getRuns({}),
        api.getSummerTrails({}),
    ]);
    const areas = new Map<string, { label: string; order: number }>();
    for (const item of [...lifts, ...runs, ...summerTrails]) {
        if (item.areaUuid && !areas.has(item.areaUuid)) {
            areas.set(item.areaUuid, {
                label: item.areaName ?? "Unnamed area",
                order: item.areaDisplayOrder ?? Number.MAX_SAFE_INTEGER,
            });
        }
    }
    return [...areas.entries()]
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([value, { label }]) => ({ value, label }));
}

function toOptions(items: { uuid: string; name: string }[]): EntityOption[] {
    return items.map((item) => ({ value: item.uuid, label: item.name }));
}
