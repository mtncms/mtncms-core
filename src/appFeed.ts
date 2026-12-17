import {
    convertLexicalToMarkdown,
    editorConfigFactory,
    type SanitizedServerEditorConfig,
} from "@payloadcms/richtext-lexical";
import type {
    ElementNode,
    LexicalNode,
    SerializedEditorState,
} from "@payloadcms/richtext-lexical/lexical";
import type {
    ElementTransformer,
    TextMatchTransformer,
    Transformer,
} from "@payloadcms/richtext-lexical/lexical/markdown";
import type { CollectionSlug, Payload, RichTextField, Where } from "payload";

import { BUTTONS_BLOCK } from "./fields/richText.ts";
import { contentPath } from "./revalidate.ts";
import type { EventDoc, NewsArticleDoc } from "./render/contentBlocks.tsx";
import { findPublished } from "./render/populate.ts";
import {
    mediaDoc,
    type MediaDoc,
    type RenderContext,
} from "./render/context.ts";
import {
    documentHref,
    isLinkUrl,
    linkHref,
    type LabeledLink,
} from "./render/links.ts";
import {
    EVENT_DATES,
    eventOccurrences,
    repeating,
    repeats,
    upcomingEvents,
} from "./render/recurrence.ts";
import { absoluteUrl } from "./render/seo.ts";

/**
 * The site's news and events for a resort's mobile app, as JSON, at
 * `/api/mtncms/app/v1/content` (`appFeedEndpoint`): what the site
 * publishes, in a shape an app shows natively. MtnManager reads it for the
 * resort's app; it's no secret, as every page shows the same.
 *
 * - Addresses are absolute: the page on the site, each image and its
 *   variants, links in the text.
 * - Times are UTC (ISO 8601), with the resort's `timezone` to show them in.
 *   A repeating event comes once, at its next date, with its upcoming
 *   `dates`; an event that's over isn't listed.
 * - `body_markdown` is the text as Markdown (`bodyMarkdown`), which an app
 *   renders natively.
 *
 * The path has a version: a change that would break a reader gets a new
 * one, and the old stays while apps still read it.
 */
export const APP_FEED_PATH = "/mtncms/app/v1/content";

/** The most news articles, newest first. */
export const APP_FEED_NEWS = 20;
/** The most events, soonest first. */
export const APP_FEED_EVENTS = 50;
/** The most upcoming dates of a repeating event. */
export const APP_FEED_DATES = 10;
/** How far ahead a repeating event's dates are listed. */
const DATES_AHEAD_DAYS = 90;

export interface AppFeedImage {
    url: string;
    alt: string | null;
    width: number | null;
    height: number | null;
    /** Smaller copies, narrowest first, for a screen that needs less. */
    variants: { url: string; width: number; height: number | null }[];
}

export interface AppFeedNews {
    id: string;
    title: string;
    /** The article's page on the site. */
    url: string;
    published_at: string;
    updated_at: string | null;
    author: string | null;
    excerpt: string | null;
    image: AppFeedImage | null;
    body_markdown: string;
}

export interface AppFeedDate {
    starts_at: string;
    ends_at: string | null;
}

export interface AppFeedEvent {
    id: string;
    title: string;
    /** The event's page on the site. */
    url: string;
    updated_at: string | null;
    /** One of `EVENT_CATEGORIES`' values. */
    category: string | null;
    all_day: boolean;
    repeats: boolean;
    /** Its next date (`dates[0]`). */
    starts_at: string;
    ends_at: string | null;
    /** Its upcoming dates, at most `APP_FEED_DATES`; one for a one-off. */
    dates: AppFeedDate[];
    location: string | null;
    summary: string | null;
    image: AppFeedImage | null;
    /** The event's button, when it has one. */
    link: { label: string; url: string } | null;
    body_markdown: string;
}

export interface AppFeed {
    version: 1;
    /** The language it's in, one the site publishes in. */
    language: string;
    site_url: string;
    /** The resort's time zone, an IANA name; null when it isn't set. */
    timezone: string | null;
    news: AppFeedNews[];
    events: AppFeedEvent[];
}

type WithBody = {
    content?: SerializedEditorState | null;
    updatedAt?: string | null;
};
type FeedNewsDoc = NewsArticleDoc & WithBody;
type FeedEventDoc = EventDoc &
    WithBody & {
        category?: string | null;
        link?: LabeledLink | null;
    };

