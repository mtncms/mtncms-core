import { ENTITY_TYPES, entityCapability } from "../data/entities.ts";
import type {
    Amenity,
    AmenitySchedule,
    CalendarDay,
    Capability,
    DataSource,
    EntityOption,
    EntityType,
    Lift,
    Menu,
    MenuItem,
    OpeningSchedule,
    ParkingLot,
    ResortConditions,
    ResortData,
    Run,
    SnowReport,
    SummerTrail,
    TerrainPark,
    Webcam,
    WeatherReport,
} from "../data/types.ts";
import { SHOWCASE_PHOTO_WEBP } from "./photos.ts";

/**
 * What the showcase's resort is doing today:
 *
 * - `open`: a winter day, with something of everything (the default)
 * - `summer`: the summer season, with trails open and no snow
 * - `closed`: between seasons, with the next one scheduled
 * - `empty`: open, but the source has nothing to say: no lifts, runs,
 *   snow, weather or news, for the blocks' empty states
 */
export type ShowcaseState = "open" | "summer" | "closed" | "empty";

export const SHOWCASE_STATES: readonly ShowcaseState[] = [
    "open",
    "summer",
    "closed",
    "empty",
];

export function isShowcaseState(value: unknown): value is ShowcaseState {
    return SHOWCASE_STATES.includes(value as ShowcaseState);
}

export const SHOWCASE_RESORT = {
    name: "Showcase Mountain",
    timezone: "America/Denver",
} as const;

/** The IDs of the showcase source's entities, for blocks that pick them. */
export const SHOWCASE_IDS = {
    trailMaps: ["map-winter", "map-summer"],
    webcams: ["cam-summit", "cam-base", "cam-park", "cam-lake"],
    /** A webcam a block can name that the source no longer has. */
    retiredWebcam: "cam-retired",
    terrainParks: ["park-main", "park-learning", "park-pipe"],
    runs: ["run-cruiser", "run-chutes"],
    lifts: ["lift-gondola", "lift-summit"],
    summerTrails: ["trail-flow"],
    amenities: {
        lodge: "amenity-base-lodge",
        restaurant: "amenity-summit-grill",
        coffee: "amenity-espresso-bar",
        bar: "amenity-apres-bar",
        hotel: "amenity-slopeside-hotel",
        ski_school: "amenity-ski-school",
        rental_shop: "amenity-rental-shop",
        retail: "amenity-gear-shop",
        ticketing: "amenity-ticket-office",
        daycare: "amenity-daycare",
        tubing: "amenity-tubing-hill",
        skating: "amenity-skating-rink",
        lockers: "amenity-lockers",
        other: "amenity-first-aid",
    },
} as const;

/**
 * A data source with made-up data for every capability, so the showcase
 * site shows every block filled in, the same every time: the states a
 * real resort only has some days, and the edge cases (a lift on hold, a
 * full parking lot, a closure). Pick `state` for how the day is going.
 *
 * It has no hosted widgets, so the trail map block shows uploaded maps.
 * Powder alert sign-ups go nowhere: the form shows, but sending fails.
 */
export function showcaseSource({
    state = "open",
}: { state?: ShowcaseState } = {}): DataSource {
    const capabilities: Capability[] = [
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
    ];
    return {
        name: "Showcase data",
        capabilities,
        connect: () => showcaseData(state),
    };
}

