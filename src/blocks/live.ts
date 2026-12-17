import type {
    Block,
    BlocksField,
    CollectionSlug,
    PayloadRequest,
    SelectField,
    TextField,
} from "payload";
import {
    BellRing,
    Clock,
    Map as MapIcon,
    MountainSnow,
    Snowflake,
    SquareParking,
    Video,
} from "lucide";

import { BLOCK_GROUPS, blockAdmin } from "../admin/groups.ts";
import { DOCUMENTS_COLLECTION } from "../collections/documents.ts";
import {
    ENTITY_LABELS,
    entityCapability,
    HIGHLIGHT_KINDS,
    isHighlightKind,
    offeredHighlightKinds,
    supportsAmenities,
} from "../data/entities.ts";
import {
    hasCapability,
    type Capability,
    type DataSource,
} from "../data/types.ts";
import { cardImage } from "../fields/cardImage.ts";
import { cardColorField } from "../fields/tone.ts";
import { buttonLink, linkFields } from "../fields/links.ts";
import { resortEntity } from "../fields/resortEntity.ts";
import type { LiveFacet } from "../liveCache.ts";
import { unavailableSiteBlocks } from "./site.ts";
import {
    COUNTRIES,
    DEFAULT_THRESHOLDS,
    POWDER_THRESHOLDS,
} from "../render/powderAlertSignup.ts";

/** What the hero card and the conditions strip can show. */
export type ConditionsMetric =
    | "status"
    | "lifts"
    | "runs"
    | "groomed"
    | "terrainParks"
    | "summerTrails"
    | "snowBest"
    | "snowOvernight"
    | "snow24h"
    | "snow48h"
    | "snow7d"
    | "snowSeason"
    | "baseDepth"
    | "temperature";

/**
 * The facets of the report each metric shows. Runs are summer trails in
 * summer; the weather has no facets, as it isn't cleared by changes.
 */
const METRIC_FACETS: Record<ConditionsMetric, readonly LiveFacet[]> = {
    status: ["hours"],
    lifts: ["lifts"],
    runs: ["runs", "summerTrails"],
    groomed: ["runs"],
    terrainParks: ["terrainParks"],
    summerTrails: ["summerTrails"],
    snowBest: ["snowReports"],
    snowOvernight: ["snowReports"],
    snow24h: ["snowReports"],
    snow48h: ["snowReports"],
    snow7d: ["snowReports"],
    snowSeason: ["snowReports"],
    baseDepth: ["snowReports"],
    temperature: [],
};

/**
 * What a page that shows `metrics` of the conditions shows of the report
 * (`ConditionsOptions.facets`): their facets, and the hours, which say
 * whether the resort is closed for the season whatever the metrics.
 */
export function conditionsFacets(
    metrics: readonly ConditionsMetric[]
): LiveFacet[] {
    return [
        ...new Set<LiveFacet>([
            "hours",
            ...metrics.flatMap((metric) => METRIC_FACETS[metric] ?? []),
        ]),
    ];
}

/**
 * The hero card's snow line, below the temperature, in the editor's order;
 * the first is shown larger. Left out in summer.
 */
export const HERO_SNOW_METRICS = [
    { label: "Recent snow (best period)", value: "snowBest" },
    { label: "Overnight snow", value: "snowOvernight" },
    { label: "24h snow", value: "snow24h" },
    { label: "48h snow", value: "snow48h" },
    { label: "7-day snow", value: "snow7d" },
    { label: "Season snow", value: "snowSeason" },
    { label: "Base depth", value: "baseDepth" },
] as const satisfies readonly { label: string; value: ConditionsMetric }[];

/**
 * The hero card's line of what's open, and the data each needs (any one
 * of). Runs are summer trails in summer, so they're one choice.
 */
export const HERO_OPEN_METRICS = [
    { label: "Lifts open", value: "lifts", needs: ["lifts"] },
    {
        label: "Runs open (summer trails in summer)",
        value: "runs",
        needs: ["runs", "summerTrails"],
    },
    { label: "Runs groomed", value: "groomed", needs: ["runs"] },
    {
        label: "Terrain parks open",
        value: "terrainParks",
        needs: ["terrainParks"],
    },
] as const satisfies readonly {
    label: string;
    value: ConditionsMetric;
    needs: readonly Capability[];
}[];

