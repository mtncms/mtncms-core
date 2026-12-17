import type { Where } from "payload";

import { cardToneOf } from "../fields/tone.ts";
import { contentPath } from "../revalidate.ts";
import { mediaDoc, type MediaDoc } from "./context.ts";
import { formatDate, formatEventDates } from "./format.ts";
import {
    amenityHoursToday,
    groupAmenitiesByCategory,
    type AmenityDoc,
} from "./lists.ts";
import { amenityIcon, type IconName } from "./icons.tsx";
import { isLinkUrl } from "./links.ts";
import { CardPlaceholder, ImageCard, MediaImage } from "./MediaImage.tsx";
import { findPublished } from "./populate.ts";
import {
    EVENT_DATES,
    eventOccurrences,
    formatRepeat,
    repeating,
    upcomingEvents,
    type EventRepeat,
} from "./recurrence.ts";
import type { BlockProps } from "./section.tsx";
import { Status, statusLabel } from "./snowReport.tsx";

export interface NewsArticleDoc {
    id: string | number;
    title: string;
    slug: string;
    publishedAt: string;
    author?: string | null;
    excerpt?: string | null;
    image?: MediaDoc | string | number | null;
}

export interface EventDoc {
    id: string | number;
    title: string;
    slug: string;
    startsAt: string;
    endsAt?: string | null;
    allDay?: boolean | null;
    repeats?: boolean | null;
    repeat?: EventRepeat | null;
    summary?: string | null;
    location?: string | null;
    amenity?: AmenityDoc | string | number | null;
    image?: MediaDoc | string | number | null;
}

export function Heading({ text }: { text: unknown }) {
    return text ? <h2 className="mtn-block__heading">{String(text)}</h2> : null;
}

/** What a card shows, so a long list doesn't load every news article's body. */
const NEWS_CARD = {
    title: true,
    slug: true,
    publishedAt: true,
    excerpt: true,
    image: true,
} as const;

const EVENT_CARD = {
    title: true,
    slug: true,
    ...EVENT_DATES,
    summary: true,
    image: true,
} as const;

/** A news or event card: its image (or a placeholder), a date line, a title and a summary. */
function ContentCard({
    href,
    title,
    meta,
    text,
    image,
    placeholder,
}: {
    href: string;
    title: string;
    meta: string;
    text?: string | null;
    image?: MediaDoc | string | number | null;
    placeholder: IconName;
}) {
    const media = mediaDoc(image);
    return (
        <article className="mtn-card">
            {media ? (
                <MediaImage media={media} layout="card" />
            ) : (
                <CardPlaceholder icon={placeholder} />
            )}
            <div className="mtn-card__body">
                <p className="mtn-card__meta">{meta}</p>
                <h3>
                    <a href={href}>{title}</a>
                </h3>
                {text ? <p className="mtn-card__summary">{text}</p> : null}
            </div>
        </article>
    );
}

export async function NewsFeed({ block, context }: BlockProps) {
    const articles = await findPublished<NewsArticleDoc>(context, "news", {
        sort: "-publishedAt",
        limit: Number(block.limit) || 3,
        select: NEWS_CARD,
    });

    return (
        <section className="mtn-block" data-block="news-feed">
            <Heading text={block.heading} />
            {articles.length ? (
                <div className="mtn-cards">
                    {articles.map((article) => (
                        <ContentCard
                            key={article.id}
                            href={context.href(
                                contentPath("news", article.slug)
                            )}
                            title={article.title}
                            meta={formatDate(
                                article.publishedAt,
                                context.settings.timezone,
                                context.locale
                            )}
                            text={article.excerpt}
                            image={article.image}
                            placeholder="newspaper"
                        />
                    ))}
                </div>
            ) : (
                <p className="mtn-muted">{context.t("news.none")}</p>
            )}
        </section>
    );
}

export async function EventsList({ block, context }: BlockProps) {
    const now = new Date();
    const upcoming = upcomingEvents(now);
    const limit = Number(block.limit) || 5;
    const { timezone } = context.settings;
    // None for every type.
    const categories = Array.isArray(block.categories)
        ? (block.categories as string[])
        : [];
    // Each at its next date: a repeating event's first may be long past,
    // so sorting by `startsAt` can't pick them. The one-off events come
    // first in that order, so `limit` of them are enough, past those the
    // query's margin lets in that are over; every repeating one is read.
    const where = (more: Where) => ({
        and: [
            upcoming,
            more,
            ...(categories.length ? [{ category: { in: categories } }] : []),
        ],
    });
    const [once, series] = await Promise.all([
        findPublished<EventDoc>(context, "events", {
            where: where(repeating(false)),
            sort: "startsAt",
            limit: limit + 50,
            select: EVENT_CARD,
        }),
        findPublished<EventDoc>(context, "events", {
            where: where(repeating(true)),
            // Newest first: past the cap, the oldest series, most likely
            // over, are the ones left out.
            sort: "-startsAt",
            limit: 200,
            select: EVENT_CARD,
        }),
    ]);
    // None once it's over.
    const events = [...once, ...series]
        .flatMap((event) =>
            eventOccurrences(event, timezone, { from: now, limit: 1 })
        )
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
        .slice(0, limit);

    return (
        <section className="mtn-block" data-block="events-list">
            <Heading text={block.heading} />
            {events.length ? (
                <div className="mtn-cards">
                    {events.map((event) => (
                        <ContentCard
                            key={event.id}
                            href={context.href(
                                contentPath("events", event.slug)
                            )}
                            title={event.title}
                            meta={[
                                formatEventDates(
                                    event,
                                    timezone,
                                    context.locale
                                ),
                                formatRepeat(event, context.t),
                            ]
                                .filter(Boolean)
                                .join(" · ")}
                            text={event.summary}
                            image={event.image}
                            placeholder="calendar"
                        />
                    ))}
                </div>
            ) : (
                <p className="mtn-muted">{context.t("events.none")}</p>
            )}
        </section>
    );
}