/** "YYYY-MM-DD" at the resort, `days` from today. */
function day(days = 0): string {
    const date = new Date(Date.now() + days * 86_400_000);
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: SHOWCASE_RESORT.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

/** An ISO time `minutes` ago. */
function ago(minutes: number): string {
    return new Date(Date.now() - minutes * 60_000).toISOString();
}

/** Every photo and webcam image is the sample photo, as a data URL. */
const SAMPLE_PHOTO = `data:image/webp;base64,${SHOWCASE_PHOTO_WEBP}`;

/** The Summit Grill's logo, made up: a peak over its name. */
const SAMPLE_AMENITY_LOGO = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="96" viewBox="0 0 240 96"><path fill="#c2410c" d="M8 80 40 24l14 24 10-16 24 48z"/><path fill="#fff" d="m40 24 7 12-7 6-5-4-6 6z"/><text x="100" y="52" fill="#1c1917" font-family="Georgia,serif" font-size="30" font-weight="700">Summit</text><text x="101" y="78" fill="#c2410c" font-family="Arial,sans-serif" font-size="17" font-weight="700" letter-spacing="6">GRILL</text></svg>`
)}`;

const HOURS = { opens: "09:00", closes: "16:00" };

export function showcaseData(state: ShowcaseState): ResortData {
    const empty = state === "empty";
    const summer = state === "summer";
    const closed = state === "closed";

    const lifts: Lift[] = empty ? [] : showcaseLifts(state);
    const runs: Run[] = empty || summer ? [] : showcaseRuns(closed);
    const parks: TerrainPark[] = empty ? [] : showcaseParks(closed || summer);
    const trails: SummerTrail[] = empty ? [] : showcaseTrails(summer);
    const amenities = showcaseAmenities(closed);
    const snow = empty || summer ? [] : showcaseSnow();
    const count = <T extends { status: string }>(items: T[]) => ({
        open: items.filter((item) => item.status === "open").length,
        total: items.length,
    });

    const conditions = (weather: boolean): ResortConditions => ({
        units: "imperial",
        season: closed ? "closed" : summer ? "summer" : "winter",
        previousSeason: closed
            ? { season: "summer", startsOn: day(-150), endsOn: day(-20) }
            : null,
        nextSeason: closed
            ? { season: "winter", startsOn: day(12), endsOn: day(160) }
            : summer
              ? { season: "winter", startsOn: day(90), endsOn: day(240) }
              : { season: "summer", startsOn: day(140), endsOn: day(260) },
        hoursToday: closed ? null : HOURS,
        lifts: count(lifts),
        runs: summer ? null : count(runs),
        groomedRuns: summer
            ? null
            : runs.filter((run) => run.groomedToday).length,
        terrainParks: summer ? null : count(parks),
        summerTrails: count(trails),
        updatedAt: {
            lifts: ago(35),
            runs: summer ? null : ago(35),
            terrainParks: summer ? null : ago(35),
            summerTrails: ago(35),
        },
        snow: snow[0]
            ? {
                  baseDepthCm: snow[0].baseDepthCm,
                  baseDepthIn: snow[0].baseDepthIn,
                  snowfallCm: snow[0].snowfallCm,
                  snowfallIn: snow[0].snowfallIn,
              }
            : null,
        weather:
            weather && !empty
                ? {
                      temperatureC: summer ? 21 : -6,
                      temperatureF: summer ? 70 : 21,
                      windKph: 18,
                      windMph: 11,
                      windDirection: "NW",
                      condition: summer ? "MostlyClear" : "Snow",
                      conditionText: summer ? "Mostly clear" : "Snow",
                  }
                : null,
    });

    const entities = (type: EntityType): EntityOption[] => {
        const options = (items: { id: string; name: string }[]) =>
            items.map(({ id, name }) => ({ value: id, label: name }));
        switch (type) {
            case "area":
                return [
                    { value: "area-lower", label: "Lower Mountain" },
                    { value: "area-upper", label: "Upper Mountain" },
                ];
            case "lift":
                return options(showcaseLifts("open"));
            case "run":
                return options(showcaseRuns(false));
            case "terrain_park":
                return options(showcaseParks(false));
            case "summer_trail":
                return options(showcaseTrails(true));
            case "parking_lot":
                return options(showcaseParking());
            case "amenity":
                return options(amenities);
            case "webcam":
                return options(showcaseWebcams());
            case "trail_map":
                return options(showcaseTrailMaps());
        }
    };

    return {
        getResort: async () => ({ ...SHOWCASE_RESORT, units: "imperial" }),
        getConditions: async (options) => conditions(Boolean(options?.weather)),
        getRuns: async () => runs,
        getAmenities: async () => amenities,
        getMenus: async () => showcaseMenus(),
        getWebcams: async () => (empty ? [] : showcaseWebcams()),
        getTrailMaps: async () => showcaseTrailMaps(),
        getParkingLots: async () => (empty ? [] : showcaseParking()),
        getHours: async () => (empty ? [] : showcaseSchedules()),
        getCalendar: async () =>
            empty ? [] : showcaseCalendar(closed, amenities, lifts),
        getNews: async () =>
            empty
                ? null
                : {
                      html: summer
                          ? "<p>The <strong>Summit Trail</strong> is open again after Tuesday's storm. Bike park lifts run until 6pm on weekends.</p>"
                          : "<p>Good morning! <strong>Eight inches overnight</strong> and still falling. The Summit Express opens at 9:30 after avalanche control.</p><ul><li>Night skiing on Easy Street until 8pm</li><li>Chains required on the access road</li></ul>",
                      updatedAt: ago(90),
                  },
        getSnowReports: async () => snow,
        getWeather: async () => (empty ? null : showcaseWeather(summer)),
        getLifts: async () => lifts,
        getTerrainParks: async () => parks,
        getSummerTrails: async () => trails,
        getPowderAlerts: async () => ({
            offered: true,
            // Nothing answers here: the form shows, sending fails.
            signupUrl: "https://powder-alerts.invalid/signup",
            privacyPolicyUrl: "https://example.com/privacy",
        }),
        listEntities: async (type) => entities(type),
    };
}

function showcaseLifts(state: ShowcaseState): Lift[] {
    const closed = state === "closed";
    const summer = state === "summer";
    const status = (open: Lift["status"]) => (closed ? "closed" : open);
    const lower = {
        areaId: "area-lower",
        areaName: "Lower Mountain",
        areaOrder: 0,
    };
    const upper = {
        areaId: "area-upper",
        areaName: "Upper Mountain",
        areaOrder: 1,
    };
    return [
        {
            id: "lift-gondola",
            name: "Village Gondola",
            type: "gondola",
            highSpeed: true,
            capacity: 8,
            status: status("open"),
            waitMinutes: closed ? null : 12,
            hours: closed ? null : { opens: "08:30", closes: "16:30" },
            schedules: LIFT_SCHEDULES.gondola,
            lengthM: 2400,
            lengthFt: 7874,
            verticalRiseM: 610,
            verticalRiseFt: 2001,
            rideMinutes: 9,
            imageUrls: [SAMPLE_PHOTO],
            ...lower,
        },
        {
            id: "lift-summit",
            name: "Summit Express",
            type: "six_pack",
            highSpeed: true,
            capacity: 6,
            status: status(summer ? "closed" : "on_hold"),
            waitMinutes: null,
            hours: closed || summer ? null : HOURS,
            schedules: LIFT_SCHEDULES.daily,
            ...upper,
        },
        {
            id: "lift-ridge",
            name: "Ridge Quad",
            type: "quad",
            highSpeed: false,
            status: status(summer ? "open" : "closed"),
            hours: null,
            schedules: LIFT_SCHEDULES.weekends,
            ...upper,
        },
        {
            id: "lift-tbar",
            name: "Glacier T-Bar",
            type: "t_bar",
            highSpeed: false,
            status: status("unknown"),
            ...upper,
        },
        {
            id: "lift-carpet",
            name: "Learning Carpet",
            type: "magic_carpet",
            highSpeed: false,
            status: status(summer ? "closed" : "open"),
            waitMinutes: summer || closed ? null : 0,
            hours: summer || closed ? null : HOURS,
            schedules: LIFT_SCHEDULES.daily,
            ...lower,
        },
    ];
}

/**
 * Lifts' hours: the gondola's own, two lifts sharing the same daily hours,
 * one on weekends, and the T-bar without any.
 */
const LIFT_SCHEDULES = {
    gondola: [
        {
            days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            opens: "08:30",
            closes: "16:30",
            validFrom: day(-40),
            validThrough: day(60),
        },
        {
            days: ["Saturday", "Sunday"],
            opens: "08:00",
            closes: "17:00",
            validFrom: day(-40),
            validThrough: day(60),
        },
    ],
    daily: [
        {
            days: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
            ],
            ...HOURS,
            validFrom: day(-40),
            validThrough: day(60),
        },
    ],
    weekends: [
        {
            days: ["Saturday", "Sunday"],
            opens: "09:30",
            closes: "15:30",
            validFrom: day(-40),
            validThrough: day(60),
        },
    ],
} satisfies Record<string, OpeningSchedule[]>;