const NEWS_FIELDS = {
    title: true,
    slug: true,
    publishedAt: true,
    author: true,
    excerpt: true,
    image: true,
    content: true,
    updatedAt: true,
} as const;

const EVENT_FIELDS = {
    title: true,
    slug: true,
    ...EVENT_DATES,
    category: true,
    location: true,
    amenity: true,
    summary: true,
    image: true,
    content: true,
    link: true,
    updatedAt: true,
} as const;

/** The resort's app feed, in the context's language. */
export async function appFeed(
    context: RenderContext,
    now = new Date()
): Promise<AppFeed> {
    const timezone = context.settings.timezone || null;
    const upcoming = upcomingEvents(now);
    const events = (more: Where) => ({ and: [upcoming, more] });
    // As the events list does: the one-off events in date order, with a
    // margin for those the query lets in that are over, and every
    // repeating one, as its first date says nothing of its next.
    const [news, once, series] = await Promise.all([
        findPublished<FeedNewsDoc>(context, "news", {
            sort: "-publishedAt",
            limit: APP_FEED_NEWS,
            select: NEWS_FIELDS,
        }),
        findPublished<FeedEventDoc>(context, "events", {
            where: events(repeating(false)),
            sort: "startsAt",
            limit: APP_FEED_EVENTS + 50,
            select: EVENT_FIELDS,
        }),
        findPublished<FeedEventDoc>(context, "events", {
            where: events(repeating(true)),
            // Newest first: past the cap, the oldest series, most likely
            // over, are the ones left out.
            sort: "-startsAt",
            limit: 200,
            select: EVENT_FIELDS,
        }),
    ]);

    const newsEditor = contentEditor(context.payload, "news");
    const eventsEditor = contentEditor(context.payload, "events");
    const to = new Date(now.getTime() + DATES_AHEAD_DAYS * 86_400_000);
    const feedEvents = [...once, ...series]
        .flatMap((event) => {
            const dates = eventOccurrences(event, timezone, {
                from: now,
                // A one-off event is listed whenever it is.
                to: repeats(event) ? to : undefined,
                limit: APP_FEED_DATES,
            });
            return dates.length ? [{ event, dates }] : [];
        })
        .sort(
            (a, b) =>
                Date.parse(a.dates[0].startsAt) -
                Date.parse(b.dates[0].startsAt)
        )
        .slice(0, APP_FEED_EVENTS)
        .map(({ event, dates }) =>
            feedEvent(context, event, dates, eventsEditor)
        );

    return {
        version: 1,
        language: context.language,
        site_url: context.siteUrl,
        timezone,
        news: news.map((article) => feedNews(context, article, newsEditor)),
        events: feedEvents,
    };
}

function feedNews(
    context: RenderContext,
    article: FeedNewsDoc,
    editor: SanitizedServerEditorConfig | null
): AppFeedNews {
    return {
        id: String(article.id),
        title: article.title,
        url: pageUrl(context, contentPath("news", article.slug)),
        published_at: article.publishedAt,
        updated_at: article.updatedAt ?? null,
        author: article.author || null,
        excerpt: article.excerpt || null,
        image: feedImage(context, article.image),
        body_markdown: bodyMarkdown(context, article.content, editor),
    };
}

function feedEvent(
    context: RenderContext,
    event: FeedEventDoc,
    dates: EventDoc[],
    editor: SanitizedServerEditorConfig | null
): AppFeedEvent {
    const amenity =
        event.amenity && typeof event.amenity === "object"
            ? event.amenity
            : undefined;
    const linkUrl = linkHref(event.link, context);
    return {
        id: String(event.id),
        title: event.title,
        url: pageUrl(context, contentPath("events", event.slug)),
        updated_at: event.updatedAt ?? null,
        category: event.category || null,
        all_day: Boolean(event.allDay),
        repeats: repeats(event),
        starts_at: dates[0].startsAt,
        ends_at: dates[0].endsAt ?? null,
        dates: dates.map((date) => ({
            starts_at: date.startsAt,
            ends_at: date.endsAt ?? null,
        })),
        // The amenity it's at, as the event's page names it.
        location: amenity?.title || event.location || null,
        summary: event.summary || null,
        image: feedImage(context, event.image),
        link:
            linkUrl && event.link?.label
                ? { label: event.link.label, url: pageUrl(context, linkUrl) }
                : null,
        body_markdown: bodyMarkdown(context, event.content, editor),
    };
}

