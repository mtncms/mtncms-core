import { ValidationError, type Block, type CollectionSlug } from "payload";
import {
    AppWindow,
    BedDouble,
    CircleQuestionMark,
    Handshake,
    Heading,
    Image,
    Images,
    LayoutGrid,
    LayoutPanelLeft,
    Mail,
    MapPinned,
    Mountain,
    Pilcrow,
    Quote,
    SquarePlay,
} from "lucide";

import { BLOCK_GROUPS, blockAdmin } from "../admin/groups.ts";
import { hasCapability, type DataSource } from "../data/types.ts";
import { cardImage } from "../fields/cardImage.ts";
import {
    DEFAULT_HERO_OPEN_METRICS,
    DEFAULT_HERO_SNOW_METRICS,
    HERO_OPEN_METRICS,
    HERO_SNOW_LIMIT,
    HERO_SNOW_METRICS,
    heroOpenMetrics,
    seasonField,
    type ConditionsMetric,
} from "./live.ts";
import {
    cardColorField,
    conditionsCardToneField,
    itemColorField,
} from "../fields/tone.ts";
import {
    buttonLink,
    isLinkUrl,
    linkFields,
    linkHasDestination,
} from "../fields/links.ts";
import { adminText } from "../i18n/admin/index.ts";
import { ICON_OPTIONS } from "../render/icons.tsx";
import { isShortMapsLink, mapsPlace, resolveMapsLink } from "../render/maps.ts";
import { EMBED_PERMISSIONS, embedUrl } from "../render/embed.ts";
import { parseVideoLink } from "../render/video.ts";

/** The video block's shapes; automatic is vertical for a YouTube Short. */
export const VIDEO_SHAPES = [
    { label: "Automatic", value: "auto" },
    { label: "Widescreen (16:9)", value: "wide" },
    { label: "Classic (4:3)", value: "classic" },
    { label: "Vertical (9:16)", value: "vertical" },
];

/** The embed block's shapes; a fixed height suits most widgets and forms. */
export const EMBED_SHAPES = [
    { label: "Fixed height", value: "height" },
    { label: "Widescreen (16:9)", value: "wide" },
    { label: "Classic (4:3)", value: "classic" },
    { label: "Square", value: "square" },
];

export const HERO_SUBHEADING_MAX = 100;
export const PAGE_HEADER_SUBHEADING_MAX = 240;