function showcaseRuns(closed: boolean): Run[] {
    const run = (
        id: string,
        name: string,
        difficulty: Run["difficulty"],
        status: Run["status"],
        extra: Partial<Run> = {}
    ): Run => ({
        id,
        name,
        difficulty,
        status: closed ? "closed" : status,
        groomedToday: false,
        nightSkiing: false,
        snowmaking: false,
        conditionNotes: "",
        areaId: "area-lower",
        areaName: "Lower Mountain",
        areaOrder: 0,
        ...extra,
    });
    const upper = {
        areaId: "area-upper",
        areaName: "Upper Mountain",
        areaOrder: 1,
    };
    return [
        run("run-easy", "Easy Street", "beginner", "open", {
            number: 1,
            groomedToday: !closed,
            nightSkiing: true,
            snowmaking: true,
        }),
        run("run-meadow", "Meadow Way", "beginner", "open", {
            number: 2,
            groomedToday: !closed,
        }),
        run("run-cruiser", "Cruiser", "intermediate", "open", {
            number: 7,
            groomedToday: !closed,
            snowmaking: true,
            imageUrls: [SAMPLE_PHOTO, SAMPLE_PHOTO],
        }),
        run("run-bluebird", "Bluebird", "intermediate", "closed", {
            number: 8,
            conditionNotes: "Closed for a race until 1pm.",
        }),
        run("run-chutes", "The Chutes", "advanced", "on_hold", {
            ...upper,
            conditionNotes: "On hold for wind. Moguls, thin cover at the top.",
        }),
        run("run-headwall", "Headwall", "expert", "unknown", { ...upper }),
        run(
            "run-long",
            "A Run With a Rather Long Name for Testing How It Wraps",
            "advanced",
            "open",
            { ...upper, number: 42 }
        ),
    ];
}