/** An address on the site, or another, as an absolute URL. */
function pageUrl(context: RenderContext, href: string): string {
    return absoluteUrl(context, context.href(href));
}

/** An upload, with absolute addresses; null without a file. */
export function feedImage(
    context: Pick<RenderContext, "siteUrl">,
    value: MediaDoc | string | number | null | undefined
): AppFeedImage | null {
    const media = mediaDoc(value as never);
    if (!media?.url) return null;
    const variants = Object.values(media.variants ?? {})
        .filter(
            (size): size is { url: string; width: number; height?: number } =>
                Boolean(size?.url && size.width)
        )
        .filter((size) => !media.width || size.width < media.width)
        .sort((a, b) => a.width - b.width)
        .map((size) => ({
            url: absoluteUrl(context, size.url),
            width: size.width,
            height: size.height ?? null,
        }));
    return {
        url: absoluteUrl(context, media.url),
        alt: media.alt || null,
        width: media.width ?? null,
        height: media.height ?? null,
        variants,
    };
}

/**
 * The site's rich text editor for a collection's `content`, as Payload
 * sanitized it: the features (and so the nodes) a body may have, which
 * Lexical needs to read it.
 */
export function contentEditor(
    payload: Payload,
    collection: string
): SanitizedServerEditorConfig | null {
    const fields =
        payload.collections[collection as CollectionSlug]?.config
            .flattenedFields;
    const field = fields?.find(
        (f): f is RichTextField => f.name === "content" && f.type === "richText"
    );
    return field ? editorConfigFactory.fromField({ field }) : null;
}

/**
 * Rich text as Markdown, by Lexical's own export (Payload's
 * `convertLexicalToMarkdown`): CommonMark, plus GitHub's `~~strikethrough~~`
 * and its `- [ ]` checklists. Lexical escapes text that would read as
 * Markdown within a line, and `paragraph` below what would start a block.
 *
 * Payload's transformers come after ours, which change what the feed needs
 * changed: links and images are absolute, internal links go to the linked
 * document's page or are plain text when visitors can't see it, an image is
 * a size for a phone, a relationship (a card on the site) is a link to its
 * page, a row of buttons is a line of links, and headings start at `##` (the
 * title is the `#`).
 */
export function bodyMarkdown(
    context: Pick<RenderContext, "siteUrl" | "href">,
    data: SerializedEditorState | null | undefined,
    editor: SanitizedServerEditorConfig | null
): string {
    if (!data?.root || !editor) return "";
    const editorConfig: SanitizedServerEditorConfig = {
        ...editor,
        features: {
            ...editor.features,
            markdownTransformers: [
                ...feedTransformers(context),
                ...editor.features.markdownTransformers,
            ],
        },
    };
    return convertLexicalToMarkdown({ data, editorConfig }).trim();
}

