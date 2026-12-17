import type { Block, CollectionSlug, Field, Payload } from "payload";

import { unavailableBlocks } from "../blocks/live.ts";
import { DOCUMENTS_COLLECTION } from "../collections/documents.ts";
import { ORIGINAL_ONLY_CONTEXT } from "../collections/media.ts";
import { createPageBlocks } from "../collections/pages.ts";
import { supportsAmenities } from "../data/entities.ts";
import type { ResortInfo } from "../data/types.ts";
import { toneField } from "../fields/tone.ts";
import {
    getOptions,
    resortData,
    resortOptions,
    type Resort,
} from "../options.ts";
import { DEFAULT_COLORS } from "../render/color.ts";
import { SOCIAL_PLATFORMS } from "../render/icons.tsx";
import { revalidateWholeSite, SKIP_REVALIDATE } from "../revalidate.ts";
import { syncAmenities } from "../amenities.ts";
import { guessCurrency } from "../fields/prices.ts";
import {
    starterNewsArticle,
    starterPrograms,
    starterProducts,
} from "../seed.ts";
import {
    findSettings,
    FOOTER,
    HEADER,
    saveSettings,
    SITE_SETTINGS,
} from "../settings.ts";
import {
    blockPage,
    CORE_BLOCK_EXAMPLES,
    type BlockExample,
    type BlockExamples,
    type ShowcaseContext,
} from "./examples.ts";
import {
    MTNCMS_FAVICON_SVG,
    MTNCMS_ICON_SVG,
    MTNCMS_LOGO_SVG,
    MTNCMS_LOGO_WHITE_SVG,
    pdfFile,
} from "./images.ts";
import { LOREM, richText } from "./richText.ts";
import { SHOWCASE_IDS } from "./source.ts";

type Id = string | number;
type Data = Record<string, unknown>;

/**
 * What the showcase's pages' slugs start with, but for its index, which is
 * the home page.
 */
export const SHOWCASE_SLUG = "showcase";

export interface ShowcaseResult {
    /** The showcase's pages' slugs, the index first. */
    pages: string[];
    /** Blocks the site has with no examples, e.g. a site block's. */
    missingExamples: string[];
}

/**
 * Builds a showcase site on an empty database: a page per block with its
 * examples (every option, and the edge cases), a page of every background,
 * an index for a home page, and content and settings with every field
 * filled. The header has a menu of blocks for each of the admin's groups. For seeing and testing every block at once, against a data
 * source of its own (`showcaseSource()`), never on a resort's live site.
 *
 * `examples` adds the site's own blocks', by slug. A site block without
 * any gets a page saying so.
 */