function showcaseParks(closed: boolean): TerrainPark[] {
    return [
        {
            id: "park-main",
            name: "Main Park",
            status: closed ? "closed" : "open",
            groomedToday: !closed,
            conditionNotes: "Fresh lines on the jumps this morning.",
            imageUrls: [SAMPLE_PHOTO, SAMPLE_PHOTO],
            areaId: "area-lower",
            areaName: "Lower Mountain",
            features: [
                {
                    id: "f-1",
                    name: "Big Table",
                    type: "jump",
                    size: "xl",
                    status: "open",
                    imageUrls: [SAMPLE_PHOTO],
                },
                {
                    id: "f-2",
                    name: "Medium Kicker",
                    type: "jump",
                    size: "m",
                    status: "open",
                },
                {
                    id: "f-3",
                    name: "Flat Box",
                    type: "box",
                    size: "s",
                    status: "open",
                },
                {
                    id: "f-4",
                    name: "Down Rail",
                    type: "rail",
                    size: "l",
                    status: "closed",
                },
                {
                    id: "f-5",
                    name: "Wall Ride",
                    type: "other",
                    size: null,
                    status: "unknown",
                },
            ],
        },
        {
            id: "park-learning",
            name: "Learning Park",
            status: closed ? "closed" : "on_hold",
            groomedToday: false,
            conditionNotes: closed ? "" : "On hold while the crew reshapes it.",
            features: [
                {
                    id: "f-6",
                    name: "Mini Rollers",
                    type: "other",
                    size: "s",
                    status: "closed",
                },
            ],
        },
        {
            id: "park-pipe",
            name: "Superpipe",
            status: "closed",
            conditionNotes: "Opening after the next storm.",
            features: [],
        },
    ];
}

function showcaseTrails(summer: boolean): SummerTrail[] {
    const status = (open: SummerTrail["status"]) => (summer ? open : "closed");
    return [
        {
            id: "trail-summit",
            name: "Summit Trail",
            uses: ["hiking", "trail_running", "on_leash_dogs"],
            difficulty: "intermediate",
            status: status("on_hold"),
            conditionNotes: "On hold until the thunderstorm passes.",
        },
        {
            id: "trail-flow",
            name: "Flow Line",
            uses: ["mountain_biking", "e_biking"],
            difficulty: "intermediate",
            difficultyType: "mtb_freeride",
            status: status("open"),
            conditionNotes: "Berms rebuilt last week.",
            imageUrls: [SAMPLE_PHOTO],
        },
        {
            id: "trail-rock",
            name: "Rock Garden",
            uses: ["mountain_biking"],
            difficulty: "expert",
            difficultyType: "mtb_technical",
            status: status("closed"),
            conditionNotes: "Closed for trail work.",
        },
        {
            id: "trail-lake",
            name: "Lake Loop",
            uses: ["hiking", "horseback_riding", "off_leash_dogs"],
            difficulty: "beginner",
            status: status("unknown"),
            conditionNotes: "",
        },
    ];
}

