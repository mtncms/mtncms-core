import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { CollectionSlug, PayloadRequest } from "payload";
import { beforeAll, describe, expect, it } from "vitest";

import {
    APP_FEED_DATES,
    bodyMarkdown,
    contentEditor,
    feedImage,
    pickLanguage,
    type AppFeed,
} from "./appFeed.ts";
import { appFeedEndpoint } from "./endpoints/appFeed.ts";
import { resortOptions } from "./options.ts";
import { saveSettings, SITE_SETTINGS } from "./settings.ts";
import { richText } from "./showcase/richText.ts";
import { startSite } from "./test/seeding.ts";

// One site for the file: a second one's database would take its place.
const site = startSite("app-feed", null);

const context = {
    siteUrl: "https://www.summit.example",
    href: (path: string) => path,
};

const doc = (children: unknown[]) =>
    ({
        root: {
            type: "root",
            format: "",
            indent: 0,
            version: 1,
            direction: "ltr",
            children,
        },
    }) as unknown as SerializedEditorState;

const text = (value: string) => ({
    type: "text",
    text: value,
    format: 0,
    detail: 0,
    mode: "normal",
    style: "",
    version: 1,
});

const paragraph = (...children: unknown[]) => ({
    type: "paragraph",
    format: "",
    indent: 0,
    version: 1,
    direction: "ltr",
    textFormat: 0,
    children,
});

const listItem = (value: number, ...children: unknown[]) => ({
    type: "listitem",
    value,
    format: "",
    indent: 0,
    version: 1,
    direction: "ltr",
    children,
});

const link = (fields: Record<string, unknown>, label: string) => ({
    type: "link",
    format: "",
    indent: 0,
    version: 3,
    direction: "ltr",
    fields: { newTab: false, ...fields },
    children: [text(label)],
});

