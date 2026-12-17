import {
    convertLexicalToHTML,
    type HTMLConvertersFunction,
} from "@payloadcms/richtext-lexical/html";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

import {
    hasCapability,
    type Amenity,
    type OpeningSchedule,
} from "../data/types.ts";
import { contentPath } from "../revalidate.ts";
import type { EventDoc, NewsArticleDoc } from "./contentBlocks.tsx";
import {
    mediaDoc,
    type ContactDetails,
    type RenderContext,
} from "./context.ts";
import { dayKey, endOfDay } from "./format.ts";
import { MENUS_ANCHOR } from "./menus.tsx";
import { documentLanguage } from "./links.ts";
import {
    addressLines,
    amenityImage,
    isJobOpen,
    type AmenityDoc,
    type JobDoc,
} from "./lists.ts";
import { absoluteUrl } from "./seo.ts";

/**
 * Structured data (schema.org JSON-LD) that search engines read for rich
 * results: the resort, its hours, events and job postings.
 */
export type JsonLdObject = { "@type": string } & Record<string, unknown>;

type Context = Pick<RenderContext, "siteUrl" | "settings" | "href">;

/** A `<script type="application/ld+json">`. Renders nothing without data. */
export function JsonLd({ data }: { data: JsonLdObject | null | undefined }) {
    if (!data) return null;
    // "<" is escaped so text in the data can't close the script element.
    const json = JSON.stringify({
        "@context": "https://schema.org",
        ...data,
    }).replace(/</g, "\\u003c");
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: json }}
        />
    );
}

/** The resort's address from Site settings, if any of it is filled in. */
export function postalAddress(
    contact: ContactDetails | null | undefined
): JsonLdObject | undefined {
    const street = (contact?.address ?? "")
        .split(/\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join(", ");
    const parts = {
        streetAddress: street || undefined,
        addressLocality: contact?.locality?.trim() || undefined,
        addressRegion: contact?.region?.trim() || undefined,
        postalCode: contact?.postalCode?.trim() || undefined,
        addressCountry: contact?.country?.trim() || undefined,
    };
    if (!addressLines(contact).length && !parts.addressCountry) {
        return undefined;
    }
    return { "@type": "PostalAddress", ...parts };
}

function organization(context: Context): JsonLdObject {
    const logo = mediaDoc(context.settings.logo);
    return {
        "@type": "Organization",
        name: context.settings.siteName ?? undefined,
        url: `${context.siteUrl}/`,
        logo: logo?.url ? absoluteUrl(context, logo.url) : undefined,
    };
}

export function openingHours(schedules: OpeningSchedule[]): JsonLdObject[] {
    return schedules
        .filter((schedule) => schedule.days.length)
        .map((schedule) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: schedule.days,
            opens: schedule.opens,
            closes: schedule.closes,
            validFrom: schedule.validFrom,
            validThrough: schedule.validThrough,
        }));
}

/**
 * The resort as a `SkiResort`: name, address, contact details and, when
 * the data source has them, its current and upcoming opening hours. For
 * the home page.
 */
export async function resortJsonLd(
    context: Pick<RenderContext, "siteUrl" | "settings" | "source" | "data">
): Promise<JsonLdObject> {
    const { settings } = context;
    const logo = mediaDoc(settings.logo);
    const image = mediaDoc(settings.shareImage) ?? logo;
    const schedules = hasCapability(context.source, "hours")
        ? await context.data.getHours().catch(() => [])
        : [];
    const hours = openingHours(schedules);

    return {
        "@type": "SkiResort",
        "@id": `${context.siteUrl}/#resort`,
        name: settings.siteName ?? undefined,
        url: `${context.siteUrl}/`,
        logo: logo?.url ? absoluteUrl(context, logo.url) : undefined,
        image: image?.url ? absoluteUrl(context, image.url) : undefined,
        address: postalAddress(settings.contact),
        telephone: settings.contact?.phone || undefined,
        email: settings.contact?.email || undefined,
        openingHoursSpecification: hours.length ? hours : undefined,
        sameAs: socialProfiles(settings),
    };
}

/** The resort's social media accounts, which tie it to its profiles. */
function socialProfiles(
    settings: RenderContext["settings"]
): string[] | undefined {
    const urls = (settings.social ?? [])
        .map((account) => account.url?.trim())
        .filter((url): url is string => Boolean(url));
    return urls.length ? urls : undefined;
}

/**
 * The resort, referred to from another page's data: by its `@id`, which
 * the home page's `SkiResort` describes in full.
 */
function resortReference(context: Context): JsonLdObject {
    return {
        "@type": "SkiResort",
        "@id": `${context.siteUrl}/#resort`,
        name: context.settings.siteName ?? undefined,
        url: `${context.siteUrl}/`,
    };
}

/** A news article, for article rich results and AI answers. */
export function newsArticleJsonLd(
    article: NewsArticleDoc & {
        updatedAt?: string | null;
        meta?: { description?: string | null } | null;
    },
    context: Context & Pick<RenderContext, "language">
): JsonLdObject {
    const image = mediaDoc(article.image);
    return {
        "@type": "NewsArticle",
        headline: article.title,
        url: absoluteUrl(
            context,
            context.href(contentPath("news", article.slug))
        ),
        datePublished: article.publishedAt,
        // Saving it again before it's published doesn't make it newer.
        dateModified:
            article.updatedAt && article.updatedAt > article.publishedAt
                ? article.updatedAt
                : undefined,
        description: article.meta?.description || article.excerpt || undefined,
        image: image?.url ? [absoluteUrl(context, image.url)] : undefined,
        inLanguage: documentLanguage(article) ?? context.language,
        author: article.author
            ? { "@type": "Person", name: article.author }
            : organization(context),
        publisher: organization(context),
    };
}