function showcaseSnow(): SnowReport[] {
    return [
        {
            baseDepthCm: 142,
            baseDepthIn: 56,
            snowfallCm: {
                overnight: 20,
                last24h: 28,
                last48h: 41,
                last7days: 66,
                seasonTotal: 512,
            },
            snowfallIn: {
                overnight: 8,
                last24h: 11,
                last48h: 16,
                last7days: 26,
                seasonTotal: 202,
            },
            surface: ["P", "PP"],
            reportedAt: ago(150),
        },
        {
            areaId: "area-upper",
            areaName: "Upper Mountain",
            areaOrder: 1,
            baseDepthCm: 190,
            baseDepthIn: 75,
            snowfallCm: {
                overnight: 25,
                last24h: 33,
                last48h: 48,
                last7days: 80,
                seasonTotal: 640,
            },
            snowfallIn: {
                overnight: 10,
                last24h: 13,
                last48h: 19,
                last7days: 31,
                seasonTotal: 252,
            },
            surface: ["P"],
            reportedAt: ago(150),
        },
    ];
}

function showcaseWeather(summer: boolean): WeatherReport {
    const current = summer
        ? {
              description: "Mostly clear",
              condition: "MostlyClear",
              temperatureC: 21,
              temperatureF: 70,
              feelsLikeC: 21,
              feelsLikeF: 70,
              windKph: 10,
              windMph: 6,
              windDirection: "SW",
          }
        : {
              description: "Snow",
              condition: "Snow",
              temperatureC: -6,
              temperatureF: 21,
              feelsLikeC: -12,
              feelsLikeF: 10,
              windKph: 18,
              windMph: 11,
              windDirection: "NW",
          };
    const conditions = summer
        ? ["Clear", "PartlyCloudy", "Thunderstorms", "Rain", "Hot", "Clear"]
        : ["Snow", "HeavySnow", "Cloudy", "Clear", "Windy", "Flurries"];
    const hour = new Date();
    hour.setMinutes(0, 0, 0);
    return {
        current,
        areas: [
            {
                ...current,
                areaName: "Summit",
                temperatureC: current.temperatureC - 5,
                temperatureF: current.temperatureF - 9,
                windKph: 40,
                windMph: 25,
            },
        ],
        hourly: Array.from({ length: 12 }, (_, index) => ({
            time: new Date(hour.getTime() + index * 3_600_000).toISOString(),
            condition: conditions[index % conditions.length],
            temperatureC: current.temperatureC + (index % 5) - 2,
            temperatureF: current.temperatureF + ((index % 5) - 2) * 2,
            precipitationChance: (index * 17) % 100,
        })),
        daily: Array.from({ length: 7 }, (_, index) => ({
            date: day(index),
            condition: conditions[index % conditions.length],
            highC: current.temperatureC + 3 + (index % 3),
            highF: current.temperatureF + 5 + (index % 3) * 2,
            lowC: current.temperatureC - 6,
            lowF: current.temperatureF - 11,
            snowfallCm: summer ? null : [12, 25, 0, 0, 3, 8, 0][index],
            snowfallIn: summer ? null : [5, 10, 0, 0, 1, 3, 0][index],
        })),
    };
}