export async function seedShowcase(
    payload: Payload,
    {
        resort: given,
        examples: siteExamples = {},
    }: { resort?: Resort; examples?: BlockExamples } = {}
): Promise<ShowcaseResult> {
    const options = getOptions(payload.config);
    const live = await resortData({ payload, resort: given, job: true });
    const resort = live.resort;
    const scope = resortOptions(resort);
    scope.context[SKIP_REVALIDATE] = true;
    const settingsContext = { payload, resort };

    const { totalDocs } = await payload.count({
        overrideAccess: true,
        collection: "pages" as CollectionSlug,
        ...scope,
    });
    if (totalDocs > 0) {
        throw new Error(
            "MtnCMS: the showcase needs a database of its own, without pages. This one has some."
        );
    }

    const create = async (collection: string, data: Data, draft = false) =>
        (
            await payload.create({
                overrideAccess: true,
                collection: collection as CollectionSlug,
                data: loose({
                    ...data,
                    _status: draft ? "draft" : "published",
                }),
                draft,
                ...scope,
            })
        ).id as Id;
    const update = (collection: string, id: Id, data: Data) =>
        payload.update({
            overrideAccess: true,
            collection: collection as CollectionSlug,
            id,
            data: loose(data),
            ...scope,
        });
    const upload = async (
        collection: string,
        name: string,
        data: Data,
        file: Buffer | string,
        mimetype: string
    ) => {
        const buffer = typeof file === "string" ? Buffer.from(file) : file;
        const created = await payload.create({
            overrideAccess: true,
            collection: collection as CollectionSlug,
            data: loose(data),
            ...scope,
            context: { ...scope.context, [ORIGINAL_ONLY_CONTEXT]: true },
            file: { data: buffer, mimetype, name, size: buffer.length },
        });
        return created.id as Id;
    };
    const svg = "image/svg+xml";
    const media = options.imageCollection;

    // Uploads: the starter site's sample photo and crops of it, and
    // MtnCMS's logo and mark.
    const {
        SHOWCASE_PANORAMA_WEBP,
        SHOWCASE_PORTRAIT_WEBP,
        HOME_SCREEN_ICON_PNG,
    } = await import("./photos.ts");
    const webp = "image/webp";
    const sample = await upload(
        media,
        "sample-hero.webp",
        {
            alt: "A snowboarder on a freshly groomed run beside a gondola, with snowy trees and mountains beyond",
        },
        Buffer.from(
            (await import("../assets/sampleHero.ts")).SAMPLE_HERO_WEBP,
            "base64"
        ),
        webp
    );
    const portrait = await upload(
        media,
        "showcase-portrait.webp",
        { alt: "A snowboarder below a gondola, in a tall photo" },
        Buffer.from(SHOWCASE_PORTRAIT_WEBP, "base64"),
        webp
    );
    const panorama = await upload(
        media,
        "showcase-panorama.webp",
        { alt: "Snowy trees and mountains, in a very wide photo" },
        Buffer.from(SHOWCASE_PANORAMA_WEBP, "base64"),
        webp
    );
    const logo = await upload(
        media,
        "showcase-logo.svg",
        { alt: "MtnCMS" },
        MTNCMS_LOGO_SVG,
        svg
    );
    const mark = await upload(
        media,
        "showcase-icon.svg",
        { alt: "MtnCMS" },
        MTNCMS_ICON_SVG,
        svg
    );
    // A wide logo and a square one, so logo rows have both shapes.
    const logos = [logo, mark, logo, logo, mark, logo];
    const icons = [mark, mark];
    const favicon = await upload(
        media,
        "showcase-favicon.svg",
        { alt: "Showcase Mountain" },
        MTNCMS_FAVICON_SVG,
        svg
    );
    const homeScreenIcon = await upload(
        media,
        "showcase-home-screen-icon.png",
        { alt: "Showcase Mountain" },
        Buffer.from(HOME_SCREEN_ICON_PNG, "base64"),
        "image/png"
    );
    const siteLogo = await upload(
        media,
        "showcase-site-logo.svg",
        { alt: "Showcase Mountain" },
        MTNCMS_LOGO_WHITE_SVG,
        svg
    );
    const document = await upload(
        DOCUMENTS_COLLECTION,
        "showcase-trail-map.pdf",
        { title: "Trail map (PDF)" },
        pdfFile("Showcase Mountain trail map"),
        "application/pdf"
    );
    // Blocks show up to five photos; they're all the sample.
    const photos = Array<Id>(5).fill(sample);

    // The amenities' pages, from the source, published as the starter
    // site's are.
    const findAll = async (collection: string) =>
        (
            await payload.find({
                overrideAccess: true,
                collection: collection as CollectionSlug,
                pagination: false,
                depth: 0,
                draft: true,
                ...scope,
            })
        ).docs as unknown as (Data & { id: Id })[];
    const amenityDocs = new Map<string, Id>();
    if (supportsAmenities(live.source)) {
        await syncAmenities(payload, { status: "published", resort });
        const ids = Object.entries(SHOWCASE_IDS.amenities);
        const categories = new Map(
            (await live.data.getAmenities()).map((amenity) => [
                amenity.id,
                ids.find(([, id]) => id === amenity.id)?.[0] ??
                    amenity.category,
            ])
        );
        for (const amenityDoc of await findAll("amenities")) {
            const category = categories.get(String(amenityDoc.amenity));
            if (category && !amenityDocs.has(category)) {
                amenityDocs.set(category, amenityDoc.id);
            }
        }
    }

    // Every page first, with just its header, so links between them are
    // to pages rather than paths; their blocks come after.
    const blocks = createPageBlocks(options);
    const pageIds = new Map<string, Id>();
    const stub = async (title: string, slug: string, subheading = "") => {
        const layout = [
            { blockType: "pageHeader", heading: title, subheading },
        ];
        pageIds.set(slug, await create("pages", { title, slug, layout }));
        return layout;
    };
    const home = await stub(
        "Showcase",
        "home",
        "Every block, each with its options and edge cases, and every background."
    );
    const blockPages = new Map<string, { slug: string; title: string }>();
    for (const block of blocks) {
        const title = blockLabel(block);
        const slug = blockPage(block.slug);
        await stub(title, slug);
        blockPages.set(block.slug, { slug, title });
    }
    const backgroundsSlug = `${SHOWCASE_SLUG}-backgrounds`;
    const backgroundsHeader = await stub(
        "Backgrounds",
        backgroundsSlug,
        "Every background a block can have, with a card and tiles on each."
    );

    const page = (label: string, slug: string): Data => {
        const id = pageIds.get(slug);
        return id === undefined
            ? { label, type: "custom", url: `/${slug}` }
            : {
                  label,
                  type: "reference",
                  reference: { relationTo: "pages", value: id },
              };
    };
    const context: ShowcaseContext = {
        photos,
        portrait,
        panorama,
        logos,
        icons,
        document,
        page,
        url: (label, url) => ({ label, type: "custom", url }),
        download: (label) => ({
            label,
            type: "reference",
            reference: { relationTo: DOCUMENTS_COLLECTION, value: document },
        }),
        pageId: (slug) => pageIds.get(slug),
        amenity: (category) => amenityDocs.get(category),
        product: () => undefined,
    };

    // The starter site's sample content, then the showcase's beside it.
    const resortInfo = await live.data.getResort();
    await create("news", {
        ...starterNewsArticle(resortInfo.name),
        publishedAt: new Date().toISOString(),
    });
    for (const doc of starterProducts()) await create("products", doc);
    for (const doc of starterPrograms()) await create("programs", doc);
    await seedContent({ create, update, context, amenityDocs });
    const products = new Map(
        (await findAll("products")).map((product) => [
            String(product.title),
            product.id,
        ])
    );
    context.product = (title) => products.get(title);

    // A summer home page, for the seasons.
    const summerHome = await create("pages", {
        title: "Summer home",
        slug: "summer-home",
        layout: [
            {
                blockType: "hero",
                heading: "Summer at Showcase Mountain",
                subheading: "Bikes, hikes and the lake.",
                image: sample,
                showConditions: true,
                season: "summer",
                button: page("Plan your visit", blockPage("contactDetails")),
            },
            { blockType: "eventsList", heading: "This summer", limit: 3 },
        ],
    });
    pageIds.set("summer-home", summerHome);

    // Each block's examples on its page, in the layout's order.
    const unavailable = new Set(unavailableBlocks(live.source, blocks));
    const examples: BlockExamples = { ...CORE_BLOCK_EXAMPLES, ...siteExamples };
    const missingExamples: string[] = [];
    for (const block of blocks) {
        const { slug } = blockPages.get(block.slug)!;
        const own = examples[block.slug] ?? [];
        if (!own.length) missingExamples.push(block.slug);
        const note = unavailable.has(block.slug)
            ? `The site's data source (${live.source.name}) can't fill this block, so the admin doesn't offer it and its examples are left out.`
            : !own.length
              ? `There are no examples of this block yet. Add some to the showcase's examples for "${block.slug}".`
              : undefined;
        await update("pages", pageIds.get(slug)!, {
            layout: [
                {
                    blockType: "pageHeader",
                    heading: blockLabel(block),
                    subheading: `The ${block.slug} block, ${own.length} way${own.length === 1 ? "" : "s"}.`,
                },
                ...(note
                    ? [{ blockType: "content", richText: richText(note) }]
                    : own.flatMap((one) => exampleBlocks(block, one, context))),
            ],
        });
    }

    await update("pages", pageIds.get(backgroundsSlug)!, {
        layout: [
            ...backgroundsHeader,
            ...(
                toneField.options as { label: string; value: string }[]
            ).flatMap((tone) => [
                {
                    blockType: "cards",
                    tone: tone.value,
                    items: [
                        {
                            title: `Background: ${tone.label}`,
                            content: richText("A card with just a border."),
                            link: page("Its link", "home"),
                        },
                    ],
                },
                {
                    blockType: "quickLinks",
                    tone: tone.value,
                    items: [
                        { ...page("Tiles", "home"), icon: "snowflake" },
                        { ...page("On it", "home"), icon: "mountain" },
                        { ...page("In turn", "home"), icon: "lift" },
                    ],
                },
            ]),
        ],
    });

    // The blocks by the admin's groups, the site's own last: the header's
    // menus, and the index's tiles.
    const groups = new Map<string, Block[]>();
    for (const block of blocks) {
        const group =
            typeof block.admin?.group === "string"
                ? block.admin.group
                : "Site blocks";
        groups.set(group, [...(groups.get(group) ?? []), block]);
    }
    const blockLink = (block: Block) =>
        page(blockLabel(block), blockPages.get(block.slug)!.slug);
    const more = [
        page("Backgrounds", backgroundsSlug),
        page("Summer home", "summer-home"),
    ];
    const menus = [
        ...[...groups].map(([group, members]) => ({
            label: group,
            type: "menu",
            children: members.map(blockLink),
        })),
        { label: "More", type: "menu", children: more },
    ];

    await update("pages", pageIds.get("home")!, {
        layout: [
            ...home,
            {
                blockType: "content",
                richText: richText(
                    `The live data is ${live.source.name}'s. With the showcase's own source, MTNCMS_SHOWCASE_STATE sets how the day is going: open (the default), summer, closed or empty.`
                ),
            },
            {
                blockType: "quickLinks",
                heading: "Backgrounds and seasons",
                items: [
                    { ...more[0], icon: "info" },
                    { ...more[1], icon: "bike" },
                ],
            },
            ...[...groups].flatMap(([group, members]) =>
                chunks(members, 9).map((items, n) => ({
                    blockType: "quickLinks",
                    heading: n === 0 ? group : "",
                    items: items.map((block) => ({
                        ...blockLink(block),
                        icon: "info",
                    })),
                }))
            ),
        ],
    });

    await seedSettings({
        settingsContext,
        context,
        page,
        resortInfo,
        favicon,
        homeScreenIcon,
        siteLogo,
        menus,
        summerHome,
    });

    await revalidateWholeSite({ payload, resort });
    if (missingExamples.length) {
        payload.logger.warn(
            `MtnCMS: the showcase has no examples of ${missingExamples.join(", ")}`
        );
    }
    payload.logger.info(
        `MtnCMS: created the showcase: a page for each of ${blocks.length} blocks, one of backgrounds, and an index for the home page`
    );
    return {
        pages: [
            "home",
            ...[...blockPages.values()].map((done) => done.slug),
            backgroundsSlug,
        ],
        missingExamples,
    };
}

