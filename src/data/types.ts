/**
 * MtnCMS's own model of a resort's live data. It follows MtnManager's shape,
 * but blocks and pages only ever see these types, so any source that can
 * fill them in can power a site.
 */

import type { FetchCache, LiveFacet, LiveKind } from "../liveCache.ts";
import type { Resort } from "../options.ts";

export type UnitPreference = "metric" | "imperial";

/** Which trail signs the resort uses: North American or European. */
export type Region = "na" | "eu";

/** Opening and closing times on one day, local 24-hour "HH:MM". */
export interface DailyHours {
    opens: string;
    closes: string;
}

export interface ResortInfo {
    name: string;
    /** IANA time zone, e.g. America/Denver. */
    timezone: string;
    units: UnitPreference;
    /** North American when not given. */
    region?: Region | null;
}

export interface OpenCount {
    open: number;
    total: number;
}

export interface SnowTotals {
    overnight: number;
    last24h: number;
    last48h: number;
    last7days: number;
    seasonTotal: number;
}

/** One of the resort's seasons, from its scheduled operating hours. */
export interface SeasonPeriod {
    season: "winter" | "summer";
    /** Its first day, "YYYY-MM-DD" at the resort. */
    startsOn: string;
    /** Its last day, "YYYY-MM-DD" at the resort. */
    endsOn: string;
}

/** The resort as a whole right now: what the hero's conditions card shows. */
export interface ResortConditions {
    units: UnitPreference;
    season: "winter" | "summer" | "closed";
    /** The last season to end before today, if there was one. */
    previousSeason?: SeasonPeriod | null;
    /** The next season to start after today, if one is scheduled. */
    nextSeason?: SeasonPeriod | null;
    /**
     * Today's scheduled hours, or null when the resort doesn't open today.
     * Shown instead of whether it's open right now, which a cached page
     * would soon get wrong.
     */
    hoursToday?: DailyHours | null;
    lifts?: OpenCount | null;
    runs?: OpenCount | null;
    /** Runs groomed in the last 24 hours, when the resort reports grooming. */
    groomedRuns?: number | null;
    terrainParks?: OpenCount | null;
    summerTrails?: OpenCount | null;
    /**
     * When the resort last updated each, ISO 8601: a change of status, or
     * grooming. Apart from the counts, since a resort that reports grooming
     * but not what's open still updates its runs.
     */
    updatedAt?: {
        lifts?: string | null;
        runs?: string | null;
        terrainParks?: string | null;
        summerTrails?: string | null;
    } | null;
    snow?: {
        baseDepthCm?: number | null;
        baseDepthIn?: number | null;
        snowfallCm: SnowTotals;
        snowfallIn: SnowTotals;
    } | null;
    weather?: {
        temperatureC: number;
        temperatureF: number;
        windKph: number;
        windMph: number;
        windDirection?: string | null;
        /** What it's doing outside, e.g. "PartlyCloudy" or "HeavySnow". */
        condition?: WeatherCondition | null;
        /**
         * The same in words, in the page's language, e.g. "Partly cloudy",
         * when the source writes it.
         */
        conditionText?: string | null;
    } | null;
}

/**
 * The current weather, in MtnManager's codes. A source that can't tell
 * leaves it out; one MtnCMS doesn't know is shown as cloudy.
 */
export type WeatherCondition =
    | "Clear"
    | "MostlyClear"
    | "PartlyCloudy"
    | "MostlyCloudy"
    | "Cloudy"
    | "Foggy"
    | "Haze"
    | "Smoky"
    | "Breezy"
    | "Windy"
    | "BlowingDust"
    | "Drizzle"
    | "Rain"
    | "HeavyRain"
    | "SunShowers"
    | "FreezingDrizzle"
    | "FreezingRain"
    | "Sleet"
    | "Hail"
    | "Flurries"
    | "SunFlurries"
    | "Snow"
    | "HeavySnow"
    | "Blizzard"
    | "BlowingSnow"
    | "WintryMix"
    | "IsolatedThunderstorms"
    | "ScatteredThunderstorms"
    | "Thunderstorms"
    | "StrongStorms"
    | "Hurricane"
    | "TropicalStorm"
    | "Hot"
    | "Frigid"
    | (string & {});

export type RunDifficulty = "beginner" | "intermediate" | "advanced" | "expert";

/** Where something is on the mountain, for grouping by area. */
export interface InArea {
    areaId?: string | null;
    areaName?: string | null;
    areaOrder?: number | null;
}