export function createEditorialBlocks(
    imageCollection: string,
    linkTo: CollectionSlug[],
    source: DataSource
): Block[] {
    // Every site has the conditions card's fields, so its database doesn't
    // depend on the source; they're shown when the source has conditions.
    const conditions = hasCapability(source, "conditions");
    const showConditions = (_: unknown, block: { showConditions?: boolean }) =>
        conditions && Boolean(block?.showConditions);
    const snow = hasCapability(source, "snowReports");
    const openMetrics = heroOpenMetrics(source);
    // The home page's (or a landing page's) tall photo and heading, with
    // today's conditions. Other pages open with a page header.
    const HeroBlock: Block = {
        slug: "hero",
        interfaceName: "HeroBlock",
        admin: blockAdmin(BLOCK_GROUPS.headers, Image),
        labels: { singular: "Hero", plural: "Heroes" },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
            },
            {
                name: "subheading",
                type: "text",
                localized: true,
                maxLength: HERO_SUBHEADING_MAX,
            },
            buttonLink(linkTo, {
                name: "button",
                label: "Button",
                defaultType: "reference",
            }),
            {
                name: "image",
                type: "upload",
                relationTo: imageCollection as CollectionSlug,
            },
            {
                name: "showConditions",
                type: "checkbox" as const,
                label: "Show today's conditions",
                admin: {
                    condition: () => conditions,
                },
            },
            {
                type: "collapsible",
                label: "Conditions card",
                admin: { condition: showConditions },
                fields: [
                    {
                        type: "row",
                        fields: [
                            {
                                name: "snowMetrics",
                                type: "select",
                                hasMany: true,
                                label: "Snow metrics",
                                defaultValue: snow
                                    ? DEFAULT_HERO_SNOW_METRICS
                                    : [],
                                options: HERO_SNOW_METRICS.map(
                                    ({ label, value }) => ({ label, value })
                                ),
                                validate: (
                                    value: string[] | null | undefined,
                                    {
                                        req,
                                    }: { req: { i18n?: { language?: string } } }
                                ) =>
                                    (value?.length ?? 0) <= HERO_SNOW_LIMIT ||
                                    adminText(
                                        req.i18n?.language,
                                        "Choose up to {count}.",
                                        { count: HERO_SNOW_LIMIT }
                                    ),
                                admin: {
                                    condition: () => snow,
                                    width: "50%",
                                },
                            },
                            {
                                name: "openMetrics",
                                type: "select",
                                hasMany: true,
                                label: "What's open",
                                defaultValue: DEFAULT_HERO_OPEN_METRICS.filter(
                                    (metric) => openMetrics.includes(metric)
                                ),
                                options: HERO_OPEN_METRICS.map(
                                    ({ label, value }) => ({ label, value })
                                ),
                                filterOptions: ({ options }) =>
                                    options.filter((option) =>
                                        openMetrics.includes(
                                            (typeof option === "string"
                                                ? option
                                                : option.value) as ConditionsMetric
                                        )
                                    ),
                                admin: {
                                    width: "50%",
                                },
                            },
                        ],
                    },
                    seasonField,
                    conditionsCardToneField,
                    buttonLink(linkTo, {
                        name: "conditionsLink",
                        label: "Conditions card link",
                    }),
                    buttonLink(linkTo, {
                        name: "webcamsLink",
                        label: "Webcams link",
                    }),
                ],
            },
        ],
    };

    // The heading at the top of every other page: the full width, with a
    // photo half the hero's height.
    const PageHeaderBlock: Block = {
        slug: "pageHeader",
        interfaceName: "PageHeaderBlock",
        admin: blockAdmin(BLOCK_GROUPS.headers, Heading),
        labels: { singular: "Page header", plural: "Page headers" },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                admin: { description: "Leave empty to use the page's title." },
            },
            {
                name: "subheading",
                type: "textarea",
                localized: true,
                maxLength: PAGE_HEADER_SUBHEADING_MAX,
            },
            {
                name: "image",
                type: "upload",
                relationTo: imageCollection as CollectionSlug,
            },
        ],
    };

    // A grid of colored tiles linking to what visitors look for most.
    const QuickLinksBlock: Block = {
        slug: "quickLinks",
        interfaceName: "QuickLinksBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, LayoutGrid),
        labels: { singular: "Quick links", plural: "Quick links" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "items",
                type: "array",
                labels: { singular: "Link", plural: "Links" },
                minRows: 1,
                maxRows: 9,
                fields: [
                    {
                        type: "row",
                        fields: [
                            {
                                name: "label",
                                type: "text",
                                localized: true,
                                required: true,
                                admin: { width: "50%" },
                            },
                            {
                                name: "icon",
                                type: "select",
                                options: ICON_OPTIONS,
                                admin: {
                                    width: "25%",
                                    components: {
                                        Field: "@mtncms/core/client#IconSelectField",
                                    },
                                },
                            },
                            {
                                ...itemColorField,
                                admin: {
                                    ...itemColorField.admin,
                                    width: "25%",
                                },
                            },
                        ],
                    },
                    ...linkFields(linkTo),
                ],
            },
        ],
    };

    const ContentBlock: Block = {
        slug: "content",
        interfaceName: "ContentBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, Pilcrow),
        labels: { singular: "Content", plural: "Content" },
        fields: [
            {
                name: "richText",
                type: "richText",
                required: true,
                localized: true,
            },
        ],
    };

    // One card fills the width, its photo beside the text; several share
    // a row, their photos on top.
    const CardsBlock: Block = {
        slug: "cards",
        interfaceName: "CardsBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, LayoutPanelLeft),
        labels: { singular: "Card", plural: "Cards" },
        fields: [
            {
                name: "items",
                type: "array",
                labels: { singular: "Card", plural: "Cards" },
                minRows: 1,
                required: true,
                fields: [
                    {
                        name: "image",
                        type: "upload",
                        relationTo: imageCollection as CollectionSlug,
                    },
                    {
                        type: "row",
                        fields: [
                            {
                                name: "badge",
                                type: "text",
                                localized: true,
                                admin: { width: "30%" },
                            },
                            {
                                name: "title",
                                type: "text",
                                required: true,
                                localized: true,
                                admin: { width: "70%" },
                            },
                        ],
                    },
                    { name: "content", type: "richText", localized: true },
                    {
                        name: "link",
                        type: "group",
                        label: "Link",
                        admin: {
                            description: "Optional",
                        },
                        fields: [
                            {
                                name: "label",
                                type: "text",
                                label: "Link text",
                                localized: true,
                                validate: (
                                    value: string | null | undefined,
                                    {
                                        siblingData,
                                    }: {
                                        siblingData: Parameters<
                                            typeof linkHasDestination
                                        >[0];
                                    }
                                ) =>
                                    Boolean(value) ||
                                    !linkHasDestination(siblingData) ||
                                    "Enter the link's text.",
                            },
                            ...linkFields(linkTo, { required: false }),
                        ],
                    },
                    cardColorField,
                ],
            },
        ],
    };

    const NewsletterSignupBlock: Block = {
        slug: "newsletterSignup",
        interfaceName: "NewsletterSignupBlock",
        admin: blockAdmin(BLOCK_GROUPS.signUps, Mail),
        labels: {
            singular: "Newsletter sign-up",
            plural: "Newsletter sign-ups",
        },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                defaultValue: "Get the Newsletter",
            },
            { name: "body", type: "textarea", localized: true },
            cardImage(imageCollection),
            {
                name: "actionUrl",
                type: "text",
                required: true,
                validate: (value: string | null | undefined) =>
                    isHttpsUrl(value) || "Use the form's full https:// URL.",
                admin: {
                    description:
                        "The form action URL from your email tool's embedded sign-up form (Mailchimp, Constant Contact…).",
                },
            },
            {
                type: "row",
                fields: [
                    {
                        name: "emailFieldName",
                        type: "text",
                        required: true,
                        defaultValue: "EMAIL",
                    },
                    {
                        name: "buttonLabel",
                        type: "text",
                        localized: true,
                        required: true,
                        defaultValue: "Subscribe",
                    },
                ],
            },
        ],
    };

    const LogosBlock = createLogosBlock(imageCollection);

    // Photos in a row the full width, panned through; the one in the
    // middle shows its title and description below.
    const GalleryBlock: Block = {
        slug: "gallery",
        interfaceName: "GalleryBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, Images),
        labels: { singular: "Photo gallery", plural: "Photo galleries" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "photos",
                type: "array",
                labels: { singular: "Photo", plural: "Photos" },
                minRows: 1,
                fields: [
                    {
                        name: "image",
                        type: "upload",
                        relationTo: imageCollection as CollectionSlug,
                        required: true,
                    },
                    {
                        name: "title",
                        type: "text",
                        localized: true,
                    },
                    {
                        name: "description",
                        type: "textarea",
                        localized: true,
                    },
                    buttonLink(linkTo, { name: "button", label: "Button" }),
                ],
            },
            {
                name: "fullScreen",
                type: "checkbox",
                label: "Allow opening photos in full screen",
                defaultValue: true,
            },
        ],
    };

    // A YouTube or Vimeo video, a poster with a play button until it's
    // pressed, so nothing loads from them before then.
    const VideoBlock: Block = {
        slug: "video",
        interfaceName: "VideoBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, SquarePlay),
        labels: { singular: "Video", plural: "Videos" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "url",
                type: "text",
                label: "Video link",
                required: true,
                localized: true,
                admin: {
                    description: "A YouTube or Vimeo link.",
                },
                validate: (value: string | null | undefined) =>
                    Boolean(parseVideoLink(value)) ||
                    "Paste a link to a YouTube or Vimeo video.",
            },
            {
                name: "shape",
                type: "select",
                required: true,
                defaultValue: "auto",
                options: VIDEO_SHAPES,
            },
            {
                name: "poster",
                type: "upload",
                label: "Cover image",
                relationTo: imageCollection as CollectionSlug,
                admin: {
                    description: "Leave empty for the video's own thumbnail.",
                },
            },
            {
                name: "caption",
                type: "textarea",
                localized: true,
            },
        ],
    };

    // Another site's page in a frame: a booking widget, a form, a live
    // stream. A YouTube or Vimeo video belongs in the video block.
    const EmbedBlock: Block = {
        slug: "embed",
        interfaceName: "EmbedBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, AppWindow),
        labels: { singular: "Embed", plural: "Embeds" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "url",
                type: "text",
                label: "Embed link",
                required: true,
                localized: true,
                validate: (value: string | null | undefined) =>
                    Boolean(embedUrl(value)) ||
                    "Use the page's full https:// URL.",
                admin: {
                    description:
                        "The address of the page to show, from the provider's embed or iframe code.",
                },
            },
            {
                name: "title",
                type: "text",
                localized: true,
            },
            {
                type: "row",
                fields: [
                    {
                        name: "shape",
                        type: "select",
                        required: true,
                        defaultValue: "height",
                        options: EMBED_SHAPES,
                        admin: { width: "50%" },
                    },
                    {
                        name: "height",
                        type: "number",
                        label: "Height (px)",
                        required: true,
                        defaultValue: 600,
                        min: 150,
                        max: 3000,
                        admin: {
                            width: "50%",
                            condition: (_, block) => block?.shape === "height",
                        },
                    },
                ],
            },
            {
                name: "allow",
                type: "select",
                label: "Permissions",
                hasMany: true,
                defaultValue: ["fullscreen"],
                options: EMBED_PERMISSIONS,
                admin: {
                    description:
                        "What the page may ask the visitor's browser for. Only give what it needs.",
                },
            },
            {
                name: "caption",
                type: "textarea",
                localized: true,
            },
        ],
    };

    const FaqBlock: Block = {
        slug: "faq",
        interfaceName: "FaqBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, CircleQuestionMark),
        labels: { singular: "FAQ", plural: "FAQs" },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                defaultValue: "Frequently Asked Questions",
            },
            {
                name: "items",
                type: "array",
                labels: { singular: "Question", plural: "Questions" },
                minRows: 1,
                fields: [
                    {
                        name: "question",
                        type: "text",
                        required: true,
                        localized: true,
                    },
                    {
                        name: "answer",
                        type: "richText",
                        required: true,
                        localized: true,
                    },
                ],
            },
        ],
    };

    // Where the resort is and how to get there. Phone and email are left to
    // the footer.
    const ContactDetailsBlock: Block = {
        slug: "contactDetails",
        interfaceName: "ContactDetailsBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, MapPinned),
        labels: {
            singular: "Map and directions",
            plural: "Maps and directions",
        },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                defaultValue: "Find Us",
                admin: {
                    description: "Shows the address from Site settings.",
                },
            },
            {
                name: "showDirections",
                type: "checkbox",
                defaultValue: true,
            },
            {
                name: "showMap",
                type: "checkbox",
                defaultValue: true,
            },
            {
                name: "mapLink",
                type: "text",
                label: "Google Maps link",
                validate: (value: string | null | undefined) =>
                    !value?.trim() ||
                    isShortMapsLink(value) ||
                    Boolean(mapsPlace(value)) ||
                    "Paste a link to the place on Google Maps.",
                hooks: {
                    // A short share link is saved as the link it stands
                    // for, so pages needn't follow it.
                    beforeChange: [
                        async ({ value, path, req }) => {
                            if (typeof value !== "string" || !value.trim()) {
                                return value;
                            }
                            // Payload runs this before `validate`, which
                            // answers for anything that isn't a short link.
                            if (!isShortMapsLink(value)) return value;
                            const link = await resolveMapsLink(value).catch(
                                () => value
                            );
                            if (mapsPlace(link)) return link;
                            throw new ValidationError({
                                errors: [
                                    {
                                        message: adminText(
                                            req.i18n?.language,
                                            "Couldn't find the place this link is for. Open it in Google Maps and copy the link from the address bar."
                                        ),
                                        path: path.join("."),
                                    },
                                ],
                            });
                        },
                    ],
                },
                admin: {
                    description:
                        "Paste the resort's Google Maps link to pin the map and directions to the right spot. Leave empty to use the address.",
                },
            },
        ],
    };

    // Facts that don't change with the day, set by the editor. Live numbers
    // (snowfall, lifts open) belong in the snow report.
    const StatsBlock: Block = {
        slug: "stats",
        interfaceName: "StatsBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, Mountain),
        labels: { singular: "Mountain stats", plural: "Mountain stats" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "items",
                type: "array",
                labels: { singular: "Stat", plural: "Stats" },
                minRows: 1,
                maxRows: 6,
                fields: [
                    {
                        type: "row",
                        fields: [
                            {
                                name: "value",
                                type: "text",
                                required: true,
                                admin: {
                                    width: "30%",
                                },
                            },
                            {
                                name: "unit",
                                type: "text",
                                localized: true,
                                admin: {
                                    width: "20%",
                                },
                            },
                            {
                                name: "label",
                                type: "text",
                                localized: true,
                                required: true,
                                admin: {
                                    width: "30%",
                                },
                            },
                            {
                                ...itemColorField,
                                admin: {
                                    ...itemColorField.admin,
                                    width: "20%",
                                },
                            },
                        ],
                    },
                ],
            },
        ],
    };

    // What visitors say: a review from Google Maps or Tripadvisor, a
    // guest's words. One alone is large; two or three sit side by side,
    // each beside a quotation mark in the block's colors.
    const QuoteBlock: Block = {
        slug: "quote",
        interfaceName: "QuoteBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, Quote),
        labels: { singular: "Quote", plural: "Quotes" },
        fields: [
            { name: "heading", type: "text", localized: true },
            {
                name: "quotes",
                type: "array",
                labels: { singular: "Quote", plural: "Quotes" },
                minRows: 1,
                maxRows: 3,
                fields: [
                    {
                        name: "quote",
                        type: "textarea",
                        required: true,
                        localized: true,
                    },
                    {
                        type: "row",
                        fields: [
                            {
                                name: "name",
                                type: "text",
                                admin: {
                                    width: "50%",
                                },
                            },
                            {
                                name: "detail",
                                type: "text",
                                localized: true,
                                admin: {
                                    width: "50%",
                                },
                            },
                        ],
                    },
                    {
                        name: "icon",
                        type: "upload",
                        relationTo: imageCollection as CollectionSlug,
                    },
                    {
                        name: "url",
                        type: "text",
                        label: "Link",
                        validate: (value: string | null | undefined) =>
                            !value ||
                            isLinkUrl(value) ||
                            "Use a full https:// URL, or a path like /partners.",
                    },
                ],
            },
        ],
    };

    // A hotel's booking form on another page, e.g. a lodging page, or a
    // button to its booking page. Hotels' own pages have it already.
    const HotelBookingBlock: Block = {
        slug: "hotelBooking",
        interfaceName: "HotelBookingBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, BedDouble),
        labels: { singular: "Hotel booking", plural: "Hotel bookings" },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                admin: { description: "Leave empty for Book your stay." },
            },
            { name: "body", type: "textarea", label: "Text", localized: true },
            cardImage(imageCollection),
            {
                name: "amenity",
                type: "relationship",
                relationTo: "amenities" as CollectionSlug,
                required: true,
                admin: {
                    description:
                        "The hotel to book, from its booking link in the resort's live data. Shows nothing while it has none.",
                },
            },
        ],
    };

    return [
        PageHeaderBlock,
        HeroBlock,
        QuickLinksBlock,
        ContentBlock,
        CardsBlock,
        StatsBlock,
        QuoteBlock,
        NewsletterSignupBlock,
        GalleryBlock,
        VideoBlock,
        EmbedBlock,
        LogosBlock,
        FaqBlock,
        ContactDetailsBlock,
        // The Amenities collection wraps the data source's amenities, so a layout only offers
        // this with them (see `unavailableBlocks()`).
        HotelBookingBlock,
    ];
}