/**
 * The schema.org type for each amenity category. A lodge, a ticket office
 * or lockers are places at the resort rather than businesses of their own.
 */
const AMENITY_TYPES: Record<string, string> = {
    restaurant: "Restaurant",
    coffee: "CafeOrCoffeeShop",
    bar: "BarOrPub",
    hotel: "Hotel",
    ski_school: "SportsActivityLocation",
    rental_shop: "SportingGoodsStore",
    retail: "Store",
    daycare: "ChildCare",
    tubing: "SportsActivityLocation",
    skating: "IceSkatingRink",
};

/**
 * An amenity: a restaurant, shop or lodge at the resort, with its opening
 * hours from the data source. For its own page.
 */
export function amenityJsonLd(
    doc: AmenityDoc & { meta?: { description?: string | null } | null },
    amenity: Amenity | undefined,
    context: Context,
    /** Its menus, shown on its page. */
    menus: readonly unknown[] = []
): JsonLdObject {
    const image = amenityImage(doc, amenity);
    const url = absoluteUrl(
        context,
        context.href(contentPath("amenities", doc.slug))
    );
    const hours = amenity?.hasHours ? openingHours(amenity.schedules) : [];
    return {
        "@type": AMENITY_TYPES[amenity?.category ?? ""] ?? "Place",
        name: doc.title,
        url,
        description:
            doc.meta?.description ||
            doc.summary ||
            amenity?.description ||
            undefined,
        image: image?.url ? [absoluteUrl(context, image.url)] : undefined,
        logo: amenity?.logoUrl
            ? absoluteUrl(context, amenity.logoUrl)
            : undefined,
        address: postalAddress(context.settings.contact),
        openingHoursSpecification: hours.length ? hours : undefined,
        // Where its menus are on the page (FoodEstablishment's).
        hasMenu: menus.length ? `${url}#${MENUS_ANCHOR}` : undefined,
        containedInPlace: resortReference(context),
    };
}

/** An event, for event rich results. */
export function eventJsonLd(
    event: EventDoc & { meta?: { description?: string | null } | null },
    context: Context
): JsonLdObject {
    const { timezone } = context.settings;
    const date = (value: string) =>
        event.allDay ? dayKey(value, timezone) : new Date(value).toISOString();
    const image = mediaDoc(event.image);
    const amenity =
        event.amenity && typeof event.amenity === "object"
            ? event.amenity
            : undefined;

    return {
        "@type": "Event",
        name: event.title,
        url: absoluteUrl(
            context,
            context.href(contentPath("events", event.slug))
        ),
        startDate: date(event.startsAt),
        endDate: event.endsAt ? date(event.endsAt) : undefined,
        description: event.meta?.description || event.summary || undefined,
        image: image?.url ? [absoluteUrl(context, image.url)] : undefined,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
            "@type": "Place",
            name:
                amenity?.title ||
                event.location ||
                context.settings.siteName ||
                undefined,
            url: amenity
                ? absoluteUrl(
                      context,
                      context.href(contentPath("amenities", amenity.slug))
                  )
                : undefined,
            address: postalAddress(context.settings.contact),
        },
        organizer: organization(context),
    };
}

const EMPLOYMENT_TYPES: Record<string, string> = {
    full_time: "FULL_TIME",
    part_time: "PART_TIME",
    seasonal: "TEMPORARY",
    intern: "INTERN",
    volunteer: "VOLUNTEER",
};

/** Links in a job description keep their text; where they led isn't needed. */
// The defaults convert no blocks; Payload's types don't accept their maps
// back.
const plainLinks: HTMLConvertersFunction = ({
    defaultConverters: { blocks: _blocks, inlineBlocks: _inline, ...defaults },
}) => ({
    ...defaults,
    link: ({ node, nodesToHTML }) =>
        nodesToHTML({ nodes: node.children }).join(""),
    autolink: ({ node, nodesToHTML }) =>
        nodesToHTML({ nodes: node.children }).join(""),
});

/**
 * An open job, for Google for Jobs. Nothing once it has closed: its page
 * stays up, but search engines should drop the listing.
 */
export function jobPostingJsonLd(
    job: JobDoc & {
        content?: SerializedEditorState | null;
        createdAt?: string | null;
    },
    context: Context,
    now = new Date()
): JsonLdObject | undefined {
    const { timezone } = context.settings;
    if (!isJobOpen(job, now, timezone)) return undefined;

    const description = job.content
        ? convertLexicalToHTML({
              data: job.content,
              converters: plainLinks,
              disableContainer: true,
          })
        : "";
    const address = postalAddress(context.settings.contact);

    return {
        "@type": "JobPosting",
        title: job.title,
        url: absoluteUrl(context, context.href(contentPath("jobs", job.slug))),
        description: description || job.summary || job.title,
        datePosted: job.createdAt ? dayKey(job.createdAt, timezone) : undefined,
        validThrough: job.closesAt
            ? endOfDay(job.closesAt, timezone)
            : undefined,
        employmentType: job.employmentType
            ? EMPLOYMENT_TYPES[job.employmentType]
            : undefined,
        hiringOrganization: organization(context),
        jobLocation: address
            ? {
                  "@type": "Place",
                  name: job.location || undefined,
                  address,
              }
            : undefined,
        directApply: false,
    };
}