describe("an app feed's body", () => {
    const md = (data: SerializedEditorState | null) =>
        bodyMarkdown(context, data, contentEditor(site.payload, "news"));

    it("keeps headings, lists, quotes and formatting as Markdown", () => {
        const markdown = md(
            richText(
                { h2: "Opening day" },
                [{ bold: "Lifts" }, " spin at ", { italic: "nine" }],
                { ul: ["Summit", "Village"] },
                { quote: "Best snow in years." }
            ) as unknown as SerializedEditorState
        );
        expect(markdown).toBe(
            [
                "## Opening day",
                "**Lifts** spin at *nine*",
                "- Summit\n- Village",
                "> Best snow in years.",
            ].join("\n\n")
        );
    });

    it("has strikethrough, code, numbered lists, line breaks and rules", () => {
        const markdown = md(
            doc([
                paragraph(
                    { ...text("closed"), format: 4 },
                    text(" "),
                    { ...text("PEAK"), format: 16 },
                    { type: "linebreak", version: 1 },
                    text("then")
                ),
                {
                    type: "list",
                    listType: "number",
                    start: 3,
                    tag: "ol",
                    format: "",
                    indent: 0,
                    version: 1,
                    direction: "ltr",
                    children: [
                        listItem(3, text("Third")),
                        // An indented list is an item of its own in Lexical.
                        listItem(4, {
                            type: "list",
                            listType: "bullet",
                            start: 1,
                            tag: "ul",
                            format: "",
                            indent: 0,
                            version: 1,
                            direction: "ltr",
                            children: [listItem(1, text("Below"))],
                        }),
                        listItem(4, text("Fourth")),
                    ],
                },
                { type: "horizontalrule", version: 1 },
            ])
        );
        expect(markdown).toBe(
            "~~closed~~ `PEAK`\\\nthen\n\n3. Third\n    - Below\n4. Fourth\n\n---"
        );
    });

    it("reduces what Markdown hasn't to its text", () => {
        // Underline (8), subscript (32) and superscript (64).
        const markdown = md(
            doc([
                paragraph(
                    { ...text("Big"), format: 8 },
                    text(" H"),
                    { ...text("2"), format: 32 },
                    text("O m"),
                    { ...text("2"), format: 64 }
                ),
            ])
        );
        expect(markdown).toBe("Big H2O m2");
    });

    it("escapes text that looks like Markdown or HTML", () => {
        const markdown = md(
            doc([
                paragraph(text("*Hot* deals [here](x) <b>now</b> # 1 _ \\")),
                paragraph(text("1. Not a list")),
            ])
        );
        // Lexical escapes brackets and "<" as character references.
        expect(markdown).toBe(
            "\\*Hot\\* deals &#91;here&#93;(x) &#60;b>now&#60;/b> # 1 \\_ \\\\\n\n1\\. Not a list"
        );
    });

    it("makes links absolute, and goes to an internal link's page", () => {
        const markdown = md(
            doc([
                paragraph(
                    link(
                        {
                            linkType: "internal",
                            doc: {
                                relationTo: "news",
                                value: { id: 1, slug: "new-lift" },
                            },
                        },
                        "the new lift"
                    ),
                    text(" and "),
                    link({ linkType: "custom", url: "/trail-map" }, "the map")
                ),
            ])
        );
        expect(markdown).toBe(
            "[the new lift](https://www.summit.example/news/new-lift) and [the map](https://www.summit.example/trail-map)"
        );
    });

    it("leaves links visitors can't follow as text", () => {
        const markdown = md(
            doc([
                paragraph(
                    // Unpublished since: only its ID.
                    link(
                        {
                            linkType: "internal",
                            doc: { relationTo: "news", value: 7 },
                        },
                        "a draft"
                    ),
                    text(" "),
                    link(
                        { linkType: "custom", url: "javascript:alert(1)" },
                        "a script"
                    )
                ),
            ])
        );
        expect(markdown).toBe("a draft a script");
    });

    it("has the site's images, at a size for a phone", () => {
        const markdown = md(
            doc([
                {
                    type: "upload",
                    version: 3,
                    format: "",
                    relationTo: "media",
                    fields: null,
                    value: {
                        id: 1,
                        url: "/api/media/file/lift.webp",
                        alt: "The [new] lift",
                        mimeType: "image/webp",
                        width: 2400,
                        height: 1600,
                        variants: {
                            small: {
                                url: "/api/media/file/lift-480.webp",
                                width: 480,
                                height: 320,
                            },
                            medium: {
                                url: "/api/media/file/lift-960.webp",
                                width: 960,
                                height: 640,
                            },
                        },
                    },
                },
            ])
        );
        expect(markdown).toBe(
            "![The \\[new\\] lift](https://www.summit.example/api/media/file/lift-960.webp)"
        );
    });

    it("keeps line breaks in quotes, and checklists as GitHub's", () => {
        const markdown = md(
            doc([
                {
                    type: "quote",
                    format: "",
                    indent: 0,
                    version: 1,
                    direction: "ltr",
                    children: [
                        text("Best snow"),
                        { type: "linebreak", version: 1 },
                        text("- in years"),
                    ],
                },
                {
                    type: "list",
                    listType: "check",
                    start: 1,
                    tag: "ul",
                    format: "",
                    indent: 0,
                    version: 1,
                    direction: "ltr",
                    children: [
                        { ...listItem(1, text("Wax skis")), checked: true },
                        { ...listItem(2, text("Buy a pass")), checked: false },
                    ],
                },
            ])
        );
        expect(markdown).toBe(
            "> Best snow\\\n> \\- in years\n\n- [x] Wax skis\n- [ ] Buy a pass"
        );
    });

    it("makes a row of buttons a line of links, and a card a link", () => {
        const markdown = md(
            doc([
                {
                    type: "block",
                    version: 2,
                    format: "",
                    fields: {
                        id: "b1",
                        blockName: "",
                        blockType: "buttons",
                        links: [
                            {
                                label: "Tickets [new]",
                                type: "custom",
                                url: "/tickets",
                            },
                            {
                                label: "Map",
                                type: "custom",
                                url: "https://maps.example/a b",
                            },
                        ],
                    },
                },
                {
                    type: "relationship",
                    version: 2,
                    format: "",
                    relationTo: "news",
                    value: { id: 1, slug: "new-lift", title: "The new lift" },
                },
            ])
        );
        expect(markdown).toBe(
            "[Tickets \\[new\\]](https://www.summit.example/tickets) · [Map](https://maps.example/a%20b)\n\n[The new lift](https://www.summit.example/news/new-lift)"
        );
    });

    it("is empty without text", () => {
        expect(md(null)).toBe("");
        expect(md(doc([paragraph()]))).toBe("");
    });
});