/** How many snow metrics the hero card shows, so they fit on one line. */
export const HERO_SNOW_LIMIT = 3;

export const DEFAULT_HERO_SNOW_METRICS: ConditionsMetric[] = [
    "snowBest",
    "baseDepth",
];

export const DEFAULT_HERO_OPEN_METRICS: ConditionsMetric[] = [
    "lifts",
    "runs",
    "groomed",
];

/** The hero card's choices of what's open that a source has the data for. */
export function heroOpenMetrics(
    source: Pick<DataSource, "capabilities">
): ConditionsMetric[] {
    return HERO_OPEN_METRICS.filter((metric) =>
        metric.needs.some((capability) => hasCapability(source, capability))
    ).map((metric) => metric.value);
}

/**
 * The snow report's sections, in display order, and the data each needs
 * (any one of). In summer, runs become summer trails, and snow and terrain
 * parks are left out.
 */
export const SNOW_REPORT_SECTIONS = [
    { label: "News", value: "news", needs: ["news"] },
    { label: "Snow", value: "snow", needs: ["snowReports"] },
    { label: "Weather", value: "weather", needs: ["weather"] },
    { label: "Lifts", value: "lifts", needs: ["lifts"] },
    {
        label: "Runs/Trails",
        value: "runs",
        needs: ["runs", "summerTrails"],
    },
    { label: "Terrain parks", value: "terrain-parks", needs: ["terrainParks"] },
] as const satisfies readonly {
    label: string;
    value: string;
    needs: readonly Capability[];
}[];

export type SnowReportSection = (typeof SNOW_REPORT_SECTIONS)[number]["value"];

/**
 * The snow section's figures, in display order: the hero's snow metrics
 * but the best period, which the section's figures already show. Each is a
 * checkbox in the block's `snowFigures`, all checked unless unchecked.
 */
export const SNOW_REPORT_FIGURES = HERO_SNOW_METRICS.filter(
    (metric) => metric.value !== "snowBest"
);

export type SnowReportFigure = (typeof SNOW_REPORT_FIGURES)[number]["value"];

/** The snow figures a conditions report block shows. */
export function shownSnowFigures(
    block: Record<string, unknown>
): Set<SnowReportFigure> {
    const chosen = (block.snowFigures ?? {}) as Record<string, unknown>;
    return new Set(
        SNOW_REPORT_FIGURES.map((figure) => figure.value).filter(
            (figure) => chosen[figure] !== false
        )
    );
}

/** The snow report's sections a source has the data for. */
export function snowReportSections(
    source: Pick<DataSource, "capabilities">
): (typeof SNOW_REPORT_SECTIONS)[number][] {
    if (!hasCapability(source, "conditions")) return [];
    return SNOW_REPORT_SECTIONS.filter((section) =>
        section.needs.some((capability) => hasCapability(source, capability))
    );
}

/**
 * Where a webcams block's camera comes from: the data source, or an image
 * address. Rows are always image addresses when the source has no webcams,
 * or when the block already shows every one of them.
 */
export function webcamKind(
    row: Record<string, unknown>,
    block: Record<string, unknown>,
    sourceWebcams: boolean
): "source" | "url" {
    if (!sourceWebcams || block.allWebcams !== false) return "url";
    return row.kind === "url" ? "url" : "source";
}

/**
 * An https address, which is all a camera by image address needs. Browsers
 * upgrade http images on an https site, so those would only break later.
 */
export function isImageUrl(value: unknown): value is string {
    if (typeof value !== "string") return false;
    try {
        return new URL(value.trim()).protocol === "https:";
    } catch {
        return false;
    }
}

/**
 * Whether a trail map block shows one of the source's interactive maps or
 * an uploaded image. Blocks from before images were offered have no kind.
 */
export function trailMapKind(
    block: Record<string, unknown>,
    sourceMaps: boolean
): "source" | "image" {
    if (!sourceMaps) return "image";
    return block.kind === "image" ? "image" : "source";
}

export const seasonField: SelectField = {
    name: "season",
    type: "select",
    defaultValue: "auto",
    options: [
        { label: "The site's season", value: "auto" },
        { label: "Always winter", value: "winter" },
        { label: "Always summer", value: "summer" },
    ],
};