function showcaseAmenities(closed: boolean): Amenity[] {
    const ids = SHOWCASE_IDS.amenities;
    const schedules = (
        opens: string,
        closes: string,
        days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
    ): AmenitySchedule[] => [
        {
            days,
            opens,
            closes,
            validFrom: day(-60),
            validThrough: day(100),
            inEffect: true,
        },
        {
            days: ["Saturday", "Sunday"],
            opens: "07:30",
            closes: "17:00",
            validFrom: day(-60),
            validThrough: day(100),
            inEffect: true,
        },
    ];
    const amenity = (
        id: string,
        name: string,
        category: string,
        description: string,
        extra: Partial<Amenity> = {}
    ): Amenity => ({
        id,
        name,
        slug: id.replace(/^amenity-/, ""),
        category,
        description,
        imageUrls: [],
        status: closed ? "closed" : "open",
        hasHours: true,
        hoursToday: closed ? null : { opens: "08:00", closes: "16:00" },
        schedules: schedules("08:00", "16:00"),
        ...extra,
    });
    return [
        amenity(
            ids.lodge,
            "Base Lodge",
            "lodge",
            "Food, lockers and a fire to warm up by, at the bottom of the gondola.",
            { imageUrls: [SAMPLE_PHOTO] }
        ),
        amenity(
            ids.restaurant,
            "Summit Grill",
            "restaurant",
            "Burgers and chili with the best view on the mountain.",
            {
                imageUrls: [SAMPLE_PHOTO, SAMPLE_PHOTO],
                logoUrl: SAMPLE_AMENITY_LOGO,
                hoursToday: closed ? null : { opens: "11:00", closes: "15:00" },
            }
        ),
        amenity(
            ids.coffee,
            "Espresso Bar",
            "coffee",
            "Coffee and pastries by the ticket office.",
            { hoursToday: closed ? null : { opens: "07:00", closes: "14:00" } }
        ),
        amenity(ids.bar, "Après Bar", "bar", "Live music on Saturdays.", {
            // Closed today, open on the weekend.
            hoursToday: null,
            schedules: schedules("15:00", "22:00", ["Friday"]),
        }),
        amenity(
            ids.hotel,
            "Slopeside Hotel",
            "hotel",
            "Ski-in, ski-out rooms steps from the gondola, with a hot tub.",
            {
                imageUrls: [SAMPLE_PHOTO],
                hasHours: false,
                bookingUrl:
                    "https://hotels.example.com/reservation/slopeside#checkin=(CHECKINYEAR)-(CHECKINMONTH)-(CHECKINDAY)&nights=(LENGTH)&adults=(NUM-ADULTS)&kids=(NUM-CHILDREN)",
            }
        ),
        amenity(
            ids.ski_school,
            "Ski & Ride School",
            "ski_school",
            "Lessons for every age and level.",
            // A plain booking link: a button, not a form.
            { bookingUrl: "https://shop.example.com/lessons" }
        ),
        amenity(
            ids.rental_shop,
            "Rental Shop",
            "rental_shop",
            "Skis, snowboards, boots and helmets."
        ),
        amenity(
            ids.retail,
            "Gear Shop",
            "retail",
            "Goggles, gloves and everything you forgot at home."
        ),
        amenity(
            ids.ticketing,
            "Ticket Office",
            "ticketing",
            "Pick up passes and lift tickets."
        ),
        amenity(
            ids.daycare,
            "Little Skiers Daycare",
            "daycare",
            "Care for kids from six months to five years.",
            { schedules: [] }
        ),
        amenity(
            ids.tubing,
            "Tubing Hill",
            "tubing",
            "Six lanes and a carpet lift.",
            // Upcoming hours only.
            {
                status: "closed",
                hoursToday: null,
                schedules: schedules("16:00", "20:00").map((schedule) => ({
                    ...schedule,
                    validFrom: day(10),
                    inEffect: false,
                })),
            }
        ),
        amenity(
            ids.skating,
            "Skating Rink",
            "skating",
            "Outdoor ice in the village, with skate rentals.",
            { status: closed ? "closed" : "on_hold" }
        ),
        amenity(
            ids.lockers,
            "Day Lockers",
            "lockers",
            "Lockers by the day or the season."
        ),
        amenity(
            ids.other,
            "First Aid",
            "other",
            "Ski patrol's first aid room, by the gondola.",
            // No status either, so no badge.
            {
                status: "unknown",
                hasHours: false,
                hoursToday: null,
                schedules: [],
            }
        ),
    ];
}

function showcaseParking(): ParkingLot[] {
    return [
        {
            id: "lot-village",
            name: "Village Lot",
            status: "full",
            capacity: 400,
            shuttle: false,
            paid: true,
            reservationRequired: true,
        },
        {
            id: "lot-lower",
            name: "Lower Lot",
            status: "open",
            capacity: 900,
            shuttle: true,
            paid: false,
            reservationRequired: false,
        },
        {
            id: "lot-overflow",
            name: "Overflow Lot",
            status: "closed",
            capacity: null,
            shuttle: true,
            paid: false,
            reservationRequired: false,
        },
    ];
}

