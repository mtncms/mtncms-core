import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { CollectionSlug, AuthenticatedUser } from "payload";

import { EMPLOYMENT_TYPES } from "../collections/jobs.ts";
import { hasCapability } from "../data/types.ts";
import type { MessageKey } from "../i18n/translator.ts";
import { asLocale } from "../localization.ts";
import { documentPath } from "../preview.ts";
import { contentPath, type ContentCollection } from "../revalidate.ts";
import type { NewsArticleDoc, EventDoc } from "./contentBlocks.tsx";
import {
    mediaDoc,
    seasonHomePages,
    type MediaDoc,
    type RenderContext,
} from "./context.ts";
import {
    dayKey,
    formatAges,
    formatDate,
    formatEventDates,
    formatHours,
    formatWeekdays,
} from "./format.ts";
import { scheduleDates, shownSchedules, type ShownSchedule } from "./hours.tsx";
import { RenderBlocks, type LayoutBlock } from "./blocks.tsx";
import { bookingLink, type BookingLink } from "./booking.ts";
import { Booking, liveAmenity } from "./hotelBooking.tsx";
import { Icon, type IconName } from "./icons.tsx";
import {
    amenityHoursToday,
    formatLevels,
    formatSports,
    isJobOpen,
    amenityImage,
    type JobDoc,
    type AmenityDoc,
} from "./lists.ts";
import {
    documentLanguage,
    IN_LANGUAGE,
    linkHref,
    type LabeledLink,
} from "./links.ts";
import { MediaImage } from "./MediaImage.tsx";
import { AmenityMenus } from "./menus.tsx";
import { PAGE_CARDS } from "./populate.ts";
import { Prose } from "./Prose.tsx";
import {
    eventOccurrences,
    formatRepeat,
    formatRepeatUntil,
    nextOccurrence,
    repeats,
} from "./recurrence.ts";
import { statusLabel } from "./snowReport.tsx";
import { linkUntranslated } from "./untranslated.ts";
import {
    amenityJsonLd,
    eventJsonLd,
    jobPostingJsonLd,
    JsonLd,
    newsArticleJsonLd,
} from "./structuredData.tsx";
import { LinkButton, SiteLink } from "./SiteLink.tsx";
import { PriceList, type ProgramDoc } from "./visitBlocks.tsx";

type WithContent = { content?: SerializedEditorState | null };
type WithLayout = { layout?: LayoutBlock[] | null };

/** Whose drafts to show. Without one, only published documents are found. */
export interface FindOptions {
    /** The signed-in editor previewing the site. */
    previewUser?: AuthenticatedUser | null;
}

/**
 * A page, article, event, amenity, program or job by its slug in the page's
 * language: the published version, or the latest draft when an editor is
 * previewing.
 *
 * Payload publishes each language separately, once it's translated. Asked
 * for at its slug in the site's own language (/fr/trail-map), one published
 * in this language at a slug of its own redirects there
 * (/fr/plan-des-pistes); one not translated yet is shown in the site's own
 * language, marked with it (`documentLanguage()`), so its page says so
 * and points search engines at the original (`seoMetadata()`).
 */