/**
 * The blocks that show live resort data. Every site has every block and
 * field, whatever its source, so its database doesn't depend on the source
 * (block slugs are tables): the admin hides fields for data the source
 * lacks, and the layout doesn't offer blocks it can't fill (see
 * `unavailableBlocks()`).
 */
export function createLiveBlocks(
    source: DataSource,
    linkTo: CollectionSlug[],
    imageCollection: string
): Block[] {
    const can = (...capabilities: Parameters<typeof hasCapability>[1][]) =>
        capabilities.every((capability) => hasCapability(source, capability));
    const blocks: Block[] = [];

    const reportSections = snowReportSections(source).map(
        (section) => section.value as string
    );
    blocks.push({
        slug: "mtnSnowReport",
        interfaceName: "MtnSnowReportBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, Snowflake),
        labels: {
            singular: "Conditions report",
            plural: "Conditions reports",
        },
        fields: [
            {
                name: "sections",
                type: "select",
                hasMany: true,
                defaultValue: reportSections,
                options: SNOW_REPORT_SECTIONS.map(({ label, value }) => ({
                    label,
                    value,
                })),
                filterOptions: ({ options }) =>
                    options.filter((option) =>
                        reportSections.includes(
                            typeof option === "string" ? option : option.value
                        )
                    ),
                admin: {
                    description:
                        "Snow and terrain parks are left out in summer.",
                },
            },
            { ...seasonField },
            {
                type: "collapsible",
                label: "Snow metrics",
                admin: {
                    initCollapsed: true,
                    // The sections field is empty for every section.
                    condition: (_, block) => {
                        const sections = block?.sections;
                        return (
                            reportSections.includes("snow") &&
                            (!Array.isArray(sections) ||
                                !sections.length ||
                                sections.includes("snow"))
                        );
                    },
                },
                fields: [
                    {
                        name: "snowFigures",
                        type: "group",
                        label: false,
                        admin: { hideGutter: true },
                        fields: [
                            {
                                type: "row",
                                fields: SNOW_REPORT_FIGURES.map(
                                    ({ label, value }) => ({
                                        name: value,
                                        label,
                                        type: "checkbox" as const,
                                        defaultValue: true,
                                    })
                                ),
                            },
                        ],
                    },
                ],
            },
            {
                type: "row",
                fields: [
                    {
                        name: "showTimestamps",
                        label: "Show last updated times",
                        type: "checkbox",
                        defaultValue: true,
                    },
                    {
                        name: "showGauges",
                        label: "Show summary row",
                        type: "checkbox",
                        defaultValue: true,
                    },
                ],
            },
            {
                // Drawn in the summary row, so it goes with it
                ...buttonLink(linkTo, {
                    name: "webcamsLink",
                    label: "Webcams link",
                }),
                admin: {
                    condition: (_, block) => block.showGauges !== false,
                },
            },
            {
                type: "collapsible",
                label: "Section heading links",
                admin: {
                    initCollapsed: true,
                    description: "Optional",
                },
                fields: (
                    [
                        ["liftsLink", "Lifts"],
                        ["runsLink", "Runs"],
                        ["trailsLink", "Summer trails"],
                        ["parksLink", "Terrain parks"],
                    ] as const
                ).map(([name, label]) => ({
                    name,
                    type: "group" as const,
                    label,
                    fields: linkFields(linkTo, { required: false }),
                })),
            },
        ],
    });

    blocks.push({
        slug: "mtnHours",
        interfaceName: "MtnHoursBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, Clock),
        labels: { singular: "Hours", plural: "Hours" },
        fields: [
            {
                type: "row",
                fields: [
                    {
                        name: "showRegularHours",
                        type: "checkbox",
                        defaultValue: true,
                    },
                    {
                        name: "showCalendar",
                        type: "checkbox",
                        defaultValue: true,
                    },
                    {
                        // The site's published events, on their days.
                        name: "showCalendarEvents",
                        type: "checkbox",
                        defaultValue: true,
                        admin: {
                            condition: (_, siblingData) =>
                                siblingData?.showCalendar !== false,
                        },
                    },
                    {
                        // Each lift's hours, when the resort sets them.
                        name: "showLiftHours",
                        type: "checkbox",
                        defaultValue: false,
                        admin: {
                            condition: () => can("lifts"),
                        },
                    },
                    {
                        name: "showAmenityHours",
                        type: "checkbox",
                        defaultValue: false,
                        admin: {
                            condition: () => can("amenities"),
                        },
                    },
                ],
            },
            {
                name: "amenities",
                type: "array",
                labels: {
                    singular: "Amenity",
                    plural: "Amenities",
                },
                fields: [
                    resortEntity({
                        name: "amenity",
                        entityType: "amenity",
                        required: true,
                    }),
                ],
                admin: {
                    description:
                        "Which amenities' hours to show, in this order. Leave empty to show every one that keeps hours.",
                    condition: (_, siblingData) =>
                        can("amenities", entityCapability("amenity")) &&
                        siblingData?.showAmenityHours === true,
                },
            },
        ],
    });

    // Uploaded images need nothing from the source, so every site can use
    // this block; the source's interactive maps are offered when it hosts
    // them.
    const widgets = source.widgets;
    const sourceMaps = Boolean(
        widgets && can("trailMaps", entityCapability("trail_map"))
    );
    const mapKind = (block: Record<string, unknown> | undefined) =>
        trailMapKind(block ?? {}, sourceMaps);
    blocks.push({
        slug: "mtnTrailMap",
        interfaceName: "MtnTrailMapBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, MapIcon),
        labels: { singular: "Trail map", plural: "Trail maps" },
        fields: [
            {
                name: "kind",
                type: "select",
                label: "Map",
                defaultValue: "source",
                options: [
                    { label: `${source.name} (interactive)`, value: "source" },
                    { label: "Uploaded image", value: "image" },
                ],
                admin: { condition: () => sourceMaps },
            },
            {
                ...resortEntity({
                    name: "trailMap",
                    entityType: "trail_map",
                    admin: {
                        condition: (_, block) => mapKind(block) === "source",
                    },
                }),
                validate: (
                    value: unknown,
                    { siblingData }: { siblingData: unknown }
                ) =>
                    mapKind(siblingData as Record<string, unknown>) !==
                        "source" ||
                    Boolean(value) ||
                    "Choose a trail map.",
            } satisfies TextField,
            {
                name: "image",
                type: "upload",
                relationTo: imageCollection as CollectionSlug,
                validate: (
                    value: unknown,
                    { siblingData }: { siblingData: unknown }
                ) =>
                    mapKind(siblingData as Record<string, unknown>) !==
                        "image" ||
                    Boolean(value) ||
                    "Upload the trail map.",
                admin: {
                    condition: (_, block) => mapKind(block) === "image",
                },
            },
            {
                name: "name",
                type: "text",
                localized: true,
                ...(sourceMaps && {
                    admin: {
                        description: `Leave empty to use its name in ${source.name}.`,
                    },
                }),
            },
            {
                name: "download",
                type: "upload",
                label: "Map to download",
                relationTo: DOCUMENTS_COLLECTION as CollectionSlug,
                admin: {
                    description:
                        "A PDF or full-size image, downloaded from a button beside the map.",
                },
            },
            {
                name: "height",
                type: "number",
                label: "Maximum height",
                defaultValue: 640,
                min: 320,
                admin: {
                    description: "In pixels.",
                    condition: (_, block) => mapKind(block) === "source",
                },
            },
        ],
    });

    // Cameras by image URL need nothing from the source, so every site can
    // use this block; the source's own webcams are offered when it has them.
    const sourceWebcams = can("webcams", entityCapability("webcam"));
    const kind = (
        row: Record<string, unknown> | undefined,
        block: Record<string, unknown> | undefined
    ) => webcamKind(row ?? {}, block ?? {}, sourceWebcams);
    blocks.push({
        slug: "mtnWebcam",
        interfaceName: "MtnWebcamBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, Video),
        labels: { singular: "Webcams", plural: "Webcams" },
        fields: [
            {
                name: "allWebcams",
                type: "checkbox",
                label: `Every ${source.name} webcam`,
                defaultValue: true,
                admin: {
                    description:
                        "New ones show up on their own. Turn off to choose which to show.",
                    condition: () => sourceWebcams,
                },
            },
            {
                name: "cameras",
                type: "array",
                labels: { singular: "Camera", plural: "Cameras" },
                admin: {
                    description: sourceWebcams
                        ? `Cameras with an image address, shown after ${source.name}'s. With every webcam turned off, choose ${source.name}'s here too, in the order to show them.`
                        : "Each camera's name and image address.",
                },
                fields: [
                    {
                        name: "kind",
                        type: "select",
                        label: "Camera",
                        defaultValue: "source",
                        options: [
                            { label: source.name, value: "source" },
                            { label: "Image address", value: "url" },
                        ],
                        admin: {
                            // With every webcam shown, rows are the cameras
                            // added to them.
                            condition: (_, __, { blockData }) =>
                                sourceWebcams &&
                                blockData?.allWebcams === false,
                        },
                    },
                    resortEntity({
                        name: "webcam",
                        entityType: "webcam",
                        admin: {
                            condition: (_, row, { blockData }) =>
                                kind(row, blockData) === "source",
                        },
                    }),
                    {
                        name: "name",
                        type: "text",
                        localized: true,
                        validate: (value, { siblingData, blockData }) =>
                            kind(siblingData, blockData) !== "url" ||
                            Boolean(value?.trim()) ||
                            "Give the camera a name.",
                        admin: {
                            condition: (_, row, { blockData }) =>
                                kind(row, blockData) === "url",
                        },
                    } satisfies TextField,
                    {
                        name: "imageUrl",
                        type: "text",
                        label: "Image address",
                        validate: (value, { siblingData, blockData }) =>
                            kind(siblingData, blockData) !== "url" ||
                            isImageUrl(value) ||
                            "Enter the image's full address, starting with https://.",
                        admin: {
                            description:
                                "An address that always serves the camera's newest image.",
                            condition: (_, row, { blockData }) =>
                                kind(row, blockData) === "url",
                        },
                    } satisfies TextField,
                    {
                        type: "row",
                        admin: {
                            condition: (_, row, { blockData }) =>
                                kind(row, blockData) === "url",
                        },
                        fields: [
                            {
                                name: "elevation",
                                type: "number",
                                min: 0,
                            },
                            {
                                name: "elevationUnit",
                                type: "select",
                                label: "Unit",
                                defaultValue: "m",
                                options: [
                                    { label: "Meters", value: "m" },
                                    { label: "Feet", value: "ft" },
                                ],
                            },
                        ],
                    },
                ],
            },
            {
                name: "daylight",
                type: "checkbox",
                label: "Show the last daylight image at night",
                defaultValue: false,
                admin: {
                    condition: () => can("webcamDaylight"),
                },
            },
        ],
    });

    blocks.push({
        slug: POWDER_ALERTS_BLOCK,
        interfaceName: "MtnPowderAlertsBlock",
        admin: blockAdmin(BLOCK_GROUPS.signUps, BellRing),
        labels: {
            singular: "Powder alerts sign-up",
            plural: "Powder alerts sign-ups",
        },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
            },
            {
                name: "body",
                type: "textarea",
                label: "Text",
                localized: true,
            },
            cardImage(imageCollection),
            {
                type: "row",
                fields: [
                    {
                        name: "thresholds",
                        label: "Snowfall amounts",
                        type: "select",
                        hasMany: true,
                        required: true,
                        defaultValue: DEFAULT_THRESHOLDS,
                        options: POWDER_THRESHOLDS.map((threshold) => ({
                            label: `${threshold.metric} cm / ${threshold.imperial}"`,
                            value: threshold.value,
                        })),
                    },
                    {
                        name: "countries",
                        type: "select",
                        hasMany: true,
                        required: true,
                        defaultValue: COUNTRIES.map((country) => country.iso),
                        options: COUNTRIES.map((country) => ({
                            label: `${country.name} (+${country.dial})`,
                            value: country.iso,
                        })),
                    },
                ],
            },
        ],
    });

    const offeredKinds = offeredHighlightKinds(source);

    blocks.push({
        slug: "mtnHighlights",
        interfaceName: "MtnHighlightsBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, MountainSnow),
        labels: {
            singular: "Mountain highlights",
            plural: "Mountain highlights",
        },
        fields: [
            {
                name: "kind",
                type: "select",
                label: "Type",
                required: true,
                // No default: it would be a database default, and the kinds
                // on offer depend on the source.
                options: HIGHLIGHT_KINDS.map((kind) => ({
                    label: ENTITY_LABELS[kind],
                    value: kind,
                })),
                filterOptions: ({ options }) =>
                    options.filter((option) =>
                        (offeredKinds as string[]).includes(
                            typeof option === "string" ? option : option.value
                        )
                    ),
            },
            {
                name: "heading",
                type: "text",
                localized: true,
            },
            {
                name: "showArea",
                type: "checkbox",
                defaultValue: true,
            },
            {
                name: "showFeatures",
                type: "checkbox",
                defaultValue: true,
                admin: {
                    condition: (_, block) => block?.kind === "terrain_park",
                },
            },
            {
                name: "cardLayout",
                type: "select",
                label: "Layout",
                defaultValue: "auto",
                options: [
                    { label: "Automatic", value: "auto" },
                    { label: "Grid", value: "grid" },
                    { label: "Full width", value: "full" },
                ],
            },
            {
                name: "items",
                type: "array",
                // Named after the block's type in the admin.
                label: "Items",
                labels: { singular: "Item", plural: "Items" },
                admin: {
                    components: {
                        Field: "@mtncms/core/client#HighlightItemsField",
                    },
                    condition: (_, block) =>
                        isHighlightKind(block?.kind) &&
                        can(entityCapability(block.kind)),
                },
                fields: [
                    resortEntity({
                        name: "entity",
                        label: "Item",
                        typeFrom: "kind",
                        required: true,
                    }),
                    {
                        name: "image",
                        type: "upload",
                        label: "Photo",
                        relationTo: imageCollection as CollectionSlug,
                        admin: {
                            description: `Leave empty to use the photos from ${source.name}.`,
                        },
                    },
                    {
                        name: "content",
                        type: "richText",
                        label: "Description",
                        localized: true,
                    },
                    cardColorField,
                ],
            },
        ],
    });

    blocks.push({
        slug: "mtnParkingStatus",
        interfaceName: "MtnParkingStatusBlock",
        admin: blockAdmin(BLOCK_GROUPS.mountain, SquareParking),
        labels: { singular: "Parking status", plural: "Parking status" },
        fields: [
            {
                name: "heading",
                type: "text",
                defaultValue: "Parking Lots",
                localized: true,
            },
        ],
    });

    return blocks;
}