export interface Run extends InArea {
    id: string;
    name: string;
    number?: number | null;
    difficulty: RunDifficulty | string;
    /** "on_hold" is closed for now, e.g. for wind; "unknown" when not said. */
    status: "open" | "closed" | "on_hold" | "unknown" | (string & {});
    groomedToday: boolean;
    nightSkiing: boolean;
    snowmaking: boolean;
    conditionNotes: string;
    /** Photos of the run, the main one first. */
    imageUrls?: string[];
}

/** What a lift carries people in, in MtnManager's codes. */
export type LiftType =
    | "gondola"
    | "tram"
    | "eight_pack"
    | "six_pack"
    | "quad"
    | "triple"
    | "double"
    | "magic_carpet"
    | "t_bar"
    | "platter"
    | "rope_tow"
    | "funicular"
    | "other"
    | (string & {});

export interface Lift extends InArea {
    id: string;
    name: string;
    type: LiftType;
    highSpeed: boolean;
    /** People per cabin or chair, when the resort has said. */
    capacity?: number | null;
    /** "on_hold" is stopped for now, e.g. for wind; "unknown" when not said. */
    status: "open" | "closed" | "on_hold" | "unknown" | (string & {});
    /** The current wait at the bottom, when the resort reports one. */
    waitMinutes?: number | null;
    /** Today's scheduled hours; null when it has none today. */
    hours?: DailyHours | null;
    /**
     * Its weekly hours, current and upcoming, when the resort sets lifts'
     * own; empty or missing when it doesn't.
     */
    schedules?: OpeningSchedule[];
    lengthM?: number | null;
    lengthFt?: number | null;
    verticalRiseM?: number | null;
    verticalRiseFt?: number | null;
    /** How long the ride takes, when the resort has said. */
    rideMinutes?: number | null;
    /** Photos of the lift, the main one first. */
    imageUrls?: string[];
}

export interface TerrainPark extends InArea {
    id: string;
    name: string;
    /** "on_hold" is closed for now, e.g. for wind; "unknown" when not said. */
    status: "open" | "closed" | "on_hold" | "unknown" | (string & {});
    /** Groomed in the last 24 hours, when the resort reports grooming. */
    groomedToday?: boolean;
    conditionNotes: string;
    features: TerrainParkFeature[];
    /** Photos of the park, the main one first. */
    imageUrls?: string[];
}

export interface TerrainParkFeature {
    id: string;
    name: string;
    /** What it is, when the resort has said. */
    type?: "jump" | "box" | "rail" | "other" | (string & {}) | null;
    /** Small to extra large, when the resort has said. */
    size?: "s" | "m" | "l" | "xl" | (string & {}) | null;
    status: "open" | "closed" | "unknown" | (string & {});
    /** Photos of the feature, the main one first. */
    imageUrls?: string[];
}

export type SummerTrailUse =
    | "hiking"
    | "mountain_biking"
    | "e_biking"
    | "gravel_biking"
    | "trail_running"
    | "on_leash_dogs"
    | "off_leash_dogs"
    | "horseback_riding";

export interface SummerTrail extends InArea {
    id: string;
    name: string;
    /** What it's for; often several. */
    uses: (SummerTrailUse | (string & {}))[];
    difficulty?: RunDifficulty | (string & {}) | null;
    /**
     * The system `difficulty` is rated in, when not the usual one: a
     * mountain bike trail's technical or freeride rating.
     */
    difficultyType?: "mtb_technical" | "mtb_freeride" | (string & {}) | null;
    /** "on_hold" is closed for now, e.g. for wind; "unknown" when not said. */
    status: "open" | "closed" | "on_hold" | "unknown" | (string & {});
    conditionNotes: string;
    /** Photos of the trail, the main one first. */
    imageUrls?: string[];
}

/** The resort's daily update, e.g. what's new on the mountain this morning. */
export interface NewsPost {
    /**
     * Formatted text from the source, safe to put on the page as is: a
     * source passes what it's given through `safeHtml()`.
     */
    html: string;
    /** ISO 8601. */
    updatedAt: string;
}

/**
 * How the snow feels, in MtnManager's (and the ski industry's) codes, e.g.
 * "PP" for packed powder.
 */