/**
 * A row of logos, one size: sponsors, government partners,
 * accreditations. On a page, or above every page's footer (the footer's
 * logos); two in a row on one background read as one section with two
 * headings.
 */
export function createLogosBlock(imageCollection: string): Block {
    return {
        slug: "logos",
        interfaceName: "LogosBlock",
        admin: blockAdmin(BLOCK_GROUPS.content, Handshake),
        labels: { singular: "Logos", plural: "Logos" },
        fields: [
            {
                name: "heading",
                type: "text",
                localized: true,
                defaultValue: "Our Partners",
            },
            {
                name: "size",
                type: "select",
                required: true,
                defaultValue: "medium",
                options: LOGO_SIZES,
                admin: {
                    description:
                        "For logos in more than one size, add a block for each.",
                },
            },
            {
                name: "logos",
                type: "array",
                labels: { singular: "Logo", plural: "Logos" },
                minRows: 1,
                fields: [
                    { name: "name", type: "text", required: true },
                    {
                        name: "logo",
                        type: "upload",
                        relationTo: imageCollection as CollectionSlug,
                        required: true,
                    },
                    {
                        name: "url",
                        type: "text",
                        validate: (value: string | null | undefined) =>
                            !value ||
                            isLinkUrl(value) ||
                            "Use a full https:// URL, or a path like /partners.",
                    },
                ],
            },
        ],
    };
}

export const LOGO_SIZES = [
    { label: "Small", value: "small" },
    { label: "Medium", value: "medium" },
    { label: "Large", value: "large" },
];

function isHttpsUrl(value: string | null | undefined): boolean {
    try {
        return Boolean(value) && new URL(value as string).protocol === "https:";
    } catch {
        return false;
    }
}