/**
 * An example's blocks: the block with its label as its heading, or after
 * a heading of its own when it has none.
 */
function exampleBlocks(
    block: Block,
    one: BlockExample,
    context: ShowcaseContext
): Data[] {
    // Named for the example in the admin's layout too.
    const data = {
        blockType: block.slug,
        blockName: one.label,
        ...one.block(context),
    };
    if (hasField(block.fields, "heading")) {
        return [{ heading: one.label, ...data }];
    }
    return [
        {
            blockType: "content",
            blockName: LABEL,
            richText: richText({ h3: one.label }),
        },
        data,
    ];
}

/** The name of the blocks that label the examples without a heading. */
export const LABEL = "Showcase label";

/** Whether a block has a field of this name, outside arrays and groups. */
function hasField(fields: Field[], name: string): boolean {
    return fields.some((field) =>
        "name" in field
            ? field.name === name
            : "fields" in field
              ? hasField(field.fields as Field[], name)
              : false
    );
}

function blockLabel(block: Block): string {
    const label = block.labels?.singular;
    return typeof label === "string" ? label : block.slug;
}

function chunks<T>(items: T[], size: number): T[][] {
    return Array.from({ length: Math.ceil(items.length / size) }, (_, n) =>
        items.slice(n * size, n * size + size)
    );
}