export async function findBySlug<T>(
    context: Pick<
        RenderContext,
        "payload" | "language" | "languages" | "href" | "query"
    >,
    collection: "pages" | ContentCollection,
    slug: string,
    { previewUser }: FindOptions = {}
): Promise<T | undefined> {
    const { payload, language } = context;
    // Without a user, access rules only allow published documents; the
    // Local API would otherwise skip them and return drafts too.
    const access = {
        overrideAccess: false,
        ...context.query,
        user: previewUser ?? undefined,
        draft: Boolean(previewUser),
    };
    const find = async (locale: string, depth: number) =>
        (
            await payload.find({
                collection: collection as CollectionSlug,
                where: { slug: { equals: slug } },
                ...access,
                locale: asLocale(locale),
                depth,
                populate: PAGE_CARDS as never,
                // Only its ID, to find it in this language.
                ...(depth === 0 && { select: {} as never }),
                limit: 1,
                pagination: false,
            })
        ).docs[0] as unknown as
            (T & { id: string | number; slug?: string }) | undefined;

    const found = await find(language, 1);
    const own = context.languages[0];
    // Its links to pages not translated yet go to the site's own language.
    if (found) return linkUntranslated(context, found, { cards: true });
    if (!own || language === own) return undefined;

    const untranslated = await find(own, 1);
    if (!untranslated) return undefined;
    const doc = (await payload.findByID({
        collection: collection as CollectionSlug,
        id: untranslated.id,
        ...access,
        locale: asLocale(language),
        depth: 1,
        populate: PAGE_CARDS as never,
        disableErrors: true,
    })) as unknown as (T & { slug?: string }) | null;
    // Not translated yet: in the site's own language.
    if (!doc) {
        return linkUntranslated(
            context,
            { ...untranslated, [IN_LANGUAGE]: own },
            { cards: true }
        );
    }
    // The home page stays at the language's root whatever its slug.
    if (doc.slug && doc.slug !== slug && slug !== "home") {
        // Imported here: route handlers (the sitemap) load this module too,
        // and can't load next/navigation.
        const { permanentRedirect } = await import("next/navigation.js");
        permanentRedirect(context.href(documentPath(collection, doc.slug)));
    }
    return linkUntranslated(context, doc, { cards: true });
}

/**
 * The slug of the page shown at the site's address: the season's home page,
 * if it has one, otherwise the winter home page or "home".
 */
export async function homePageSlug(
    context: RenderContext,
    options: FindOptions = {}
): Promise<string> {
    const seasons = context.settings.seasons;
    if (!seasons?.winterHomePage && !seasons?.summerHomePage) return "home";
    const pages = await seasonHomePages(context, options);
    if (!pages.winter && !pages.summer) return "home";
    return (pages[await context.season()] ?? pages.winter)?.slug ?? "home";
}

/**
 * The page shown at the site's address (see `homePageSlug()`). With a home
 * page for each season, both are looked up while the season is worked
 * out, which can wait on the data source (the hours), and the season's is
 * returned: the page needn't wait for the source before its own lookup.
 */
export async function findHomePage<T>(
    context: RenderContext,
    options: FindOptions = {}
): Promise<T | undefined> {
    const seasons = context.settings.seasons;
    const pages =
        seasons?.winterHomePage || seasons?.summerHomePage
            ? await seasonHomePages(context, options)
            : {};
    const winter = pages.winter?.slug ?? "home";
    const summer = pages.summer?.slug ?? winter;
    if (winter === summer) {
        return findBySlug<T>(context, "pages", winter, options);
    }
    // Each lookup's outcome, kept: the one not shown may redirect (a slug
    // of its own in this language), which mustn't stop the page.
    const settle = (slug: string) =>
        findBySlug<T>(context, "pages", slug, options).then(
            (doc) => ({ doc }),
            (error: unknown) => ({ error })
        );
    const [season, inWinter, inSummer] = await Promise.all([
        context.season(),
        settle(winter),
        settle(summer),
    ]);
    const shown = season === "summer" ? inSummer : inWinter;
    if ("error" in shown) throw shown.error;
    return shown.doc;
}

function Body({
    content,
    context,
}: WithContent & {
    context: Pick<RenderContext, "href" | "payload" | "query">;
}) {
    return content ? <Prose data={content} context={context} /> : null;
}

/**
 * The longest summary kept over a header photo: about two lines of the
 * header's text on a phone. Longer ones move under the photo.
 */
const HEADER_LEAD_MAX_LENGTH = 120;

/**
 * A detail page: its heading on a band like every other page's header,
 * then the photo and text beside a card of the essentials (when, where,
 * hours, prices and the button). On phones the card comes after the photo.
 *
 * A header photo is cropped behind the heading, like a page header's, for
 * photos of an amenity rather than posters. A short summary stays in the
 * header, as a page header's subtitle does; a long one moves under it, where
 * it stays easy to read.
 *
 * Blocks the editor added follow, each on its own background, as on a
 * page. They're beside the article rather than in it, so a band that ends
 * the page meets the footer as it does on a page.
 */