describe("an app feed's image", () => {
    it("has absolute addresses, and its smaller copies narrowest first", () => {
        expect(
            feedImage(context, {
                url: "/api/media/file/lift.webp",
                alt: "The lift",
                width: 1200,
                height: 800,
                variants: {
                    medium: {
                        url: "/api/media/file/lift-960.webp",
                        width: 960,
                        height: 640,
                    },
                    small: {
                        url: "/api/media/file/lift-480.webp",
                        width: 480,
                        height: 320,
                    },
                    // Not made: the image is narrower.
                    large: { url: null, width: null, height: null },
                },
            })
        ).toEqual({
            url: "https://www.summit.example/api/media/file/lift.webp",
            alt: "The lift",
            width: 1200,
            height: 800,
            variants: [
                {
                    url: "https://www.summit.example/api/media/file/lift-480.webp",
                    width: 480,
                    height: 320,
                },
                {
                    url: "https://www.summit.example/api/media/file/lift-960.webp",
                    width: 960,
                    height: 640,
                },
            ],
        });
    });

    it("is null without a file", () => {
        expect(feedImage(context, 12)).toBeNull();
        expect(feedImage(context, null)).toBeNull();
    });
});

describe("an app feed's language", () => {
    const languages = ["en", "fr"];

    it("is the one asked for, when the site publishes in it", () => {
        expect(pickLanguage(languages, "fr", "en")).toBe("fr");
        expect(pickLanguage(languages, "de", "fr")).toBe("fr");
    });

    it("follows Accept-Language's priorities, matching a region", () => {
        expect(pickLanguage(languages, null, "fr-CA,en;q=0.8")).toBe("fr");
        expect(pickLanguage(languages, null, "en;q=0.5, fr;q=0.9")).toBe("fr");
        expect(pickLanguage(languages, null, "de, fr;q=0.1")).toBe("fr");
    });

    it("is the site's own otherwise", () => {
        expect(pickLanguage(languages, null, "de")).toBe("en");
        expect(pickLanguage(languages, null, null)).toBe("en");
        expect(pickLanguage(languages, null, "fr;q=0")).toBe("en");
    });
});

/** A moment `days` from now, at 7 PM in Denver. */
function inDays(days: number): string {
    const date = new Date(Date.now() + days * 86_400_000);
    date.setUTCHours(26, 0, 0, 0);
    return date.toISOString();
}