function showcaseWebcams(): Webcam[] {
    const [summit, base, park, lake] = SHOWCASE_IDS.webcams;
    return [
        {
            id: summit,
            name: "Summit",
            imageUrl: SAMPLE_PHOTO,
            thumbnailUrl: SAMPLE_PHOTO,
            elevationM: 3200,
            elevationFt: 10_500,
            updatedAt: ago(4),
            // It's dark at the showcase's resort, for blocks that show the
            // last daylight image.
            daylight: { imageUrl: SAMPLE_PHOTO },
            areaId: "area-upper",
            areaName: "Upper Mountain",
            areaOrder: 1,
        },
        {
            id: base,
            name: "Base Area",
            imageUrl: SAMPLE_PHOTO,
            elevationM: 2400,
            elevationFt: 7900,
            updatedAt: ago(9),
            daylight: { imageUrl: SAMPLE_PHOTO },
            areaId: "area-lower",
            areaName: "Lower Mountain",
            areaOrder: 0,
        },
        {
            id: park,
            name: "Terrain Park",
            imageUrl: SAMPLE_PHOTO,
            updatedAt: ago(60 * 26),
        },
        {
            id: lake,
            name: "Lake",
            imageUrl: SAMPLE_PHOTO,
        },
    ];
}

function showcaseTrailMaps() {
    return [
        { id: SHOWCASE_IDS.trailMaps[0], name: "Winter trail map" },
        { id: SHOWCASE_IDS.trailMaps[1], name: "Summer trail map" },
    ];
}

function showcaseSchedules() {
    return [
        {
            days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            ...HOURS,
            validFrom: day(-40),
            validThrough: day(60),
        },
        {
            days: ["Saturday", "Sunday"],
            opens: "08:30",
            closes: "16:30",
            validFrom: day(-40),
            validThrough: day(60),
        },
        {
            days: ["Friday", "Saturday"],
            opens: "16:00",
            closes: "20:00",
            validFrom: day(20),
            validThrough: day(60),
        },
    ];
}

function showcaseCalendar(
    closed: boolean,
    amenities: Amenity[],
    lifts: Lift[]
): CalendarDay[] {
    const kept = amenities.filter((amenity) => amenity.hasHours).slice(0, 3);
    return Array.from({ length: 28 }, (_, index): CalendarDay => {
        const date = day(index);
        if (closed && index < 12) {
            return { date, open: false, amenities: [], lifts: [] };
        }
        const closure =
            index === 3
                ? "high_winds"
                : index === 9
                  ? "extreme_cold"
                  : undefined;
        const open = !closure;
        const weekend = [0, 6].includes(
            new Date(`${date}T12:00:00Z`).getUTCDay()
        );
        return {
            date,
            open,
            hours: open
                ? index % 7 === 5
                    ? { opens: "08:30", closes: "20:00" }
                    : HOURS
                : null,
            closure: closure ?? null,
            amenities: kept.map((amenity, n) => ({
                id: amenity.id,
                name: amenity.name,
                hours:
                    open && n !== 2
                        ? { opens: "08:00", closes: "16:00" }
                        : null,
            })),
            // Lifts with hours, the Ridge Quad's on weekends only.
            lifts: lifts
                .filter((lift) => lift.schedules?.length)
                .map((lift) => ({
                    id: lift.id,
                    name: lift.name,
                    hours:
                        !open || (lift.id === "lift-ridge" && !weekend)
                            ? null
                            : lift.id === "lift-gondola"
                              ? { opens: "08:30", closes: "16:30" }
                              : HOURS,
                })),
        };
    });
}

/**
 * Menus: the grill's two, sections of items with every kind of detail, the
 * coffee bar's one unnamed section, and the bar's PDF.
 */