export async function AmenitiesDirectory({ block, context }: BlockProps) {
    const [docs, amenities] = await Promise.all([
        findPublished<AmenityDoc>(context, "amenities", {
            sort: "title",
            limit: 500,
        }),
        context.data.getAmenities().catch(() => []),
    ]);
    const groups = groupAmenitiesByCategory(
        docs,
        amenities,
        context.t,
        block.categories as string[] | undefined
    );
    if (!groups.length) return null;

    return (
        <section className="mtn-block" data-block="amenities-directory">
            <Heading text={block.heading} />
            {groups.map((group) => (
                <div key={group.category} className="mtn-amenities__group">
                    <h3>{group.label}</h3>
                    <div className="mtn-cards">
                        {group.amenities.map(
                            ({ doc, amenity, image, summary }) => {
                                const hours = amenityHoursToday(
                                    amenity,
                                    context.t
                                );
                                const status = statusLabel(
                                    amenity.status,
                                    "amenity",
                                    context.t
                                );
                                return (
                                    <article key={doc.id} className="mtn-card">
                                        {image ? (
                                            <MediaImage
                                                media={image}
                                                layout="card"
                                            />
                                        ) : (
                                            <CardPlaceholder
                                                icon={amenityIcon(
                                                    amenity.category
                                                )}
                                            />
                                        )}
                                        <div className="mtn-card__body">
                                            <h4>
                                                <a
                                                    href={context.href(
                                                        contentPath(
                                                            "amenities",
                                                            doc.slug
                                                        )
                                                    )}
                                                >
                                                    {doc.title}
                                                </a>
                                            </h4>
                                            {status ? (
                                                <p className="mtn-card__meta mtn-card__status">
                                                    <Status
                                                        status={amenity.status}
                                                        of="amenity"
                                                        t={context.t}
                                                    />
                                                    {hours ? (
                                                        <span>{hours}</span>
                                                    ) : null}
                                                </p>
                                            ) : hours ? (
                                                <p className="mtn-card__meta">
                                                    {hours}
                                                </p>
                                            ) : null}
                                            {summary ? <p>{summary}</p> : null}
                                        </div>
                                    </article>
                                );
                            }
                        )}
                    </div>
                </div>
            ))}
        </section>
    );
}

export function NewsletterSignup({
    block,
    context,
}: Pick<BlockProps, "block" | "context">) {
    const actionUrl = String(block.actionUrl ?? "");
    if (!actionUrl.startsWith("https://")) return null;
    return (
        <section className="mtn-block" data-block="newsletter-signup">
            <ImageCard image={block.image} height={block.imageHeight}>
                <div className="mtn-cta" data-tone={cardToneOf(block)}>
                    <Heading text={block.heading} />
                    {block.body ? <p>{String(block.body)}</p> : null}
                    <form
                        className="mtn-newsletter"
                        action={actionUrl}
                        method="post"
                        target="_blank"
                    >
                        <label>
                            <span className="mtn-visually-hidden">
                                {context.t("newsletter.email")}
                            </span>
                            <input
                                type="email"
                                name={String(block.emailFieldName || "EMAIL")}
                                placeholder="you@example.com"
                                autoComplete="email"
                                required
                            />
                        </label>
                        <button type="submit" className="mtn-button">
                            {String(
                                block.buttonLabel ||
                                    context.t("newsletter.subscribe")
                            )}
                        </button>
                    </form>
                </div>
            </ImageCard>
        </section>
    );
}

interface LogoEntry {
    name: string;
    url?: string | null;
    logo?: MediaDoc | string | number | null;
}

export function Logos({ block }: { block: Record<string, unknown> }) {
    const logos = (block.logos as LogoEntry[] | undefined) ?? [];
    if (!logos.length) return null;
    const size = String(block.size || "medium");
    return (
        <section className="mtn-block" data-block="logos">
            <Heading text={block.heading} />
            <div className="mtn-logos" data-size={size}>
                {logos.map((entry, index) => {
                    const logo = mediaDoc(entry.logo);
                    const image = logo ? (
                        <MediaImage
                            media={logo}
                            layout={
                                size === "large" ? "logoRowLarge" : "logoRow"
                            }
                            alt={entry.name}
                        />
                    ) : (
                        <span>{entry.name}</span>
                    );
                    return entry.url && isLinkUrl(entry.url) ? (
                        <a
                            key={index}
                            href={entry.url}
                            target="_blank"
                            rel="noopener"
                        >
                            {image}
                        </a>
                    ) : (
                        <span key={index}>{image}</span>
                    );
                })}
            </div>
        </section>
    );
}