export type SurfaceCondition =
    | "BS"
    | "CO"
    | "FG"
    | "HP"
    | "IP"
    | "IS"
    | "LG"
    | "MG"
    | "P"
    | "PP"
    | "SC"
    | "TC"
    | "V"
    | "WG"
    | "WP"
    | (string & {});

/** The latest snow report, for the whole resort or (with an area) part of it. */
export interface SnowReport extends InArea {
    baseDepthCm?: number | null;
    baseDepthIn?: number | null;
    snowfallCm: SnowTotals;
    snowfallIn: SnowTotals;
    /** At most two, the main one first. */
    surface: SurfaceCondition[];
    /** ISO 8601. */
    reportedAt: string;
}

export interface CurrentWeather {
    /** In words, e.g. "Light snow". */
    description: string;
    condition?: WeatherCondition | null;
    temperatureC: number;
    temperatureF: number;
    feelsLikeC?: number | null;
    feelsLikeF?: number | null;
    windKph: number;
    windMph: number;
    windDirection?: string | null;
}

export interface HourlyForecast {
    /** The start of the hour, ISO 8601. */
    time: string;
    condition?: WeatherCondition | null;
    temperatureC: number;
    temperatureF: number;
    /** Chance of rain or snow, 0–100. */
    precipitationChance?: number | null;
}

export interface DailyForecast {
    /** "YYYY-MM-DD" at the resort. */
    date: string;
    condition?: WeatherCondition | null;
    highC: number;
    highF: number;
    lowC: number;
    lowF: number;
    snowfallCm?: number | null;
    snowfallIn?: number | null;
}

/** The weather at the resort, with a forecast. */
export interface WeatherReport {
    current: CurrentWeather;
    /** The current weather in each area that reports its own. */
    areas: (CurrentWeather & { areaName: string })[];
    /** The next hours, from the current one. */
    hourly: HourlyForecast[];
    /** The next days, from today. */
    daily: DailyForecast[];
}

/** A lodge, restaurant, shop or service. The Amenities collection is built on these. */
export interface Amenity {
    id: string;
    name: string;
    slug: string;
    /** One of AMENITY_CATEGORIES, or "other". */
    category: string;
    description: string;
    imageUrls: string[];
    /**
     * Its logo, a transparent PNG apart from its photos, when it has one.
     * It's for a light background, so it's shown on a light tile.
     */
    logoUrl?: string;
    /**
     * Open or closed now; "on_hold" is closed for now, e.g. for wind.
     * "unknown", or missing, when the source doesn't say.
     */
    status?: "open" | "closed" | "on_hold" | "unknown" | (string & {});
    /** Whether it keeps opening hours at all (a ski patrol hut may not). */
    hasHours: boolean;
    /** Today's scheduled hours, or null when it's closed today. */
    hoursToday?: DailyHours | null;
    /** Opening hours: current ones, then upcoming. */
    schedules: AmenitySchedule[];
    /**
     * Where to book it, an https:// link. Either opened as it is, or, for a
     * place to stay, a template in Google Hotel Ads' variables that the
     * booking form fills with the guest's stay (`render/booking.ts`).
     */
    bookingUrl?: string;
}

/** A dietary property of a menu item. */
export const DIETARY_TAGS = [
    "vegetarian",
    "vegan",
    "gluten_free",
    "dairy_free",
    "nut_free",
    "halal",
    "kosher",
    "spicy",
] as const;

export type DietaryTag = (typeof DIETARY_TAGS)[number];

/** The 14 allergens EU law requires restaurants to declare. */
export const ALLERGENS = [
    "gluten",
    "crustaceans",
    "eggs",
    "fish",
    "peanuts",
    "soybeans",
    "milk",
    "tree_nuts",
    "celery",
    "mustard",
    "sesame",
    "sulphites",
    "lupin",
    "molluscs",
] as const;

export type Allergen = (typeof ALLERGENS)[number];

/**
 * One of an amenity's menus, in the visitor's language where the source has
 * it. Either sections of items, or a PDF.
 */
export interface Menu {
    id: string;
    /** The amenity serving it: an `Amenity`'s `id`. */
    amenityId: string;
    name: string;
    description: string;
    /** The language it's in, e.g. "fr", when the source says. */
    language?: string;
    /** ISO 4217 code the prices are in, e.g. "USD". */
    currency: string;
    /** When it's served; empty for whenever the amenity is open. */
    servedAt: MenuServing[];
    /** Its season's first and last days, "YYYY-MM-DD", if it has one. */
    validFrom?: string | null;
    validUntil?: string | null;
    /** A structured menu's sections, in order. Empty for a PDF menu. */
    sections: MenuSection[];
    /** A PDF menu's file. */
    pdf?: MenuPdf | null;
}