export function showcaseMenus(): Menu[] {
    const ids = SHOWCASE_IDS.amenities;
    let next = 0;
    const item = (
        name: string,
        price: number | null,
        extra: Partial<MenuItem> = {}
    ): MenuItem => ({
        id: `menu-item-${++next}`,
        name,
        description: "",
        price,
        variants: [],
        dietary: [],
        dietaryOptions: [],
        allergens: [],
        labels: [],
        imageUrl: null,
        featured: false,
        soldOut: false,
        ...extra,
    });
    const menu = (
        id: string,
        amenityId: string,
        name: string,
        extra: Partial<Menu> = {}
    ): Menu => ({
        id,
        amenityId,
        name,
        description: "",
        language: "en",
        currency: "USD",
        servedAt: [],
        validFrom: null,
        validUntil: null,
        sections: [],
        pdf: null,
        ...extra,
    });
    const everyDay = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ];
    return [
        menu("menu-grill-lunch", ids.restaurant, "Lunch", {
            description: "Ordered at the counter, brought to your table.",
            servedAt: [{ days: everyDay, opens: "11:00", closes: "15:00" }],
            sections: [
                {
                    id: "section-starters",
                    name: "Starters",
                    description: "",
                    items: [
                        item("Green chile stew", 9, {
                            description:
                                "Roasted Hatch chiles, potatoes and pork, with a warm tortilla.",
                            dietaryOptions: ["vegetarian"],
                            dietary: ["spicy", "gluten_free"],
                        }),
                        item("Loaded fries", 11.5, {
                            description:
                                "Cheddar, bacon, scallions and sour cream.",
                            allergens: ["milk"],
                        }),
                        item("Soup of the day", null, {
                            description: "Ask at the counter.",
                        }),
                    ],
                },
                {
                    id: "section-mains",
                    name: "Mains",
                    description: "Served with fries or a side salad.",
                    items: [
                        item("Bison burger", 18.5, {
                            description:
                                "Cheddar, caramelized onions, brioche bun.",
                            featured: true,
                            labels: ["Local"],
                            imageUrl: SAMPLE_PHOTO,
                            allergens: ["gluten", "milk", "eggs"],
                        }),
                        item("Summit chili", 14, {
                            description:
                                "Three-bean chili with cornbread. Ask for it vegan.",
                            dietary: ["gluten_free"],
                            dietaryOptions: ["vegan"],
                        }),
                        item("Fish tacos", 16, {
                            description:
                                "Beer-battered cod, cabbage, lime crema.",
                            allergens: ["fish", "gluten", "milk"],
                            soldOut: true,
                        }),
                        item("Harvest bowl", 15, {
                            description:
                                "Farro, roasted squash, kale and tahini.",
                            dietary: ["vegan", "dairy_free"],
                            allergens: ["gluten", "sesame"],
                            labels: ["New"],
                        }),
                    ],
                },
                {
                    id: "section-drinks",
                    name: "Drinks",
                    description: "",
                    items: [
                        item("Local IPA", null, {
                            variants: [
                                { label: "Pint", price: 8 },
                                { label: "Pitcher", price: 26 },
                            ],
                            allergens: ["gluten"],
                        }),
                        item("House red", null, {
                            variants: [
                                { label: "Glass", price: 11 },
                                { label: "Bottle", price: 42 },
                            ],
                            allergens: ["sulphites"],
                        }),
                        item("Fountain drinks", 3.5),
                    ],
                },
            ],
        }),
        menu("menu-grill-apres", ids.restaurant, "Après", {
            servedAt: [
                {
                    days: ["Friday", "Saturday", "Sunday"],
                    opens: "15:00",
                    closes: "18:00",
                },
            ],
            validUntil: day(100),
            sections: [
                {
                    id: "section-apres",
                    name: "",
                    description: "",
                    items: [
                        item("Nachos to share", 16, {
                            dietary: ["vegetarian", "gluten_free"],
                            allergens: ["milk"],
                        }),
                        item("Pretzel and beer cheese", 12, {
                            allergens: ["gluten", "milk", "mustard"],
                        }),
                    ],
                },
            ],
        }),
        menu("menu-espresso", ids.coffee, "Coffee & pastries", {
            sections: [
                {
                    id: "section-coffee",
                    name: "",
                    description: "",
                    items: [
                        item("Latte", null, {
                            variants: [
                                { label: "Small", price: 4.5 },
                                { label: "Large", price: 5.5 },
                            ],
                            dietaryOptions: ["vegan"],
                            allergens: ["milk"],
                        }),
                        item("Drip coffee", 3),
                        item("Almond croissant", 5, {
                            allergens: ["gluten", "milk", "eggs", "tree_nuts"],
                            featured: true,
                        }),
                    ],
                },
            ],
        }),
        menu("menu-bar-drinks", ids.bar, "Drinks", {
            pdf: {
                url: "https://example.com/menus/apres-bar-drinks.pdf",
                size: 284_000,
                language: "en",
            },
        }),
        menu("menu-bar-food", ids.bar, "Bar snacks", {
            pdf: {
                url: "https://example.com/menus/apres-bar-snacks.pdf",
                size: 1_350_000,
                language: "en",
            },
        }),
    ];
}