/** In days from now, ISO 8601. */
function inDays(days: number, hour = 10): string {
    const date = new Date(Date.now() + days * 86_400_000);
    date.setUTCHours(hour + 7, 0, 0, 0);
    return date.toISOString();
}

/**
 * News, events, products, programs and jobs beside the starter site's, and
 * amenities filled in: each with what's particular about it in its title.
 */
async function seedContent({
    create,
    update,
    context: c,
    amenityDocs,
}: {
    create: (collection: string, data: Data, draft?: boolean) => Promise<Id>;
    update: (collection: string, id: Id, data: Data) => Promise<unknown>;
    context: ShowcaseContext;
    amenityDocs: Map<string, Id>;
}) {
    const article = (data: Data, draft = false) =>
        create("news", { content: richText(LOREM, LOREM), ...data }, draft);
    await article({
        title: "With a photo and an author",
        slug: "with-a-photo",
        author: "The Showcase Team",
        excerpt: "Its photo shows in feeds.",
        image: c.photos[1],
        publishedAt: inDays(-1),
        content: richText(
            "An article's text, with every kind of formatting:",
            { h2: "A heading" },
            [{ bold: "Bold" }, " and ", { italic: "italic" }, "."],
            { ul: ["A list", "Of things"] },
            { quote: "A quotation." }
        ),
    });
    await article({
        title: "An article with a title long enough to wrap onto three lines in a feed's card",
        slug: "a-long-title",
        excerpt: LOREM,
        publishedAt: inDays(-3),
    });
    await article({
        title: "Without an excerpt or photo",
        slug: "without-an-excerpt",
        publishedAt: inDays(-30),
    });
    await article(
        {
            title: "A draft, not on the site",
            slug: "a-draft",
            publishedAt: inDays(-2),
        },
        true
    );

    const amenityDoc = (category: keyof typeof SHOWCASE_IDS.amenities) =>
        amenityDocs.get(category);
    const event = (data: Data) =>
        create("events", { summary: "What's on, in a line.", ...data });
    await event({
        title: "Live music on the deck",
        slug: "live-music",
        category: "music",
        startsAt: inDays(2, 16),
        endsAt: inDays(2, 19),
        image: c.photos[2],
        amenity: amenityDoc("bar"),
        link: c.url("Tickets", "https://example.com/tickets"),
        content: richText(LOREM),
    });
    await event({
        title: "Family day, all day",
        slug: "family-day",
        category: "family",
        allDay: true,
        startsAt: inDays(5, 0),
        location: "The base area",
    });
    await event({
        title: "Food and wine festival, three days",
        slug: "food-festival",
        category: "food",
        startsAt: inDays(9, 11),
        endsAt: inDays(11, 18),
        image: c.photos[3],
        amenity: amenityDoc("restaurant"),
    });
    await event({
        title: "Women's ski clinic",
        slug: "ski-clinic",
        category: "clinic",
        startsAt: inDays(14, 9),
        link: c.page("Book", "lessons-rentals"),
    });
    await event({
        title: "Community clean-up, no summary",
        slug: "clean-up",
        category: "community",
        startsAt: inDays(21, 9),
        summary: "",
    });
    await event({
        title: "An event without a category",
        slug: "uncategorized",
        startsAt: inDays(30, 12),
    });
    await event({
        title: "Last season's race, over",
        slug: "past-race",
        category: "competition",
        startsAt: inDays(-40, 9),
        endsAt: inDays(-40, 15),
    });
    // Repeating: their first dates go in `startsAt` when they're saved.
    await event({
        title: "Weekly race league, Tuesdays and Thursdays",
        slug: "race-league",
        category: "competition",
        repeats: true,
        repeat: {
            frequency: "weekly",
            weekdays: ["tuesday", "thursday"],
            startTime: "18:00",
            endTime: "20:00",
            from: inDays(-7, 12),
            until: inDays(90, 12),
            skip: [{ date: inDays(14, 12) }],
        },
    });
    await event({
        title: "Moonlight snowshoe, the first Saturday of every month, ends after midnight",
        slug: "moonlight-snowshoe",
        category: "community",
        repeats: true,
        repeat: {
            frequency: "monthly",
            week: "first",
            weekdays: ["saturday"],
            startTime: "21:30",
            endTime: "00:30",
            from: inDays(-60, 12),
        },
    });
    await event({
        title: "Family fun day, the last Sunday of every month, all day",
        slug: "family-fun-day",
        category: "family",
        allDay: true,
        repeats: true,
        repeat: {
            frequency: "monthly",
            week: "last",
            weekdays: ["sunday"],
            from: inDays(3, 12),
        },
    });

    await event({
        title: "Buddy lift ticket Mondays, a promotion",
        slug: "buddy-mondays",
        category: "promotion",
        summary: "Two lift tickets for the price of one, every Monday.",
        allDay: true,
        repeats: true,
        repeat: {
            frequency: "weekly",
            weekdays: ["monday"],
            from: inDays(-14, 12),
            until: inDays(120, 12),
        },
    });

    await create("products", {
        title: "Midweek pass",
        category: "season_pass",
        badge: "Ends Oct 15",
        summary: "Monday to Friday, all season.",
        prices: [
            { label: "Adult (19–64)", amount: 399 },
            { label: "Senior (65+)", amount: 299 },
            { label: "Youth (13–18)", amount: 249 },
            { label: "Child (6–12)", amount: 149 },
            { label: "Child (5 and under)", amount: 0 },
        ],
        features: [
            { text: "Every weekday of the season" },
            { text: "Two friend tickets" },
            {
                text: "A feature long enough to wrap onto a second line in its card",
            },
        ],
        link: c.url("Learn more", "https://example.com/passes"),
    });
    await create("products", {
        title: "Cross-country rental, kids free",
        category: "rental",
        summary: "Classic or skate skis, boots and poles.",
        prices: [
            { label: "Adult", amount: 35 },
            { label: "Child (6–12)", amount: 20 },
            { label: "Child (5 and under)", amount: 0 },
        ],
        priceUnit: "day",
        features: [{ text: "Skis and poles" }, { text: "Boots" }],
        link: c.url("Reserve", "https://example.com/rentals"),
    });
    await create("products", {
        title: "Ski and stay",
        category: "package",
        summary: "A night at the lodge and a lift ticket, for two.",
        image: c.photos[4],
        prices: [{ amount: 279 }],
        priceUnit: "night",
        pricesVary: true,
        link: c.url("Book", "https://example.com/stay"),
    });
    await create("products", {
        title: "Gift card",
        category: "gift_card",
        summary: "Any amount, for anything at the resort.",
        priceNote: "Any amount",
    });
    await create(
        "products",
        {
            title: "A draft product",
            category: "other",
            prices: [{ amount: 1 }],
        },
        true
    );

    await create("programs", {
        title: "Backcountry tour",
        slug: "backcountry-tour",
        category: "guided",
        season: "winter",
        levels: ["advanced", "expert"],
        sports: ["ski", "snowboard"],
        ageMin: 18,
        duration: "Full day",
        schedule: "Thursdays to Sundays, 8am",
        summary: "Earn your turns with a guide.",
        image: c.photos[4],
        prices: [{ amount: 249 }],
        priceUnit: "person",
        pricesVary: true,
        priceNote: "Gear included",
        amenity: amenityDoc("ski_school"),
        bookLink: c.url("", "https://example.com/book"),
        content: richText(LOREM),
        layout: [
            {
                blockType: "faq",
                heading: "Before you go",
                items: [
                    {
                        question: "What do I bring?",
                        answer: richText({
                            ul: ["Skins", "A beacon", "Lunch"],
                        }),
                    },
                ],
            },
            {
                blockType: "gallery",
                photos: c.photos.slice(0, 3).map((image) => ({ image })),
            },
        ],
    });
    await create("programs", {
        title: "Adaptive lesson: every level, no price",
        slug: "adaptive-lesson",
        category: "lesson",
        location: "Meet at the ski school",
        summary:
            "Sit-skis, outriggers and instructors trained to teach with them.",
    });
    await create("programs", {
        title: "Mountain bike camp",
        slug: "mountain-bike-camp",
        category: "camp",
        season: "summer",
        sports: ["bike"],
        levels: ["beginner", "intermediate"],
        ageMin: 10,
        ageMax: 16,
        duration: "5 days",
        schedule: "Weeks of July 6 and August 3, 9am–3pm",
        summary: "Trail skills, jumps and berms with our coaches.",
        image: c.photos[2],
        prices: [{ amount: 449 }],
        bookLink: c.url("", "https://example.com/book"),
    });
    await create("programs", {
        title: "Cross-country lesson",
        slug: "nordic-lesson",
        category: "lesson",
        season: "winter",
        sports: ["nordic"],
        levels: ["first_time", "beginner"],
        duration: "90 minutes",
        summary: "Classic or skate technique on the groomed loops.",
        prices: [{ amount: 65 }],
        priceUnit: "person",
    });
    await create("programs", {
        title: "Toddler program, ages only",
        slug: "toddler-program",
        category: "childcare",
        ageMin: 3,
        ageMax: 4,
    });

    const job = (data: Data) =>
        create("jobs", {
            content: richText(LOREM, { ul: ["A duty", "Another"] }),
            applyUrl: "https://example.com/apply",
            ...data,
        });
    await job({
        title: "Lift operator",
        slug: "lift-operator",
        department: "Mountain operations",
        employmentType: "seasonal",
        pay: "$18–$22 per hour",
        summary: "Load chairs and keep the line moving.",
        closesAt: inDays(30),
    });
    await job({
        title: "Ski instructor, closing in two days",
        slug: "ski-instructor",
        department: "Ski school",
        employmentType: "part_time",
        location: "Base area",
        closesAt: inDays(2),
    });
    await job({
        title: "Line cook, no department",
        slug: "line-cook",
        employmentType: "full_time",
    });
    await job({
        title: "Mountain ambassador",
        slug: "mountain-ambassador",
        department: "Guest services",
        employmentType: "volunteer",
        applyUrl: "mailto:jobs@example.com",
    });
    await job({
        title: "Marketing intern",
        slug: "marketing-intern",
        department: "Marketing",
        employmentType: "intern",
    });
    await job({
        title: "Ski patroller, closed: not listed",
        slug: "ski-patroller",
        department: "Mountain operations",
        employmentType: "full_time",
        closesAt: inDays(-1),
    });

    const hotel = amenityDocs.get("hotel");
    if (hotel !== undefined) {
        await update("amenities", hotel, {
            summary: "Ski-in, ski-out rooms with a booking form on the page.",
            content: richText(LOREM, LOREM),
            link: c.url("Call the front desk", "tel:+14065550123"),
            layout: [
                {
                    blockType: "quote",
                    quotes: [
                        {
                            quote: "Woke up, clicked in, skied.",
                            name: "A guest",
                        },
                    ],
                },
            ],
        });
    }
    const restaurant = amenityDocs.get("restaurant");
    if (restaurant !== undefined) {
        await update("amenities", restaurant, {
            image: c.photos[3],
            content: richText(
                { h2: "The menu" },
                { ul: ["Chili", "Burgers", "Hot chocolate"] }
            ),
            link: c.download("The menu (PDF)"),
            showHours: true,
            layout: [
                {
                    blockType: "faq",
                    heading: "Good to know",
                    items: [
                        {
                            question: "Do you take reservations?",
                            answer: richText(
                                "No: seats are first come, first served."
                            ),
                        },
                    ],
                },
            ],
        });
    }
    const daycare = amenityDocs.get("daycare");
    if (daycare !== undefined) {
        await update("amenities", daycare, { showHours: false });
    }
    // Text without a link: the button goes to its booking page from the
    // source, with this text.
    const skiSchool = amenityDocs.get("ski_school");
    if (skiSchool !== undefined) {
        await update("amenities", skiSchool, {
            link: { label: "Book a lesson", type: "custom" },
        });
    }
}