/** A time of the week a menu is served, in the resort's time zone. */
export interface MenuServing {
    /** e.g. "Monday", as `OpeningSchedule.days`. */
    days: string[];
    /** "HH:MM"; `closes` is earlier for a window past midnight. */
    opens: string;
    closes: string;
}

/** A menu's section, e.g. "Starters". */
export interface MenuSection {
    id: string;
    /** Empty for a menu of one unnamed section. */
    name: string;
    description: string;
    items: MenuItem[];
}

export interface MenuItem {
    id: string;
    name: string;
    description: string;
    /** In the currency's units, e.g. 18.5; null for none ("market price"). */
    price: number | null;
    /** Prices by size, e.g. a glass and a bottle. */
    variants: { label: string; price: number }[];
    /** What the item is. */
    dietary: DietaryTag[];
    /** What it can be made on request; never one of `dietary`. */
    dietaryOptions: DietaryTag[];
    allergens: Allergen[];
    /** Free-form badges, e.g. "Local". */
    labels: string[];
    imageUrl?: string | null;
    /** A house special. */
    featured: boolean;
    soldOut: boolean;
}

export interface MenuPdf {
    url: string;
    /** In bytes. */
    size?: number;
    /** The PDF's language, e.g. "en", when the source says. */
    language?: string;
}

/** An amenity's weekly hours, like the resort's own. */
export interface AmenitySchedule extends OpeningSchedule {
    /** Whether it applies today; otherwise it starts later. */
    inEffect: boolean;
}

export interface ParkingLot {
    id: string;
    name: string;
    status: "open" | "closed" | "full" | string;
    /** Number of spaces, if known. */
    capacity?: number | null;
    shuttle: boolean;
    paid: boolean;
    reservationRequired: boolean;
}

export interface Webcam extends InArea {
    id: string;
    name: string;
    /** The newest image. */
    imageUrl: string;
    /** A smaller copy of it, for galleries. */
    thumbnailUrl?: string | null;
    elevationM?: number | null;
    elevationFt?: number | null;
    /** When the newest image was taken, ISO 8601. */
    updatedAt?: string | null;
    /**
     * Where the browser loads its earlier images, when the source keeps
     * them: a public GET, open to any origin, answering JSON
     * `{ frames: [{ captured_at, image_url, thumb_url?, thumbhash? }] }`,
     * `captured_at` in ISO 8601. The frames can come in any order, from as
     * far back as the source offers.
     */
    historyUrl?: string | null;
    /**
     * The last image taken in daylight, while it's dark at the resort: none
     * in daylight, or from a source without `webcamDaylight`. Its
     * `thumbhash`, or its `imageUrl`, matches its frame in the history.
     */
    daylight?: { imageUrl: string; thumbhash?: string | null } | null;
}

/** One of a webcam's earlier images, as the viewer has it. */
export interface WebcamFrame {
    /** ISO 8601. */
    capturedAt: string;
    imageUrl: string;
    thumbnailUrl?: string | null;
    /** A ThumbHash of it, which identifies the frame. */
    thumbhash?: string | null;
}

/**
 * One of the resort's regular opening schedules, e.g. weekends 9:00–16:00
 * from December 1 to April 12. Current and upcoming schedules are listed.
 */
export interface OpeningSchedule {
    /** English day names, e.g. ["Saturday", "Sunday"]. */
    days: string[];
    /** Local 24-hour times, "HH:MM". */
    opens: string;
    closes: string;
    /** The first and last day it applies, "YYYY-MM-DD". */
    validFrom: string;
    validThrough: string;
}

/** Why the resort is closed on a day it was scheduled to open. */
export type ClosureReason =
    | "extreme_cold"
    | "high_winds"
    | "snow_conditions"
    | "mechanical_issues"
    | (string & {});

/** One day on the resort's calendar. */
export interface CalendarDay {
    /** "YYYY-MM-DD" at the resort. */
    date: string;
    open: boolean;
    /** Its hours, when it's open and they're set. */
    hours?: DailyHours | null;
    /** Why it's closed, when the resort has said. */
    closure?: ClosureReason | null;
    /** Amenities' hours that day; null hours when one is closed. */
    amenities: { id: string; name: string; hours: DailyHours | null }[];
    /**
     * Lifts' hours that day, when the resort sets lifts' own, in the
     * lifts' order; null hours when one is closed.
     */
    lifts?: { id: string; name: string; hours: DailyHours | null }[];
}