export const POWDER_ALERTS_BLOCK = "mtnPowderAlerts";

/**
 * What each block that needs live data needs of the source. A layout
 * doesn't offer the ones its source can't fill.
 */
const BLOCK_NEEDS: Record<
    string,
    (source: Pick<DataSource, "capabilities">) => boolean
> = {
    mtnSnowReport: (source) => snowReportSections(source).length > 0,
    mtnHours: (source) => hasCapability(source, "hours"),
    [POWDER_ALERTS_BLOCK]: (source) => hasCapability(source, "powderAlerts"),
    mtnHighlights: (source) => offeredHighlightKinds(source).length > 0,
    mtnParkingStatus: (source) => hasCapability(source, "parkingLots"),
    // The Amenities collection wraps the source's amenities; without them there are none.
    amenitiesDirectory: supportsAmenities,
    hotelBooking: supportsAmenities,
};

/**
 * The slugs of the blocks a source can't fill, live data first, then the
 * site's own among `blocks`.
 */
export function unavailableBlocks(
    source: Pick<DataSource, "capabilities">,
    blocks: readonly Block[] = []
): string[] {
    return [
        ...Object.entries(BLOCK_NEEDS).flatMap(([slug, available]) =>
            available(source) ? [] : [slug]
        ),
        ...unavailableSiteBlocks(blocks, source),
    ];
}

/**
 * The layout's block filter: it leaves out the blocks the source can't
 * fill, and the powder alerts block while the resort doesn't offer text
 * alerts, which only its source knows. Saving a page that has one asks for
 * it to be removed. When the source can't be asked about text alerts, the
 * block is offered, so pages still save.
 */
export function layoutFilter(
    blocks: Block[],
    source: Pick<DataSource, "capabilities">,
    offered: (req: PayloadRequest) => Promise<boolean>
): BlocksField["filterOptions"] {
    const unavailable = new Set(unavailableBlocks(source, blocks));
    const available = blocks
        .map((block) => block.slug)
        .filter((slug) => !unavailable.has(slug));
    const all = unavailable.size ? available : true;
    if (!available.includes(POWDER_ALERTS_BLOCK)) {
        return unavailable.size ? () => available : undefined;
    }
    const others = available.filter((slug) => slug !== POWDER_ALERTS_BLOCK);
    return async ({ req }) =>
        (await offered(req).catch(() => true)) ? all : others;
}
