import { HERO_OPEN_METRICS, SNOW_REPORT_SECTIONS } from "../blocks/live.ts";
import { EMBED_PERMISSIONS } from "../render/embed.ts";
import { COUNTRIES, POWDER_THRESHOLDS } from "../render/powderAlertSignup.ts";
import { ICON_OPTIONS } from "../render/icons.tsx";
import { SWATCHES } from "../fields/tone.ts";
import { richText, LOREM } from "./richText.ts";
import { SHOWCASE_IDS } from "./source.ts";

type Id = string | number;
type Data = Record<string, unknown>;

/** What examples can point at: the showcase's uploads, pages and content. */
export interface ShowcaseContext {
    /** Landscape photos: the starter site's sample photo, five times. */
    photos: Id[];
    /** A tall crop of the sample photo, for how blocks crop one. */
    portrait: Id;
    /** A very wide crop of the sample photo. */
    panorama: Id;
    /** MtnCMS's logo: wide and square, mixed. */
    logos: Id[];
    /** Square icons (MtnCMS's mark), e.g. a review site's. */
    icons: Id[];
    /** A PDF in Documents. */
    document: Id;
    /**
     * A link to a showcase page by its slug (`blockPage()` for a block's),
     * or a path when the site hasn't that page.
     */
    page(label: string, slug: string): Data;
    url(label: string, url: string): Data;
    /** A link to the PDF. */
    download(label: string): Data;
    /** A page's ID by its slug, if the site has it. */
    pageId(slug: string): Id | undefined;
    /** The page for an amenity category, if the site has them. */
    amenity(category: keyof typeof SHOWCASE_IDS.amenities): Id | undefined;
    /** Products by title. */
    product(title: string): Id | undefined;
}