describe("the app feed endpoint", () => {
    const resort = { slug: "demo" };

    async function create(
        collection: string,
        data: Record<string, unknown>,
        status: "published" | "draft" = "published"
    ) {
        return site.payload.create({
            collection: collection as CollectionSlug,
            data: { _status: status, ...data } as never,
            ...resortOptions(resort),
            overrideAccess: true,
            ...(status === "draft" && { draft: true }),
        });
    }

    beforeAll(async () => {
        await saveSettings({ payload: site.payload, resort }, SITE_SETTINGS, {
            timezone: "America/Denver",
        });
        await create("news", {
            title: "Older news",
            slug: "older",
            publishedAt: inDays(-10),
            content: richText("Last week."),
        });
        await create("news", {
            title: "Opening day",
            slug: "opening-day",
            publishedAt: inDays(-1),
            author: "Patrol",
            excerpt: "Lifts spin Saturday.",
            content: richText({ h2: "Lifts" }, "Spinning at nine."),
        });
        await create(
            "news",
            {
                title: "Not yet",
                slug: "not-yet",
                publishedAt: inDays(-2),
                content: richText("A draft."),
            },
            "draft"
        );
        await create("events", {
            title: "Rail jam",
            slug: "rail-jam",
            startsAt: inDays(7),
            category: "competition",
            location: "Terrain park",
            summary: "Bring your board.",
            link: {
                label: "Sign up",
                type: "custom",
                url: "https://forms.example/rail-jam",
            },
        });
        await create("events", {
            title: "Last month's party",
            slug: "last-month",
            startsAt: inDays(-30),
        });
        await create("events", {
            title: "Taco Tuesdays",
            slug: "taco-tuesdays",
            repeats: true,
            repeat: {
                frequency: "weekly",
                weekdays: ["tuesday"],
                startTime: "17:00",
                endTime: "20:00",
                from: inDays(-60),
            },
        });
    });

    async function get(headers: Record<string, string> = {}) {
        const response = await appFeedEndpoint.handler({
            payload: site.payload,
            headers: new Headers(headers),
            searchParams: new URLSearchParams(),
        } as unknown as PayloadRequest);
        return response;
    }

    it("lists what's published, newest news first", async () => {
        const response = await get();
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe(
            "public, max-age=60"
        );
        const feed = (await response.json()) as AppFeed;
        expect(feed.version).toBe(1);
        expect(feed.timezone).toBe("America/Denver");
        // Besides the starter site's own.
        const titles = feed.news.map((news) => news.title);
        expect(titles).not.toContain("Not yet");
        expect(
            titles.filter((title) =>
                ["Opening day", "Older news"].includes(title)
            )
        ).toEqual(["Opening day", "Older news"]);
        expect(titles.indexOf("Opening day")).toBeLessThan(
            titles.indexOf("Older news")
        );
        const opening = feed.news.find((n) => n.title === "Opening day")!;
        expect(opening.author).toBe("Patrol");
        expect(opening.excerpt).toBe("Lifts spin Saturday.");
        expect(opening.url).toBe(`${feed.site_url}/news/opening-day`);
        expect(opening.body_markdown).toBe("## Lifts\n\nSpinning at nine.");
    });

    it("lists upcoming events at their next date, with a repeating one's dates", async () => {
        const feed = (await (await get()).json()) as AppFeed;
        const titles = feed.events.map((event) => event.title);
        expect(titles).not.toContain("Last month's party");
        expect(titles).toEqual(
            expect.arrayContaining(["Rail jam", "Taco Tuesdays"])
        );
        // Soonest first: Tuesdays come within the week.
        expect(titles.indexOf("Taco Tuesdays")).toBeLessThan(
            titles.indexOf("Rail jam")
        );
        const starts = feed.events.map((event) => Date.parse(event.starts_at));
        expect(starts).toEqual([...starts].sort((a, b) => a - b));

        const tacos = feed.events.find((e) => e.title === "Taco Tuesdays")!;
        expect(tacos.repeats).toBe(true);
        expect(tacos.dates).toHaveLength(APP_FEED_DATES);
        expect(tacos.starts_at).toBe(tacos.dates[0].starts_at);
        expect(Date.parse(tacos.starts_at)).toBeGreaterThan(
            Date.now() - 86_400_000
        );
        // 5 PM in Denver, standard time or daylight saving.
        expect(new Date(tacos.starts_at).getUTCHours()).toBeOneOf([23, 0]);

        const jam = feed.events.find((e) => e.title === "Rail jam")!;
        expect(jam).toMatchObject({
            repeats: false,
            category: "competition",
            location: "Terrain park",
            summary: "Bring your board.",
            link: { label: "Sign up", url: "https://forms.example/rail-jam" },
            url: `${feed.site_url}/events/rail-jam`,
        });
        expect(jam.dates).toEqual([
            { starts_at: jam.starts_at, ends_at: null },
        ]);
    });
});