/**
 * Text alerts guests sign up for, sent when fresh snow falls. The browser
 * posts the sign-up to `signupUrl` itself, as JSON:
 * `{ phone, threshold, unit, locale }`, the phone in E.164 ("+14035550123"),
 * the snowfall in the 24 hours `threshold` whole `unit`s ("in" or "cm").
 * The response's status says how it went: 202, a confirmation text is on its
 * way (or the number was already signed up); 400, the number isn't valid;
 * 422, it can't be texted (it may have opted out); 403 or 404, the resort
 * has no text alerts; 429, too many attempts.
 */
export interface PowderAlerts {
    /** Whether the resort offers them; the admin offers the block if so. */
    offered: boolean;
    signupUrl: string;
    /**
     * The policy the guest agrees to, as whoever sends the texts; empty when
     * there's none, and then the form isn't shown.
     */
    privacyPolicyUrl: string;
}

export interface TrailMap {
    id: string;
    name: string;
    /**
     * The page to embed for an interactive map, in the visitor's language,
     * from a source with `widgets`.
     */
    url?: string;
}

/** Things a page can point at with an entity field. */
export type EntityType =
    | "area"
    | "lift"
    | "run"
    | "terrain_park"
    | "summer_trail"
    | "parking_lot"
    | "amenity"
    | "webcam"
    | "trail_map";

export interface EntityOption {
    value: string;
    label: string;
}

/** What a source can provide. Blocks needing more are hidden in the admin. */
export type Capability =
    | "conditions"
    | "runs"
    | "amenities"
    /** Amenities' menus. */
    | "menus"
    | "webcams"
    /** Webcams say when it's dark, with their last daylight image. */
    | "webcamDaylight"
    | "trailMaps"
    | "parkingLots"
    | "hours"
    | "news"
    | "snowReports"
    | "weather"
    | "lifts"
    | "terrainParks"
    | "summerTrails"
    | "powderAlerts"
    | EntityCapability;

/** Entity types a source can list in the admin's entity picker. */
export type EntityCapability = `entities:${EntityType}`;

/** What `getConditions()` loads besides the report. */
export interface ConditionsOptions {
    /** The current weather, as `ResortConditions.weather`. */
    weather?: boolean;
    /**
     * What the caller shows of them, e.g. `conditionsFacets()` of its
     * metrics: its page is cleared when one of these changes. Every facet
     * of the conditions when left out. Sources ignore it.
     */
    facets?: readonly LiveFacet[];
}

/** One resort's data, from one source. */
export interface ResortData {
    getResort(): Promise<ResortInfo>;
    /**
     * Today's conditions. Their `weather` is only filled when `options`
     * asks for it: it changes more often than the rest, so a page that
     * reads it is kept for less time.
     */
    getConditions(options?: ConditionsOptions): Promise<ResortConditions>;
    getRuns(): Promise<Run[]>;
    getAmenities(): Promise<Amenity[]>;
    /** Every amenity's current menus, by amenity, then in its order. */
    getMenus(): Promise<Menu[]>;
    getWebcams(): Promise<Webcam[]>;
    getTrailMaps(): Promise<TrailMap[]>;
    getParkingLots(): Promise<ParkingLot[]>;
    /** The resort's opening schedules. */
    getHours(): Promise<OpeningSchedule[]>;
    /** The days the resort has scheduled, in order. */
    getCalendar(): Promise<CalendarDay[]>;
    /** The resort's latest update, or null when there's none. */
    getNews(): Promise<NewsPost | null>;
    /** The resort-wide report first, then the areas', in area order. */
    getSnowReports(): Promise<SnowReport[]>;
    /** Null when the resort has no weather. */
    getWeather(): Promise<WeatherReport | null>;
    getLifts(): Promise<Lift[]>;
    getTerrainParks(): Promise<TerrainPark[]>;
    getSummerTrails(): Promise<SummerTrail[]>;
    /** The resort's text alerts, and how to sign up for them. */
    getPowderAlerts(): Promise<PowderAlerts>;
    listEntities(type: EntityType): Promise<EntityOption[]>;
}

/**
 * Embeddable widgets (iframes) a source hosts. Optional: the blocks that
 * embed them only exist when the source has them.
 */