function feedTransformers(
    context: Pick<RenderContext, "siteUrl" | "href">
): Transformer[] {
    const url = (href: string | undefined) =>
        href && isLinkUrl(href)
            ? absoluteUrl(context, context.href(href))
            : undefined;
    const anchor = (href: string | undefined, text: string) => {
        const absolute = url(href);
        return absolute ? `[${text}](${destination(absolute)})` : text;
    };
    /** An element transformer for one node type; export only. */
    const element = (
        type: string,
        output: (
            json: Record<string, unknown>,
            node: LexicalNode,
            children: () => string
        ) => string | null
    ): ElementTransformer => ({
        type: "element",
        dependencies: [],
        regExp: NEVER,
        replace: () => false,
        export: (node, traverseChildren) =>
            node.getType() === type
                ? output(
                      node.exportJSON() as Record<string, unknown>,
                      node,
                      () => traverseChildren(node as ElementNode)
                  )
                : null,
    });
    const link = (type: string): TextMatchTransformer => ({
        type: "text-match",
        dependencies: [],
        regExp: NEVER,
        export: (node, exportChildren) => {
            if (node.getType() !== type) return null;
            const { fields } = node.exportJSON() as unknown as {
                fields: {
                    linkType?: string;
                    url?: string | null;
                    doc?: { relationTo?: string; value?: unknown } | null;
                };
            };
            return anchor(
                fields.linkType === "internal"
                    ? documentHref(fields.doc?.relationTo, fields.doc?.value)
                    : (fields.url ?? undefined),
                exportChildren(node as ElementNode)
            );
        },
    });
    return [
        // Lexical writes the tag's level; the title is the page's `#`.
        element("heading", (json, _node, children) => {
            const level = Number(String(json.tag ?? "").slice(1));
            return `${"#".repeat(Math.max(2, level || 2))} ${children()}`;
        }),
        // Lexical escapes within a line, not what starts a block, and writes
        // a line break as a newline, which Markdown reads as a space.
        element("paragraph", (_json, _node, children) =>
            hardBreaks(children())
        ),
        element("quote", (_json, _node, children) =>
            hardBreaks(children())
                .split("\n")
                .map((line) => `> ${line}`)
                .join("\n")
        ),
        element("upload", (json) => {
            const value = json.value as MediaDoc | null;
            if (!value || typeof value !== "object") return "";
            if (!(value.mimeType ?? "image/").startsWith("image/")) return "";
            const image = feedImage(context, value);
            if (!image) return "";
            const size =
                image.variants.find((variant) => variant.width >= 960) ?? image;
            return `![${escapeMarkdown(image.alt ?? "")}](${destination(size.url)})`;
        }),
        element("relationship", (json) => {
            const value = json.value as { title?: unknown } | null;
            const title =
                value && typeof value === "object" && value.title
                    ? escapeMarkdown(String(value.title))
                    : "";
            const href = documentHref(
                json.relationTo as string | undefined,
                json.value
            );
            return title && href ? anchor(href, title) : "";
        }),
        element("block", (json) => {
            const fields = json.fields as {
                blockType?: string;
                links?: LabeledLink[] | null;
            };
            if (fields?.blockType !== BUTTONS_BLOCK) return "";
            return (fields.links ?? [])
                .map((item) =>
                    item.label
                        ? anchor(linkHref(item), escapeMarkdown(item.label))
                        : ""
                )
                .filter(Boolean)
                .join(" · ");
        }),
        link("link"),
        link("autolink"),
    ];
}

/** Matches nothing: the feed's transformers only export. */
const NEVER = /(?!)/;

/** Markdown's ASCII punctuation, as text. */
function escapeMarkdown(value: string): string {
    return value.replace(/[\\`*_[\]<>~&#!|]/g, "\\$&");
}

/** A URL as a link's destination: no spaces, brackets or parentheses. */
function destination(url: string): string {
    return url.replace(
        /[\s<>()]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`
    );
}

/** Lines of text with their breaks kept, and nothing read as a block. */
function hardBreaks(text: string): string {
    return text
        .replace(/\n+$/, "")
        .split("\n")
        .map(escapeLineStart)
        .join("\\\n");
}

/**
 * Escapes what would start a block at the start of a line: a heading,
 * quote, list item, rule, fence or table.
 */
function escapeLineStart(line: string): string {
    return line
        .replace(/^(\s*)(\d{1,9})([.)])(?=\s|$)/, "$1$2\\$3")
        .replace(/^(\s*)([#>+=|-])/, "$1\\$2");
}

/**
 * The language to answer in: `requested` when the site publishes in it,
 * else the first in `Accept-Language` it does (by priority, matching
 * "fr-CA" to "fr"), else the site's own (`languages[0]`).
 */
export function pickLanguage(
    languages: string[],
    requested: string | null | undefined,
    acceptLanguage: string | null | undefined
): string {
    const match = (tag: string) => {
        const lower = tag.trim().toLowerCase();
        return (
            languages.find((language) => language.toLowerCase() === lower) ??
            languages.find(
                (language) => language.toLowerCase() === lower.split("-")[0]
            )
        );
    };
    if (requested) {
        const found = match(requested);
        if (found) return found;
    }
    const ranked = (acceptLanguage ?? "")
        .split(",")
        .map((part, index) => {
            const [tag, ...params] = part.split(";");
            const q = params
                .map((param) => param.trim().match(/^q=([\d.]+)$/))
                .find(Boolean);
            return { tag: tag.trim(), q: q ? Number(q[1]) : 1, index };
        })
        .filter(({ tag, q }) => tag && tag !== "*" && q > 0)
        .sort((a, b) => b.q - a.q || a.index - b.index);
    for (const { tag } of ranked) {
        const found = match(tag);
        if (found) return found;
    }
    return languages[0];
}