/** Site settings, the header and the footer, with every field filled. */
async function seedSettings({
    settingsContext,
    context: c,
    page,
    favicon,
    homeScreenIcon,
    siteLogo,
    menus,
    summerHome,
    resortInfo,
}: {
    settingsContext: { payload: Payload; resort: Resort };
    context: ShowcaseContext;
    page: (label: string, slug: string) => Data;
    favicon: Id;
    homeScreenIcon: Id;
    siteLogo: Id;
    menus: Data[];
    summerHome: Id;
    resortInfo: ResortInfo;
}) {
    const site = await findSettings<Data>(settingsContext, SITE_SETTINGS, {
        depth: 0,
    });
    await saveSettings(
        settingsContext,
        SITE_SETTINGS,
        loose({
            siteName: site.siteName ?? resortInfo.name,
            timezone: resortInfo.timezone,
            currency: guessCurrency(resortInfo),
            languages: ["fr"],
            unitSwitcher: true,
            contact: {
                address: "1 Mountain Road\nSuite 200",
                locality: "Big Peak",
                region: "MT",
                postalCode: "59716",
                country: "US",
                phone: "+1 406 555 0100",
                email: "info@example.com",
                emergencyPhone: "+1 406 555 0199",
            },
            social: SOCIAL_PLATFORMS.map((platform) => ({
                platform: platform.value,
                url: `https://example.com/${platform.value}`,
            })),
            apps: {
                appStore: "https://apps.apple.com/us/app/showcase/id1234567890",
                googlePlay:
                    "https://play.google.com/store/apps/details?id=com.example.showcase",
            },
            seasons: {
                mode: "auto",
                winterHomePage: c.pageId("home"),
                summerHomePage: summerHome,
                switcher: true,
            },
            logo: siteLogo,
            favicon,
            appleTouchIcon: homeScreenIcon,
            shareImage: c.photos[0],
            theme: {
                ...DEFAULT_COLORS,
                colorStyle: "palette",
                darkMode: "device",
                navColor: "#163b6b",
                customCss:
                    "/* The showcase's custom CSS: added after the theme. */\n[data-block='hero'] { --mtn-showcase: 1; }",
            },
            // Analytics are left empty: the showcase sends nothing to Google.
            googleSiteVerification: "showcase-site-verification",
            bingSiteVerification: "0123456789ABCDEF0123456789ABCDEF",
        })
    );

    await saveSettings(
        settingsContext,
        HEADER,
        loose({
            navItems: [
                ...menus,
                {
                    ...page("Summer only", "summer-home"),
                    showIn: "summer",
                },
            ],
            cta: page("Tickets", blockPage("pricingTable")),
            alert: {
                message: "Chains are required on the access road today.",
                style: "alert",
                link: c.url("Road report", "https://example.com/roads"),
            },
            statusBar: {
                enabled: true,
                link: page("Mountain report", blockPage("mtnSnowReport")),
                hoursLink: withoutLabel(page("", blockPage("mtnHours"))),
            },
        })
    );

    await saveSettings(
        settingsContext,
        FOOTER,
        loose({
            // On the footer's dark background: the white logo.
            logos: [
                {
                    blockType: "logos",
                    heading: "Our partners",
                    size: "small",
                    logos: [
                        {
                            name: "MtnCMS",
                            logo: siteLogo,
                            url: "https://example.com",
                        },
                    ],
                },
            ],
            navItems: menus,
            showCopyright: true,
            copyright: "Showcase Mountain Resort Ltd.",
            legalLinks: [
                c.url("Privacy", "https://example.com/privacy"),
                page("Accessibility", blockPage("faq")),
                c.download("Terms (PDF)"),
            ],
            poweredBy: true,
        })
    );
}

/** A link without its label, for a link field that has none. */
function withoutLabel({ label: _, ...link }: Data): Data {
    return link;
}

/** Data for a site's own collections, which core's types can't know. */
function loose(data: Data): never {
    return data as never;
}