export interface Widgets {
    /** The `type` of the message widgets post to report their height. */
    heightMessage: string;
}

/** The footer's "Powered by" credit for a source. */
export interface Attribution {
    /** The logo's alt text, e.g. "MtnManager". */
    name: string;
    href: string;
    /**
     * White, for the footer's dark background. A data URL works without a
     * file in the site's public folder.
     */
    logo: { url: string; width: number; height: number };
}

export interface ConnectOptions {
    /**
     * How to cache a request for a kind of data: for Next.js's `fetch()`,
     * `next: { revalidate, tags }`, and `day` sent with it (as a header),
     * so a day's responses are never reused the next.
     */
    cache(kind: LiveKind): FetchCache;
    /**
     * Called whenever the source learns whether this resort must show its
     * `attribution`, e.g. from a response header. Until it's told otherwise,
     * a site shows it.
     */
    attributionRequired?(required: boolean): void;
    /**
     * The visitor's language, a BCP 47 tag such as "fr" or "fr-CA", for
     * text the source writes itself. A source that doesn't have it falls
     * back to its own default.
     */
    locale?: string;
}

/**
 * Where a site's live resort data comes from. MtnCMS ships one,
 * `mtnManager()`; another source implements the same interface.
 */
export interface DataSource {
    /** Shown to editors, e.g. "MtnManager". */
    name: string;
    /**
     * False for the stand-in on a site without live data (see
     * `withoutLiveData()`): `name` is then the source editors are told to
     * connect for the blocks the admin doesn't offer.
     */
    connected?: boolean;
    /**
     * What `connect()`'s data can provide. Methods for anything not listed
     * are never called.
     */
    capabilities: readonly Capability[];
    widgets?: Widgets;
    /**
     * The languages `connect()`'s `locale` can ask for, e.g. ["en", "fr"].
     * Left out when the source has one language.
     */
    locales?: readonly string[];
    /** Credited in the footer, unless the source says a resort needn't be. */
    attribution?: Attribution;
    /** The data for one resort. */
    connect(resort: Resort, options: ConnectOptions): ResortData;
    /**
     * Whether the source tells the site when `resort`'s data changes
     * (`changes`), so its pages can keep it longer. Without it, it doesn't.
     */
    pushesChanges?(resort: Resort): boolean | Promise<boolean>;
    /** How the source tells the site its data changed. */
    changes?: ChangeReceiver;
    /**
     * Where a manager connects `resort`'s site to the source, with the
     * site's address (`siteUrl`) filled in, for the admin's link to it while
     * the site doesn't sign in with the source.
     */
    setupUrl?(resort: Resort, siteUrl: string): string;
}

/**
 * An endpoint the source calls when a resort's data changes, at
 * `/api{path}`. MtnCMS clears what changed from the cache, and deletes the
 * users the source deleted.
 */
export interface ChangeReceiver {
    /** e.g. "/mtnmanager/webhook". */
    path: string;
    /**
     * Checks a request is the source's, for `resort` (the request's site),
     * and reads what changed, which is cleared, and which users were
     * deleted. A repeat of one already acted on can say nothing changed.
     */
    receive(request: ChangeRequest, resort: Resort): Promise<ChangeResult>;
}

/** What a `ChangeReceiver` reads of a request. */
export interface ChangeRequest {
    headers: Headers;
    /** The body, as sent: signatures are over its bytes. */
    text(): Promise<string>;
}

export type ChangeResult =
    | {
          ok: true;
          /** Whole kinds of data: every page that reads one is cleared. */
          kinds: LiveKind[];
          /**
           * Parts of the report, for a source that can tell: only the pages
           * that show one are cleared (`facetTag()`).
           */
          facets?: LiveFacet[];
          /**
           * Something every page shows changed, e.g. the resort's name: the
           * whole site is cleared.
           */
          everything?: boolean;
          /**
           * Users the source deleted, as the sign-in provider with this
           * `issuer` names them (their ID tokens' `sub`). A site that signs
           * in with that provider deletes the users it made for them.
           */
          removedUsers?: { issuer: string; subjects: string[] };
      }
    | { ok: false; status: 400 | 401 | 403 | 404 | 413 | 503; error: string };

export function hasCapability(
    source: Pick<DataSource, "capabilities">,
    capability: Capability
): boolean {
    return source.capabilities.includes(capability);
}