function DetailLayout({
    view,
    eyebrow,
    title,
    lead,
    image,
    headerImage,
    logo,
    aside,
    children,
    after,
    language,
}: {
    view: string;
    /** A label over the heading: the date or a department. */
    eyebrow?: string | null;
    title: string;
    lead?: string | null;
    image?: MediaDoc;
    headerImage?: MediaDoc;
    /**
     * A logo over the card (atop the text without one), an amenity's: on
     * the page's background, or a light tile in dark mode.
     */
    logo?: string;
    aside?: React.ReactNode;
    children?: React.ReactNode;
    /** The editor's blocks, below the details. */
    after?: React.ReactNode;
    /** The language it's in, when it's not the page's (not translated yet). */
    language?: string;
}) {
    const leadInHeader =
        lead && (!headerImage || lead.length <= HEADER_LEAD_MAX_LENGTH)
            ? lead
            : null;
    const leadUnderHeader = lead && !leadInHeader ? lead : null;
    const logoTile = logo ? (
        <div className="mtn-detail__logo" data-logo="">
            {/* The heading names it, so its logo says nothing more. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- the source's image, sized by CSS. */}
            <img src={logo} alt="" decoding="async" />
        </div>
    ) : null;
    return (
        <>
            <article
                className={aside ? undefined : "mtn-detail-page--column"}
                data-view={view}
                lang={language}
            >
                <div className="mtn-band" data-tone="header">
                    <header
                        className={`mtn-block mtn-hero mtn-hero--header${headerImage ? " mtn-hero--image" : ""}`}
                        data-block="page-header"
                    >
                        {headerImage ? (
                            <MediaImage
                                className="mtn-hero__image"
                                media={headerImage}
                                layout="full"
                                alt=""
                                priority
                            />
                        ) : null}
                        <div className="mtn-hero__inner">
                            <div className="mtn-hero__text">
                                {eyebrow ? (
                                    <p className="mtn-detail__eyebrow">
                                        {eyebrow}
                                    </p>
                                ) : null}
                                <h1>{title}</h1>
                                {leadInHeader ? (
                                    <p className="mtn-detail__lead">
                                        {leadInHeader}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                    </header>
                </div>
                <div className="mtn-block mtn-detail">
                    {logo && aside ? (
                        <div className="mtn-detail__side">
                            {logoTile}
                            <aside className="mtn-detail__aside">{aside}</aside>
                        </div>
                    ) : aside ? (
                        <aside className="mtn-detail__aside">{aside}</aside>
                    ) : null}
                    <div className="mtn-detail__main">
                        {logo && !aside ? logoTile : null}
                        {leadUnderHeader ? (
                            <p className="mtn-detail__lead">
                                {leadUnderHeader}
                            </p>
                        ) : null}
                        {image ? (
                            <MediaImage
                                className="mtn-detail__image"
                                media={image}
                                layout="detail"
                                priority
                            />
                        ) : null}
                        {children}
                    </div>
                </div>
            </article>
            {after}
        </>
    );
}

type Fact = { icon: IconName; content: React.ReactNode };

/** The card's facts, each beside its icon. Those without content are left out. */
function Facts({ facts }: { facts: (Fact | false | null | undefined)[] }) {
    const shown = facts.filter((fact): fact is Fact =>
        Boolean(fact && fact.content)
    );
    if (!shown.length) return null;
    return (
        <ul className="mtn-detail__facts">
            {shown.map((fact) => (
                <li key={fact.icon}>
                    <Icon name={fact.icon} />
                    <span>{fact.content}</span>
                </li>
            ))}
        </ul>
    );
}

function AmenityLink({
    amenity,
    context,
}: {
    amenity: { slug: string; title: string } | undefined;
    context: Pick<RenderContext, "href">;
}) {
    return amenity ? (
        <a href={context.href(contentPath("amenities", amenity.slug))}>
            {amenity.title}
        </a>
    ) : null;
}

/**
 * A landscape photo goes behind a news article's header. A square or
 * portrait one, often a poster with text in it, stays whole in the text,
 * as does one with no dimensions.
 */
function isLandscape(image: MediaDoc): boolean {
    return Boolean(
        image.width && image.height && image.width / image.height >= 4 / 3
    );
}

export function NewsArticleView({
    article,
    context,
}: {
    article: NewsArticleDoc &
        WithContent & {
            updatedAt?: string | null;
            meta?: { description?: string | null } | null;
        };
    context: RenderContext;
}) {
    const date = formatDate(
        article.publishedAt,
        context.settings.timezone,
        context.locale
    );
    const image = mediaDoc(article.image);
    const inHeader = image ? isLandscape(image) : false;
    return (
        <DetailLayout
            language={documentLanguage(article)}
            view="news-article"
            eyebrow={article.author ? `${date} · ${article.author}` : date}
            title={article.title}
            headerImage={inHeader ? image : undefined}
            image={inHeader ? undefined : image}
        >
            <JsonLd data={newsArticleJsonLd(article, context)} />
            <Body content={article.content} context={context} />
        </DetailLayout>
    );
}

export function EventView({
    event,
    context,
}: {
    event: EventDoc &
        WithContent & {
            link?: LabeledLink | null;
        };
    context: RenderContext;
}) {
    const { timezone } = context.settings;
    const amenity =
        event.amenity && typeof event.amenity === "object"
            ? event.amenity
            : undefined;
    // A repeating event at its next date, and the few after it.
    const now = new Date();
    const next = nextOccurrence(event, timezone, now);
    const later = repeats(event)
        ? eventOccurrences(event, timezone, { from: now, limit: 7 }).slice(1)
        : [];
    const button =
        linkHref(event.link) && event.link?.label ? (
            <div className="mtn-detail__actions">
                <LinkButton link={event.link} context={context} />
            </div>
        ) : null;
    return (
        <DetailLayout
            language={documentLanguage(event)}
            view="event"
            title={event.title}
            lead={event.summary}
            image={mediaDoc(event.image)}
            aside={
                <>
                    <Facts
                        facts={[
                            {
                                icon: "calendar",
                                content: formatEventDates(
                                    next,
                                    timezone,
                                    context.locale
                                ),
                            },
                            {
                                icon: "repeat",
                                content: repeats(event) ? (
                                    <>
                                        {formatRepeat(event, context.t)}
                                        <RepeatUntil
                                            text={formatRepeatUntil(
                                                event,
                                                timezone,
                                                context.t
                                            )}
                                        />
                                    </>
                                ) : null,
                            },
                            {
                                icon: "pin",
                                content: amenity ? (
                                    <AmenityLink
                                        amenity={amenity}
                                        context={context}
                                    />
                                ) : (
                                    event.location
                                ),
                            },
                        ]}
                    />
                    {later.length ? (
                        <div className="mtn-detail__dates">
                            <h2>{context.t("events.nextDates")}</h2>
                            <ul>
                                {later.map((date) => (
                                    <li key={date.startsAt}>
                                        {formatEventDates(
                                            date,
                                            timezone,
                                            context.locale
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    {button}
                </>
            }
        >
            <JsonLd data={eventJsonLd(next, context)} />
            <Body content={event.content} context={context} />
        </DetailLayout>
    );
}

/** A repeating event's last day, on a line of its own under its rule. */
function RepeatUntil({ text }: { text: string }) {
    return text ? <span className="mtn-detail__fact-note">{text}</span> : null;
}

/**
 * An amenity's one button: the editor's link, or else its booking page from
 * the data source, with the editor's text in place of "Book now" if they
 * gave some. A booking form for a stay isn't a button, so the editor's
 * link can go with it.
 */
export function amenityButton(
    link: LabeledLink | null | undefined,
    booking: BookingLink | undefined
):
    | { kind: "link" }
    | { kind: "booking"; href: string; label?: string }
    | undefined {
    if (linkHref(link) && link?.label) return { kind: "link" };
    if (booking && "href" in booking) {
        return {
            kind: "booking",
            href: booking.href,
            ...(link?.label && { label: link.label }),
        };
    }
    return undefined;
}

export async function AmenityView({
    doc,
    context,
}: {
    doc: AmenityDoc &
        WithContent &
        WithLayout & {
            showHours?: boolean | null;
            link?: LabeledLink | null;
            meta?: { description?: string | null } | null;
        };
    context: RenderContext;
}) {
    // Both at once: the menus are a request of their own. The page shows
    // without them rather than not at all.
    const [amenity, menus] = await Promise.all([
        liveAmenity(doc.amenity, context),
        hasCapability(context.source, "menus")
            ? context.data
                  .getMenus()
                  .then((all) =>
                      all.filter((menu) => menu.amenityId === doc.amenity)
                  )
                  .catch(() => [])
            : [],
    ]);
    const { t } = context;
    const { locale } = t;
    const schedules = amenity?.schedules ?? [];
    // In effect, then those starting within a month (or, between seasons,
    // the next to start).
    const shown = shownSchedules(
        schedules,
        dayKey(new Date(), context.settings.timezone),
        (schedule) => schedule.inEffect
    ).schedules;
    const current = shown.filter((row) => row.schedule.inEffect);
    const upcoming = shown.filter((row) => !row.schedule.inEffect);
    const today = amenityHoursToday(amenity, t);
    const status = statusLabel(amenity?.status, "amenity", t);
    // "Closed" over "Closed today" says it twice.
    const todayLine =
        today && (amenity?.hoursToday || amenity?.status !== "closed")
            ? today
            : null;
    const hours =
        doc.showHours !== false && (status || today || schedules.length) ? (
            <section className="mtn-hours" data-block="amenity-hours">
                <h2>{t("hoursPage.heading")}</h2>
                {status || todayLine ? (
                    <p className="mtn-hours__now" data-status={amenity?.status}>
                        {status ? (
                            <span className="mtn-hours__status">
                                <span
                                    className="mtn-hours__dot"
                                    aria-hidden="true"
                                />
                                {status}
                            </span>
                        ) : null}
                        {todayLine ? (
                            <span className="mtn-hours__today">
                                {todayLine}
                            </span>
                        ) : null}
                    </p>
                ) : null}
                {current.length ? (
                    <dl>
                        {current.map(({ schedule, ...dates }, index) => (
                            <div key={index}>
                                <dt>
                                    {formatWeekdays(schedule.days, t)}
                                    <ScheduleDates dates={dates} t={t} />
                                </dt>
                                <dd>{formatHours(schedule, locale)}</dd>
                            </div>
                        ))}
                    </dl>
                ) : null}
                {upcoming.length ? (
                    <>
                        <h3>{t("hoursPage.upcoming")}</h3>
                        <dl>
                            {upcoming.map(({ schedule, ...dates }, index) => (
                                <div key={index}>
                                    <dt>
                                        {formatWeekdays(schedule.days, t)}
                                        <ScheduleDates dates={dates} t={t} />
                                    </dt>
                                    <dd>{formatHours(schedule, locale)}</dd>
                                </div>
                            ))}
                        </dl>
                    </>
                ) : null}
            </section>
        ) : null;
    // A hotel's first thing to do, so the card starts with it.
    const link = bookingLink(amenity?.bookingUrl);
    const booking =
        link && "template" in link ? (
            <section
                className="mtn-amenity-booking"
                data-block="amenity-booking"
            >
                <h2>{t("booking.heading")}</h2>
                <Booking link={link} context={context} />
            </section>
        ) : null;
    const action = amenityButton(doc.link, link);
    const button =
        action?.kind === "link" ? (
            <div className="mtn-detail__actions">
                <LinkButton link={doc.link} context={context} />
            </div>
        ) : action?.kind === "booking" ? (
            <div className="mtn-detail__actions">
                <Booking link={action} label={action.label} context={context} />
            </div>
        ) : null;

    return (
        <DetailLayout
            language={documentLanguage(doc)}
            view="amenity"
            title={doc.title}
            lead={doc.summary || amenity?.description}
            headerImage={amenityImage(doc, amenity)}
            logo={amenity?.logoUrl}
            after={
                <RenderBlocks
                    blocks={doc.layout}
                    context={context}
                    language={documentLanguage(doc)}
                />
            }
            aside={
                booking || hours || button ? (
                    <>
                        {booking}
                        {hours}
                        {button}
                    </>
                ) : null
            }
        >
            <JsonLd data={amenityJsonLd(doc, amenity, context, menus)} />
            <Body content={doc.content} context={context} />
            <AmenityMenus menus={menus} context={context} />
        </DetailLayout>
    );
}

export function ProgramView({
    program,
    context,
}: {
    program: ProgramDoc & WithContent & WithLayout;
    context: RenderContext;
}) {
    const { t } = context;
    const amenity =
        program.amenity && typeof program.amenity === "object"
            ? program.amenity
            : undefined;
    return (
        <DetailLayout
            language={documentLanguage(program)}
            view="program"
            title={program.title}
            lead={program.summary}
            headerImage={mediaDoc(program.image)}
            after={
                <RenderBlocks
                    blocks={program.layout}
                    context={context}
                    language={documentLanguage(program)}
                />
            }
            aside={
                <>
                    <Facts
                        facts={[
                            {
                                icon: "pin",
                                content: amenity ? (
                                    <AmenityLink
                                        amenity={amenity}
                                        context={context}
                                    />
                                ) : (
                                    program.location
                                ),
                            },
                            {
                                icon: "groups",
                                content: formatAges(
                                    program.ageMin,
                                    program.ageMax,
                                    t
                                ),
                            },
                            {
                                icon: "mountain",
                                content: formatLevels(program.levels, t),
                            },
                            {
                                icon: program.sports?.every(
                                    (sport) => sport === "bike"
                                )
                                    ? "bike"
                                    : "snowflake",
                                content: formatSports(program.sports, t),
                            },
                            { icon: "timer", content: program.duration },
                            { icon: "calendar", content: program.schedule },
                        ]}
                    />
                    <PriceList
                        item={program}
                        settings={context.settings}
                        t={t}
                    />
                    {linkHref(program.bookLink) ? (
                        <div className="mtn-detail__actions">
                            <LinkButton
                                link={program.bookLink}
                                context={context}
                                label={t("programs.book")}
                            />
                        </div>
                    ) : null}
                </>
            }
        >
            <Body content={program.content} context={context} />
        </DetailLayout>
    );
}

export function JobView({
    job,
    context,
}: {
    job: JobDoc &
        WithContent & { applyUrl?: string | null; createdAt?: string | null };
    context: RenderContext;
}) {
    const { t } = context;
    const { timezone } = context.settings;
    const open = isJobOpen(job, new Date(), timezone);
    const type = EMPLOYMENT_TYPES.find(
        (type) => type.value === job.employmentType
    );
    const facts = (
        <Facts
            facts={[
                {
                    icon: "jobs",
                    content: type
                        ? t(`employment.${type.value}` as MessageKey)
                        : null,
                },
                { icon: "pin", content: job.location },
                { icon: "dollarSign", content: job.pay },
            ]}
        />
    );
    const action = !open ? (
        <p className="mtn-muted">{t("jobs.closed")}</p>
    ) : job.applyUrl ? (
        <div className="mtn-detail__actions">
            <SiteLink href={context.href(job.applyUrl)} className="mtn-button">
                {t("jobs.apply")}
            </SiteLink>
            {job.closesAt ? (
                <p className="mtn-muted">
                    {t("jobs.applyBy", {
                        date: formatDate(
                            job.closesAt,
                            timezone,
                            context.locale
                        ),
                    })}
                </p>
            ) : null}
        </div>
    ) : null;
    return (
        <DetailLayout
            language={documentLanguage(job)}
            view="job"
            eyebrow={job.department}
            title={job.title}
            lead={job.summary}
            aside={
                type || job.location || job.pay || action ? (
                    <>
                        {facts}
                        {action}
                    </>
                ) : null
            }
        >
            <JsonLd data={jobPostingJsonLd(job, context)} />
            <Body content={job.content} context={context} />
        </DetailLayout>
    );
}

/** The page for an address with nothing at it. */
export function NotFoundView({
    context,
}: {
    context: Pick<RenderContext, "t" | "href">;
}) {
    const { t } = context;
    return (
        <div className="mtn-band" data-tone="surface">
            <section className="mtn-block mtn-not-found" data-view="not-found">
                <h1>{t("notFound.title")}</h1>
                <p className="mtn-not-found__lead">{t("notFound.lead")}</p>
                <div className="mtn-links">
                    <SiteLink href={context.href("/")} className="mtn-button">
                        {t("notFound.home")}
                    </SiteLink>
                </div>
            </section>
        </div>
    );
}

/** A schedule's start or end on an amenity's page, after its days. */
function ScheduleDates({
    dates,
    t,
}: {
    dates: Omit<ShownSchedule, "schedule">;
    t: RenderContext["t"];
}) {
    const text = scheduleDates(dates, t);
    return text ? <span className="mtn-hours__effective">{text}</span> : null;
}