/** The slug of the showcase's page of a block's examples. */
export function blockPage(blockSlug: string): string {
    return `showcase-${blockSlug.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/** One block as the showcase shows it, under a label saying what it shows. */
export interface BlockExample {
    /**
     * What's particular about it. It's the block's heading, unless the
     * example sets one (even an empty one) or the block has none; then
     * it's a heading above it.
     */
    label: string;
    block(context: ShowcaseContext): Data;
}

/** Examples by block slug, for `seedShowcase()`'s `examples`. */
export type BlockExamples = Record<string, BlockExample[]>;

const example = (
    label: string,
    block: BlockExample["block"]
): BlockExample => ({
    label,
    block,
});

const values = <T extends { value: string }>(options: readonly T[]) =>
    options.map((option) => option.value);

const LONG_HEADING =
    "A heading long enough to wrap onto a second or even a third line on a phone";

/**
 * Every MtnCMS block, each with its options and edge cases: an empty
 * heading, a long one, a missing photo, one item and the most allowed.
 * `showcase.test.ts` checks every block has examples, and every choice
 * of every select is in one, so a new block or option needs one here.
 */
export const CORE_BLOCK_EXAMPLES = {
    pageHeader: [
        example("Page header", () => ({})),
        example("With a subheading", () => ({
            subheading:
                "The text below a page's heading, up to 240 characters: enough for a sentence or two about the page.",
        })),
        example("With a photo", (c) => ({
            subheading: "Always on the nav color, whatever its background.",
            image: c.photos[0],
        })),
        example("With a tall photo", (c) => ({ image: c.portrait })),
        example("Empty heading: the page's title", () => ({ heading: "" })),
        example("Light background", () => ({ tone: "surface" })),
        example("Dark background", () => ({ tone: "inverse" })),
        example("No background", () => ({ tone: "default" })),
        example("Long heading", () => ({
            heading: LONG_HEADING,
            subheading: LOREM,
        })),
    ],
    hero: [
        example("Photo, button and today's conditions", (c) => ({
            subheading: "Eight inches overnight. First chair at 9.",
            season: "auto",
            image: c.photos[0],
            button: c.page("Buy tickets", blockPage("pricingTable")),
            showConditions: true,
            conditionsLink: c.page("Full report", blockPage("mtnSnowReport")),
            webcamsLink: c.page("Webcams", blockPage("mtnWebcam")),
        })),
        example("No photo", () => ({
            subheading: "On the nav color.",
        })),
        example("Season snow and everything open, light card", (c) => ({
            image: c.photos[2],
            showConditions: true,
            snowMetrics: ["snowBest", "snowSeason", "baseDepth"],
            openMetrics: values(HERO_OPEN_METRICS),
            cardTone: "surface",
        })),
        example("Snowfall windows", (c) => ({
            image: c.photos[2],
            showConditions: true,
            snowMetrics: ["snowOvernight", "snow48h", "snow7d"],
        })),
        example("Summer conditions, brand card, no snow", (c) => ({
            image: c.photos[3],
            showConditions: true,
            season: "summer",
            snowMetrics: [],
            openMetrics: ["lifts", "runs"],
            cardTone: "primary",
        })),
        example("Always winter, dark card", (c) => ({
            image: c.photos[4],
            showConditions: true,
            season: "winter",
            cardTone: "inverse",
        })),
        example("Conditions without links, palette card", (c) => ({
            image: c.panorama,
            showConditions: true,
            snowMetrics: ["snow24h"],
            openMetrics: [],
            cardTone: "palette-1",
        })),
        ...(["accent", "palette-2", "palette-3", "palette-4"] as const).map(
            (cardTone) =>
                example(`Conditions card: ${cardTone}`, (c) => ({
                    image: c.photos[1],
                    showConditions: true,
                    cardTone,
                }))
        ),
        example("Tall photo, long heading, URL button", (c) => ({
            heading: LONG_HEADING,
            subheading:
                "A subheading as long as the hero allows: one hundred chars.",
            image: c.portrait,
            button: c.url("Book online", "https://example.com/book"),
        })),
        example("No heading", (c) => ({ heading: "", image: c.photos[1] })),
    ],
    quickLinks: [
        example("Four tiles on the nav color", (c) => ({
            tone: "header",
            items: [
                {
                    ...c.page("Tickets & passes", blockPage("pricingTable")),
                    icon: "ticket",
                },
                { ...c.page("Hours", blockPage("mtnHours")), icon: "clock" },
                {
                    ...c.page("Trail map", blockPage("mtnTrailMap")),
                    icon: "map",
                },
                {
                    ...c.page("Lessons", blockPage("programsList")),
                    icon: "lessons",
                },
            ],
        })),
        example("Nine tiles, each its own color", (c) => ({
            items: [
                ...[{ value: "auto" }, ...SWATCHES].map((swatch, index) => ({
                    ...c.page(
                        index === 0 ? "Automatic" : swatch.value,
                        blockPage("mtnWebcam")
                    ),
                    icon: ICON_OPTIONS[index % ICON_OPTIONS.length].value,
                    color: swatch.value,
                })),
                { ...c.download("Trail map PDF"), icon: "map" },
            ],
        })),
        example("Icons 1 to 9, all the brand color", (c) => ({
            heading: "",
            colors: "primary",
            items: ICON_OPTIONS.slice(0, 9).map((icon) => ({
                ...c.url(icon.label, "/"),
                icon: icon.value,
            })),
        })),
        example("Icons 10 to 18, all palette 1", (c) => ({
            colors: "palette-1",
            items: ICON_OPTIONS.slice(9, 18).map((icon) => ({
                ...c.url(icon.label, "/"),
                icon: icon.value,
            })),
        })),
        example("The rest of the icons, palette 2", (c) => ({
            colors: "palette-2",
            tone: "surface",
            items: ICON_OPTIONS.slice(18).map((icon) => ({
                ...c.url(icon.label, "/"),
                icon: icon.value,
            })),
        })),
        example("One tile, no icon", (c) => ({
            items: [c.url("Contact us", "mailto:info@example.com")],
        })),
        example("On the accent: one color", (c) => ({
            tone: "accent",
            items: [
                { ...c.url("Webcams", "/webcams"), icon: "webcam" },
                { ...c.url("Parking", "/getting-here"), icon: "car" },
                {
                    ...c.url("Weather", "/mountain-report"),
                    icon: "thermometer",
                },
            ],
        })),
        example("Dark, palette 3 and 4, long labels", (c) => ({
            tone: "inverse",
            colors: "palette-3",
            items: [
                {
                    ...c.url("A label long enough to wrap in its tile", "/"),
                    icon: "info",
                },
                {
                    ...c.url("Another long one, in palette 4", "/"),
                    icon: "gift",
                    color: "palette-4",
                },
            ],
        })),
    ],
    content: [
        example("Every kind of text", (c) => ({
            richText: richText(
                { h2: "A heading" },
                [
                    "A paragraph with ",
                    { bold: "bold" },
                    ", ",
                    { italic: "italic" },
                    ", a ",
                    {
                        link: "link to another site",
                        url: "https://example.com",
                    },
                    " and one to ",
                    ...[c.pageId("home")].map((page) =>
                        page === undefined
                            ? "the home page"
                            : { link: "the home page", page }
                    ),
                    ".",
                ],
                LOREM,
                { h3: "A smaller heading" },
                { ul: ["A bulleted list", "Of three", "Items"] },
                { ol: ["A numbered list", "In order"] },
                { quote: "A quotation, set apart from the text around it." },
                {
                    buttons: [
                        { ...c.page("A button", blockPage("pricingTable")) },
                        { ...c.url("The quieter one", "https://example.com") },
                    ],
                }
            ),
        })),
        example("One short paragraph", () => ({
            richText: richText("Just a sentence."),
        })),
        example("A long text, light background", () => ({
            tone: "surface",
            richText: richText(LOREM, LOREM, { h2: "More" }, LOREM, LOREM),
        })),
        example("On the brand color", () => ({
            tone: "primary",
            richText: richText({ h2: "Text on the brand color" }, LOREM, {
                ul: ["White text", "Where it reads"],
            }),
        })),
    ],
    cards: [
        example("One card: photo, badge, text and a link", (c) => ({
            items: [
                {
                    image: c.photos[1],
                    badge: "New this season",
                    title: "Learn to ski in three days",
                    content: richText([
                        "Lessons, rentals and a lift ticket, ",
                        { bold: "all in one price" },
                        ".",
                    ]),
                    link: c.page(
                        "Lessons and rentals",
                        blockPage("programsList")
                    ),
                },
            ],
        })),
        example("One card: a tall photo, in a color", (c) => ({
            items: [
                {
                    image: c.portrait,
                    title: "Its photo is cropped to the card",
                    content: richText(LOREM, { ul: ["A list", "In a card"] }),
                    link: c.download("Download the map"),
                    cardTone: "primary",
                },
            ],
        })),
        example("One card, without a photo", (c) => ({
            items: [
                {
                    badge: "Ends Sunday",
                    title: "A card without a photo",
                    content: richText(LOREM),
                    link: c.url("Its link", "/"),
                },
            ],
        })),
        example("One card, just a title", () => ({
            items: [{ title: "Just a title" }],
        })),
        example("Two in a row", (c) => ({
            items: [
                {
                    image: c.photos[0],
                    badge: "Winter",
                    title: LONG_HEADING,
                    content: richText(LOREM),
                    link: c.url("Its link", "/"),
                },
                {
                    image: c.photos[2],
                    title: "A shorter one, its link lined up",
                    link: c.url("Its link", "/"),
                },
            ],
        })),
        example("Three in a row, one without a photo or a link", (c) => ({
            items: [
                {
                    image: c.photos[0],
                    title: "Lift tickets",
                    content: richText("Good all day."),
                    link: c.url("Buy tickets", "/"),
                },
                {
                    title: "Season passes",
                    content: richText(LOREM),
                },
                {
                    image: c.photos[1],
                    badge: "Best value",
                    title: "Four-packs",
                    link: c.url("See the four-pack", "/"),
                },
            ],
        })),
        example("Four: two rows of two", (c) => ({
            items: [0, 1, 2, 3].map((n) => ({
                image: c.photos[n % c.photos.length],
                title: `Card ${n + 1}`,
                content: richText("Rows stay full."),
            })),
        })),
        example("Every card color, on a light background", (c) => ({
            tone: "surface",
            items: ["none", "surface", ...values(SWATCHES)].map((cardTone) => ({
                badge: "A badge",
                title: cardTone,
                content: richText("The whole card in this color."),
                link: c.url("Its link", "/"),
                cardTone,
            })),
        })),
        example("Just a border, on the brand color", (c) => ({
            tone: "primary",
            items: [
                {
                    image: c.photos[2],
                    badge: "A badge",
                    title: "The border follows the background",
                    content: richText(LOREM),
                    link: c.url("Its link", "/"),
                },
            ],
        })),
    ],
    stats: [
        example("Six stats", () => ({
            items: [
                { value: "3,200", unit: "acres", label: "Skiable terrain" },
                { value: "62", label: "Runs" },
                { value: "11", label: "Lifts" },
                { value: "4,350", unit: "ft", label: "Vertical drop" },
                { value: "512", unit: "in", label: "Average snowfall" },
                { value: "3", label: "Terrain parks" },
            ],
        })),
        example("One stat", () => ({
            items: [{ value: "1965", label: "Skiing since" }],
        })),
        example("Each its own color, on dark", () => ({
            tone: "inverse",
            items: [{ value: "auto" }, ...SWATCHES.slice(0, 5)].map(
                (swatch, index) => ({
                    value: String(index + 1),
                    label: swatch.value,
                    color: swatch.value,
                })
            ),
        })),
        example("All one color, long values", () => ({
            colors: "palette-3",
            items: [
                {
                    value: "1,234,567",
                    unit: "skier visits",
                    label: "Last season",
                },
                {
                    value: "-40°",
                    label: "Coldest day on record, at the summit",
                },
            ],
        })),
        example("On a palette color, no heading", () => ({
            heading: "",
            tone: "palette-2",
            items: [
                { value: "4", label: "In palette 4", color: "palette-4" },
                { value: "5", label: "In the accent", color: "accent" },
            ],
        })),
    ],
    quote: [
        example("One quote, large", (c) => ({
            quotes: [
                {
                    quote: "The best powder day of my life. The lifties were friendly and the chili was hot.\n\nWe'll be back next year.",
                    name: "Sam R.",
                    detail: "Google review",
                    icon: c.icons[0],
                    url: "https://example.com/review",
                },
            ],
        })),
        example("Two side by side", (c) => ({
            colors: "palette-1",
            quotes: [
                {
                    quote: "Great lessons for the kids.",
                    name: "Alex",
                    detail: "Tripadvisor",
                    icon: c.icons[1],
                },
                {
                    quote: "Short lines even on a Saturday.",
                    name: "Jordan",
                },
            ],
        })),
        example("Three, without names", () => ({
            tone: "surface",
            colors: "auto",
            quotes: [
                { quote: LOREM },
                { quote: "Short." },
                { quote: "Medium length, a sentence or so." },
            ],
        })),
        example("On the brand color", () => ({
            tone: "primary",
            colors: "accent",
            quotes: [{ quote: "On the brand color.", name: "A guest" }],
        })),
    ],
    newsletterSignup: [
        example("Sign-up", (c) => ({
            body: "News, deals and powder days, once a week.",
            image: c.photos[2],
            imageHeight: "short",
            actionUrl:
                "https://example.us1.list-manage.com/subscribe/post?u=1&id=2",
        })),
        example("A tall photo and its own fields", (c) => ({
            heading: "Get the newsletter",
            image: c.photos[3],
            imageHeight: "tall",
            actionUrl: "https://example.com/subscribe",
            emailFieldName: "email_address",
            buttonLabel: "Sign me up",
        })),
        example("Dark, palette card", () => ({
            tone: "inverse",
            cardTone: "palette-2",
            actionUrl: "https://example.com/subscribe",
        })),
    ],
    gallery: [
        example("Five photos with titles and a button", (c) => ({
            photos: c.photos.slice(0, 5).map((image, index) => ({
                image,
                title: `Photo ${index + 1}`,
                description:
                    index === 1 ? LOREM : "A line or two about the photo.",
                ...(index === 0
                    ? {
                          button: c.page(
                              "Plan your visit",
                              blockPage("contactDetails")
                          ),
                      }
                    : {}),
            })),
        })),
        example("One photo", (c) => ({ photos: [{ image: c.photos[1] }] })),
        example("Mixed shapes, not full screen", (c) => ({
            fullScreen: false,
            photos: [
                { image: c.portrait, title: "A tall one" },
                { image: c.panorama, title: "A wide one" },
                { image: c.photos[0] },
            ],
        })),
    ],
    video: [
        example("YouTube, its own thumbnail", () => ({
            url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
            shape: "auto",
            caption: "A caption below the video.",
        })),
        example("Vimeo, classic shape", () => ({
            url: "https://vimeo.com/1084537",
            shape: "classic",
        })),
        example("A YouTube Short, vertical, with a cover", (c) => ({
            url: "https://www.youtube.com/shorts/aqz-KE-bpKQ",
            shape: "vertical",
            poster: c.portrait,
        })),
        example("Widescreen with a cover image, on dark", (c) => ({
            heading: "",
            tone: "inverse",
            url: "https://youtu.be/aqz-KE-bpKQ",
            shape: "wide",
            poster: c.photos[2],
            caption: "No heading.",
        })),
    ],
    embed: [
        example("Fixed height", () => ({
            url: "https://www.openstreetmap.org/export/embed.html?bbox=-111.45%2C45.25%2C-111.35%2C45.31&layer=mapnik",
            title: "A map of the resort",
            shape: "height",
            height: 400,
            caption: "Another site's page in a frame.",
        })),
        example("Widescreen, every permission", () => ({
            url: "https://www.openstreetmap.org/export/embed.html?bbox=-111.45%2C45.25%2C-111.35%2C45.31&layer=mapnik",
            shape: "wide",
            allow: values(EMBED_PERMISSIONS),
        })),
        example("Classic", () => ({
            url: "https://www.openstreetmap.org/export/embed.html?bbox=-111.45%2C45.25%2C-111.35%2C45.31&layer=mapnik",
            shape: "classic",
            allow: [],
        })),
        example("Square, light background", () => ({
            tone: "surface",
            url: "https://www.openstreetmap.org/export/embed.html?bbox=-111.45%2C45.25%2C-111.35%2C45.31&layer=mapnik",
            shape: "square",
        })),
    ],
    logos: [
        example("Medium, on the brand color", (c) => ({
            size: "medium",
            logos: c.logos.map((logo, index) => ({
                name: `Partner ${index + 1}`,
                logo,
                ...(index % 2 ? { url: "https://example.com" } : {}),
            })),
        })),
        example("Small, light background", (c) => ({
            size: "small",
            tone: "surface",
            logos: c.logos.slice(0, 3).map((logo, index) => ({
                name: `Sponsor ${index + 1}`,
                logo,
                url: "/partners",
            })),
        })),
        example("Large, one logo", (c) => ({
            size: "large",
            tone: "default",
            logos: [{ name: "Main sponsor", logo: c.logos[0] }],
        })),
    ],
    faq: [
        example("Frequently asked questions", (c) => ({
            items: [
                {
                    question: "When does the season start?",
                    answer: richText("Usually the last weekend of November."),
                },
                {
                    question: "Can I bring my dog?",
                    answer: richText("On the summer trails, on a leash:", {
                        ul: ["Summit Trail", "Lake Loop"],
                    }),
                },
                {
                    question:
                        "A question long enough to wrap onto a second line on a phone, or more?",
                    answer: richText(LOREM, LOREM, {
                        buttons: [
                            c.page("Contact us", blockPage("contactDetails")),
                        ],
                    }),
                },
            ],
        })),
        example("One question, on dark", () => ({
            tone: "inverse",
            items: [
                {
                    question: "Is there parking?",
                    answer: richText("Yes, free in the Lower Lot."),
                },
            ],
        })),
    ],
    contactDetails: [
        example("Map and directions", () => ({})),
        example("Pinned with a Google Maps link", () => ({
            mapLink:
                "https://www.google.com/maps/place/Base+Lodge/@45.2857,-111.4012,15z",
        })),
        example("Directions only", () => ({ showMap: false })),
        example("Map only, light background", () => ({
            showDirections: false,
            tone: "surface",
        })),
    ],
    hotelBooking: [
        example("A hotel's booking form", (c) => ({
            body: "Ski-in, ski-out, steps from the gondola.",
            image: c.photos[1],
            imageHeight: "short",
            amenity: c.amenity("hotel"),
        })),
        example("A tall photo, dark card", (c) => ({
            heading: "",
            image: c.photos[4],
            imageHeight: "tall",
            cardTone: "inverse",
            amenity: c.amenity("hotel"),
        })),
    ],
    newsFeed: [
        example("Three latest", () => ({ limit: 3 })),
        example("One", () => ({ limit: 1, tone: "surface" })),
        example("Every news article, no heading", () => ({
            heading: "",
            limit: 50,
        })),
    ],
    eventsList: [
        example("Upcoming events", () => ({ limit: 5 })),
        example("Music only", () => ({ categories: ["music"], limit: 5 })),
        example("Music and family", () => ({
            categories: ["music", "family"],
            limit: 5,
        })),
        example("Promotions", () => ({
            heading: "Deals",
            categories: ["promotion"],
            limit: 5,
        })),
        example("A type with none: empty", () => ({
            categories: ["other"],
            limit: 5,
        })),
        example("Every event", () => ({ limit: 50, tone: "surface" })),
    ],
    amenitiesDirectory: [
        example("Every amenity", () => ({})),
        example("Dining", () => ({
            categories: ["restaurant", "coffee", "bar"],
            tone: "surface",
        })),
        example("Lodging", () => ({ categories: ["hotel", "lodge"] })),
        example("Activities, one on hold", () => ({
            categories: ["tubing", "skating"],
        })),
    ],
    pricingTable: [
        example("Lift tickets", () => ({ category: "lift_ticket" })),
        example("Season passes", () => ({ category: "season_pass" })),
        example("Packages, light background", () => ({
            category: "package",
            tone: "surface",
        })),
        example("Rentals, priced per day", () => ({ category: "rental" })),
        example("Gift cards: no fixed price", () => ({
            category: "gift_card",
        })),
        example("Picked products, to compare", (c) => ({
            products: [
                "Season pass (sample)",
                "Midweek pass",
                "Full-day lift ticket (sample)",
            ]
                .map(c.product)
                .filter((id) => id !== undefined),
        })),
        example("Every product, no heading", () => ({ heading: "" })),
        example("Season passes, cards in palette 1", () => ({
            category: "season_pass",
            cardTone: "palette-1",
        })),
        example("Rentals, dark cards on a light background", () => ({
            category: "rental",
            tone: "surface",
            cardTone: "inverse",
        })),
        example("Accent cards on the accent", () => ({
            category: "package",
            tone: "accent",
            cardTone: "accent",
        })),
        example("A category with none: empty", () => ({ category: "other" })),
    ],
    programsList: [
        example("Every program", () => ({})),
        example("Lessons", () => ({ category: "lesson" })),
        example("Childcare, dark", () => ({
            category: "childcare",
            tone: "inverse",
        })),
        example("Tours and guiding", () => ({ category: "guided" })),
        example("Snowboard lessons", () => ({
            category: "lesson",
            sport: "snowboard",
        })),
        example("Skiing, in winter", () => ({
            sport: "ski",
            season: "winter",
        })),
        example("Cross-country", () => ({ sport: "nordic" })),
        example("Mountain biking, in summer", () => ({
            sport: "bike",
            season: "summer",
        })),
        example("Lessons, cards in the brand color", () => ({
            category: "lesson",
            cardTone: "primary",
        })),
        example("For kids, light cards on palette 2", () => ({
            audience: "kids",
            tone: "palette-2",
            cardTone: "surface",
        })),
        example("Camps for teens", () => ({
            category: "camp",
            audience: "teens",
        })),
        example("For adults", () => ({ audience: "adults" })),
        example("A category with none: empty", () => ({ category: "other" })),
    ],
    jobsList: [
        example("Open positions", () => ({})),
        example("No heading, light background", () => ({
            heading: "",
            tone: "surface",
        })),
    ],
    mtnSnowReport: [
        example("Every section", (c) => ({
            season: "auto",
            webcamsLink: c.page("Webcams", blockPage("mtnWebcam")),
        })),
        example("Linked section headings", (c) => ({
            sections: ["lifts", "runs", "terrain-parks"],
            liftsLink: c.page("Lifts", blockPage("mtnTrailMap")),
            runsLink: c.page("Runs", blockPage("mtnTrailMap")),
            trailsLink: c.page("Trails", blockPage("mtnTrailMap")),
            parksLink: c.page("Terrain parks", blockPage("mtnTrailMap")),
        })),
        ...SNOW_REPORT_SECTIONS.map((section) =>
            example(`${section.label} only`, () => ({
                sections: [section.value],
            }))
        ),
        example("Snow without overnight or 48 hours", () => ({
            sections: ["snow"],
            snowFigures: { snowOvernight: false, snow48h: false },
        })),
        example("Snow and weather, no timestamps or gauges", () => ({
            sections: ["snow", "weather"],
            showTimestamps: false,
            showGauges: false,
        })),
        example("Always summer", () => ({ season: "summer" })),
        example("Always winter, on dark", () => ({
            season: "winter",
            tone: "inverse",
        })),
    ],
    mtnHours: [
        example("Regular hours and the calendar", () => ({})),
        example("Calendar only", () => ({ showRegularHours: false })),
        example("Regular hours only", () => ({ showCalendar: false })),
        example("Calendar without events", () => ({
            showCalendarEvents: false,
        })),
        example("Lifts' hours", () => ({ showLiftHours: true })),
        example("Every amenity's hours", () => ({ showAmenityHours: true })),
        example("Lifts' and amenities' hours", () => ({
            showLiftHours: true,
            showAmenityHours: true,
        })),
        example("Chosen amenities, light background", () => ({
            tone: "surface",
            showAmenityHours: true,
            amenities: [
                { amenity: SHOWCASE_IDS.amenities.restaurant },
                { amenity: SHOWCASE_IDS.amenities.bar },
                { amenity: SHOWCASE_IDS.amenities.tubing },
            ],
        })),
    ],
    mtnTrailMap: [
        example("Uploaded map, with a download", (c) => ({
            kind: "image",
            image: c.panorama,
            name: "Winter trail map",
            download: c.document,
        })),
        example("Uploaded map, its own name", (c) => ({
            kind: "image",
            image: c.photos[3],
        })),
    ],
    mtnWebcam: [
        example("Every webcam", () => ({})),
        example("At night, the last daylight images", () => ({
            daylight: true,
        })),
        example("Chosen webcams, and one by image address", () => ({
            allWebcams: false,
            cameras: [
                { kind: "source", webcam: SHOWCASE_IDS.webcams[1] },
                { kind: "source", webcam: SHOWCASE_IDS.webcams[0] },
                {
                    kind: "url",
                    name: "Picsum cam",
                    imageUrl: "https://picsum.photos/seed/mtncms/1280/720",
                    elevation: 8200,
                    elevationUnit: "ft",
                },
            ],
        })),
        example("A webcam the source no longer has", () => ({
            allWebcams: false,
            cameras: [
                { kind: "source", webcam: SHOWCASE_IDS.retiredWebcam },
                { kind: "source", webcam: SHOWCASE_IDS.webcams[2] },
            ],
        })),
        example("Every webcam, plus one by address in meters", () => ({
            tone: "inverse",
            cameras: [
                {
                    kind: "url",
                    name: "Village cam",
                    imageUrl: "https://picsum.photos/seed/village/1280/720",
                    elevation: 2400,
                    elevationUnit: "m",
                },
            ],
        })),
        example("A camera whose image doesn't load", () => ({
            allWebcams: false,
            cameras: [
                {
                    kind: "url",
                    name: "Broken cam",
                    imageUrl: "https://webcam.invalid/latest.jpg",
                },
            ],
        })),
    ],
    mtnPowderAlerts: [
        example("Never miss a powder day", (c) => ({
            body: "Get a text when fresh snow falls.",
            image: c.photos[3],
            imageHeight: "short",
        })),
        example("A tall photo, a few amounts, US only", (c) => ({
            heading: "",
            image: c.photos[0],
            imageHeight: "tall",
            thresholds: ["10cm-4in", "30cm-12in"],
            countries: ["US"],
        })),
        example("Every amount and country, palette card", () => ({
            tone: "surface",
            cardTone: "palette-4",
            thresholds: values(POWDER_THRESHOLDS),
            countries: COUNTRIES.map((country) => country.iso),
        })),
    ],
    mtnHighlights: [
        example("A run", () => ({
            kind: "run",
            items: [{ entity: SHOWCASE_IDS.runs[0] }],
        })),
        example("A run in a color, with our own photo and text", (c) => ({
            kind: "run",
            items: [
                {
                    entity: SHOWCASE_IDS.runs[1],
                    image: c.photos[1],
                    content: richText("Save this one for a powder day."),
                    cardTone: "accent",
                },
            ],
        })),
        example("Lifts, one on hold, each in a color", () => ({
            kind: "lift",
            cardLayout: "auto",
            items: SHOWCASE_IDS.lifts.map((entity, index) => ({
                entity,
                cardTone: (["primary", "palette-1", "inverse"] as const)[
                    index % 3
                ],
            })),
        })),
        example("A summer trail, light card", () => ({
            kind: "summer_trail",
            items: [
                {
                    entity: SHOWCASE_IDS.summerTrails[0],
                    cardTone: "surface",
                },
            ],
        })),
        example("Lifts, full width, without their areas", () => ({
            kind: "lift",
            cardLayout: "full",
            showArea: false,
            items: SHOWCASE_IDS.lifts.map((entity) => ({ entity })),
        })),
        example("Parks and their features, in our order, full width", () => ({
            kind: "terrain_park",
            items: [
                { entity: SHOWCASE_IDS.terrainParks[2] },
                { entity: SHOWCASE_IDS.terrainParks[0] },
                { entity: SHOWCASE_IDS.terrainParks[1] },
            ],
        })),
        example("Parks without features, in the palette", () => ({
            kind: "terrain_park",
            showFeatures: false,
            items: SHOWCASE_IDS.terrainParks.map((entity, index) => ({
                entity,
                cardTone: `palette-${(index % 4) + 1}`,
            })),
        })),
        example("Two parks with our own photo and text, in a grid", (c) => ({
            kind: "terrain_park",
            cardLayout: "grid",
            items: [
                {
                    entity: SHOWCASE_IDS.terrainParks[0],
                    image: c.photos[2],
                    content: richText("Our biggest park, with the jumps."),
                    cardTone: "palette-2",
                },
                {
                    entity: SHOWCASE_IDS.terrainParks[2],
                    content: richText("Built after the next big storm."),
                    cardTone: "palette-2",
                },
            ],
        })),
        example("Parks on dark, accent cards", () => ({
            kind: "terrain_park",
            tone: "inverse",
            items: SHOWCASE_IDS.terrainParks.map((entity) => ({
                entity,
                cardTone: "accent",
            })),
        })),
        example("Parks on dark, dark cards", () => ({
            kind: "terrain_park",
            tone: "inverse",
            items: SHOWCASE_IDS.terrainParks
                .slice(0, 2)
                .map((entity) => ({ entity, cardTone: "inverse" })),
        })),
    ],
    mtnParkingStatus: [
        example("Parking lots", () => ({})),
        example("No heading, light background", () => ({
            heading: "",
            tone: "surface",
        })),
    ],
} satisfies BlockExamples;
