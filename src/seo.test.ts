import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { CollectionConfig, Config, Field, Payload } from "payload";
import { describe, expect, it, vi } from "vitest";

import { ScheduleFromJSON } from "@mtnmanager/sdk";
import { toOpeningSchedule } from "./mtnmanager/source.ts";
import { resolveOptions, resolveSiteUrl } from "./options.ts";
import { LENGTHS, lengthStatus } from "./components/seoLength.ts";
import { mtnCMS } from "./plugin.ts";
import { findRedirect, normalizeRedirectPath } from "./redirects.ts";
import type { SiteSettings } from "./render/context.ts";
import { endOfDay } from "./render/format.ts";
import {
    MISSING_ICON_CACHE_CONTROL,
    missingIconResponse,
    SITE_ICON_CACHE_CONTROL,
    seoMetadata,
    siteIcon,
    siteIconResponse,
    siteMetadata,
} from "./render/seo.ts";
import {
    amenityJsonLd,
    eventJsonLd,
    jobPostingJsonLd,
    newsArticleJsonLd,
    openingHours,
    postalAddress,
    resortJsonLd,
} from "./render/structuredData.tsx";

const settings: SiteSettings = {
    siteName: "Demo Mountain",
    timezone: "America/Denver",
    logo: { url: "/api/media/file/logo.png" },
    shareImage: { url: "/api/media/file/share.jpg", width: 1200, height: 630 },
    contact: {
        address: "1200 Summit Peak Rd",
        locality: "Snowfield",
        region: "MT",
        postalCode: "59000",
        country: "US",
        phone: "406-555-0100",
    },
};
const context = {
    siteUrl: "https://www.resort.example",
    settings,
    locale: "en-US",
    languages: ["en"],
    href: (path: string) => path,
};

describe("the site URL", () => {
    const payload = (siteUrl?: string) =>
        ({
            config: {
                custom: { mtncms: resolveOptions({ resort: "demo", siteUrl }) },
            },
        }) as unknown as Payload;

    it("drops a trailing slash", () => {
        expect(
            resolveSiteUrl({ payload: payload("https://resort.example/") })
        ).toBe("https://resort.example");
    });

    it("defaults to localhost for development", () => {
        expect(resolveSiteUrl({ payload: payload() })).toBe(
            "http://localhost:3000"
        );
    });

    it("rejects an address that isn't a URL", () => {
        expect(() =>
            resolveOptions({ resort: "demo", siteUrl: "resort.example" })
        ).toThrow(/not a valid site URL/);
    });
});

describe("plugins", () => {
    const config = mtnCMS({ resort: "demo" })({
        collections: [],
    } as unknown as Config) as { collections: CollectionConfig[] };
    const collection = (slug: string) =>
        config.collections.find((c) => c.slug === slug);
    const fieldNames = (fields: Field[] = []) =>
        fields.flatMap((field) => ("name" in field ? [field.name] : []));

    it("adds documents, linkable from rich text and redirects but without SEO fields", () => {
        const documents = collection("documents");
        expect(documents?.upload).toBeTruthy();
        expect(documents?.admin?.enableRichTextLink).toBe(true);
        expect(fieldNames(documents?.fields)).not.toContain("meta");
        const to = collection("redirects")?.fields.find(
            (field) => "name" in field && field.name === "to"
        ) as { fields: Field[] };
        const reference = to.fields.find(
            (field) => "name" in field && field.name === "reference"
        ) as { relationTo: string[] };
        expect(reference.relationTo).toContain("documents");
    });

    it("adds SEO fields to everything with a page, and only that", () => {
        for (const slug of ["pages", "news", "events", "amenities", "jobs"]) {
            expect(fieldNames(collection(slug)?.fields)).toContain("meta");
        }
        expect(fieldNames(collection("products")?.fields)).not.toContain(
            "meta"
        );
        const pageMeta = collection("pages")?.fields.find(
            (field) => "name" in field && field.name === "meta"
        );
        // Pages had a title and description before; their columns stay.
        expect(fieldNames((pageMeta as { fields: Field[] }).fields)).toEqual(
            expect.arrayContaining(["title", "description", "image"])
        );
    });

    it("gives the SEO title, description and image MtnCMS's components", () => {
        const meta = collection("news")?.fields.find(
            (field) => "name" in field && field.name === "meta"
        ) as { fields: Field[] };
        const component = (name: string) =>
            (
                meta.fields.find(
                    (field) => "name" in field && field.name === name
                ) as { admin?: { components?: { Field?: unknown } } }
            ).admin?.components?.Field;
        expect(component("title")).toEqual({
            path: "@mtncms/core/client#SeoTextField",
            clientProps: { kind: "title" },
        });
        expect(component("description")).toMatchObject({
            clientProps: { kind: "description" },
        });
        expect(component("image")).toMatchObject({
            path: "@mtncms/core/client#SeoImageField",
        });
    });

    it("adds redirects, kept out of the rich text link picker", () => {
        const redirects = collection("redirects");
        expect(redirects).toBeDefined();
        expect(redirects?.admin?.enableRichTextLink).toBe(false);
        expect(fieldNames(redirects?.fields)).toEqual([
            "from",
            "to",
            "type",
            "resort",
        ]);
    });

    it("offers only documents with pages as rich text relationships", () => {
        for (const slug of ["documents", "redirects", "products"]) {
            expect(collection(slug)?.admin?.enableRichTextRelationship).toBe(
                false
            );
        }
        for (const slug of ["pages", "news", "events", "jobs"]) {
            expect(
                collection(slug)?.admin?.enableRichTextRelationship
            ).not.toBe(false);
        }
    });

    it("offers media in the rich text image picker", () => {
        // Lexical's upload feature reads the relationship flag too.
        expect(collection("images")?.admin?.enableRichTextRelationship).toBe(
            true
        );
    });
});

describe("the SEO length indicator", () => {
    const title = LENGTHS.title;

    it("reads an empty field as automatic when the site falls back", () => {
        expect(lengthStatus(0, title, true)).toMatchObject({
            label: "automatic",
            pillStyle: "light-gray",
        });
    });

    it("warns, rather than errs, when there's nothing to fall back to", () => {
        expect(lengthStatus(0, title, false)).toMatchObject({
            label: "missing",
            pillStyle: "warning",
        });
    });

    it.each([
        [20, "tooShort", "warning"],
        [46, "almostThere", "warning"],
        [55, "good", "success"],
        [61, "tooLong", "warning"],
    ])("rates %i characters as %s", (length, label, pillStyle) => {
        expect(lengthStatus(length, title, true)).toMatchObject({
            label,
            pillStyle,
        });
    });
});

describe("redirects", () => {
    it.each([
        ["/about-us/", "/about-us"],
        ["about-us", "/about-us"],
        [
            "https://old.resort.example/2019/05/opening-day/?p=12#top",
            "/2019/05/opening-day",
        ],
        ["/caf%C3%A9", "/café"],
        ["/", "/"],
    ])("matches %j as %j", (value, path) => {
        expect(normalizeRedirectPath(value)).toBe(path);
    });

    function payload(doc: unknown) {
        const find = vi.fn(async () => ({ docs: doc ? [doc] : [] }));
        return {
            payload: {
                collections: { redirects: {} },
                find,
            } as unknown as Payload,
            find,
        };
    }

    it("follows a redirect to a published page", async () => {
        const { payload: p, find } = payload({
            type: "301",
            to: {
                type: "reference",
                reference: { relationTo: "pages", value: { slug: "tickets" } },
            },
        });
        expect(await findRedirect(p, "/lift-tickets/")).toEqual({
            href: "/tickets",
            permanent: true,
        });
        expect(find).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { from: { equals: "/lift-tickets" } },
                overrideAccess: false,
            })
        );
    });

    it("ignores one to a page visitors can't see", async () => {
        const { payload: p } = payload({
            type: "301",
            to: {
                type: "reference",
                reference: { relationTo: "pages", value: 7 },
            },
        });
        expect(await findRedirect(p, "/old")).toBeUndefined();
    });

    it("can be temporary", async () => {
        const { payload: p } = payload({
            type: "302",
            to: { type: "custom", url: "https://store.resort.example" },
        });
        expect(await findRedirect(p, "/store")).toEqual({
            href: "https://store.resort.example",
            permanent: false,
        });
    });
});

describe("page metadata", () => {
    it("prefers the SEO fields, then the document's own", () => {
        const metadata = seoMetadata(context, {
            path: "/news/opening-day",
            title: "Opening day",
            description: "We open Friday.",
            image: { url: "/api/media/file/opening.jpg", alt: "Lift line" },
            meta: { description: "Opening day is Friday, Dec 4." },
            type: "article",
            publishedTime: "2026-11-30T15:00:00.000Z",
        });
        expect(metadata).toMatchObject({
            title: "Opening day",
            description: "Opening day is Friday, Dec 4.",
            alternates: {
                canonical: "https://www.resort.example/news/opening-day",
            },
            openGraph: {
                title: "Opening day",
                siteName: "Demo Mountain",
                type: "article",
                images: [
                    {
                        url: "https://www.resort.example/api/media/file/opening.jpg",
                        alt: "Lift line",
                    },
                ],
            },
            twitter: { card: "summary_large_image" },
        });
    });

    it("falls back to the site's sharing image and name", () => {
        const metadata = seoMetadata(context, { path: "/" });
        expect(metadata.title).toBeUndefined();
        expect(metadata.openGraph).toMatchObject({
            title: "Demo Mountain",
            url: "https://www.resort.example/",
            images: [
                {
                    url: "https://www.resort.example/api/media/file/share.jpg",
                    width: 1200,
                },
            ],
        });
    });

    it("uses a live photo when there's no uploaded image", () => {
        const metadata = seoMetadata(context, {
            path: "/amenities/lodge",
            imageUrl: "https://cdn.mtnmanager.com/lodge.jpg",
        });
        expect(metadata.openGraph?.images).toEqual([
            { url: "https://cdn.mtnmanager.com/lodge.jpg" },
        ]);
    });

    it("sets the site's address and title template", () => {
        const metadata = siteMetadata(context);
        expect(metadata.metadataBase?.toString()).toBe(
            "https://www.resort.example/"
        );
        expect(metadata.title).toEqual({
            default: "Demo Mountain",
            template: "%s · Demo Mountain",
        });
        expect(metadata.generator).toMatch(/^MtnCMS \d+\.\d+\.\d+/);
    });

    it("sets the favicon and home screen icon", () => {
        expect(siteMetadata(context).icons).toBeUndefined();
        const favicon = {
            url: "/api/media/file/icon.png",
            mimeType: "image/png",
        };
        expect(
            siteMetadata({ ...context, settings: { ...settings, favicon } })
                .icons
        ).toEqual({
            icon: "https://www.resort.example/api/media/file/icon.png",
            apple: "https://www.resort.example/api/media/file/icon.png",
        });
        expect(
            siteMetadata({
                ...context,
                settings: {
                    ...settings,
                    favicon,
                    appleTouchIcon: {
                        url: "/api/media/file/apple.png",
                        mimeType: "image/png",
                    },
                },
            }).icons
        ).toEqual({
            icon: "https://www.resort.example/api/media/file/icon.png",
            apple: "https://www.resort.example/api/media/file/apple.png",
        });
    });

    it("takes only a PNG as the home screen icon", () => {
        const svg = {
            url: "/api/media/file/icon.svg",
            mimeType: "image/svg+xml",
        };
        expect(
            siteMetadata({
                ...context,
                settings: { ...settings, favicon: svg },
            }).icons
        ).toEqual({
            icon: "https://www.resort.example/api/media/file/icon.svg",
        });
        const png = { url: "/api/media/file/icon.png", mimeType: "image/png" };
        expect(
            siteIcon(
                {
                    settings: {
                        ...settings,
                        favicon: png,
                        appleTouchIcon: svg,
                    },
                },
                "apple"
            )
        ).toBe(png);
        expect(
            siteIcon({ settings: { ...settings, favicon: svg } }, "apple")
        ).toBeUndefined();
    });

    it("serves an icon's file as it was uploaded, kept a day", async () => {
        const file = new Response("icon bytes", {
            headers: {
                "content-type": "application/octet-stream",
                "content-length": "999",
                etag: '"abc"',
            },
        });
        const response = siteIconResponse("image/x-icon", file);
        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toBe("image/x-icon");
        expect(response.headers.get("cache-control")).toBe(
            SITE_ICON_CACHE_CONTROL
        );
        expect(response.headers.get("etag")).toBe('"abc"');
        expect(response.headers.get("content-length")).toBeNull();
        expect(response.headers.get("content-security-policy")).toBeNull();
        expect(await response.text()).toBe("icon bytes");

        const svg = siteIconResponse("image/svg+xml", new Response("<svg/>"));
        expect(svg.headers.get("content-security-policy")).toContain(
            "script-src 'none'"
        );
    });

    it("keeps an icon that's gone an hour, one that can't be read nowhere", () => {
        const gone = siteIconResponse(
            "image/png",
            new Response("nope", { status: 404 })
        );
        expect(gone.status).toBe(404);
        expect(gone.headers.get("cache-control")).toBe(
            MISSING_ICON_CACHE_CONTROL
        );
        expect(missingIconResponse().headers.get("cache-control")).toBe(
            MISSING_ICON_CACHE_CONTROL
        );
        const failed = siteIconResponse(
            "image/png",
            new Response("nope", { status: 500 })
        );
        expect(failed.status).toBe(502);
        expect(failed.headers.get("cache-control")).toBe("no-store");
    });
    it("adds Google's and Bing's verification tags", () => {
        expect(siteMetadata(context).verification).toBeUndefined();
        expect(
            siteMetadata({
                ...context,
                settings: {
                    ...settings,
                    googleSiteVerification: "abcDEF123_-xyz",
                    bingSiteVerification: "0123456789ABCDEF0123456789ABCDEF",
                },
            }).verification
        ).toEqual({
            google: "abcDEF123_-xyz",
            other: { "msvalidate.01": "0123456789ABCDEF0123456789ABCDEF" },
        });
    });

    it("offers the resort's app on phones", () => {
        const metadata = siteMetadata(context);
        expect(metadata.itunes).toBeUndefined();
        expect(metadata.other).toBeUndefined();
        const withApps = siteMetadata({
            ...context,
            settings: {
                ...settings,
                apps: {
                    appStore:
                        "https://apps.apple.com/us/app/demo-mountain/id1234567890",
                    googlePlay:
                        "https://play.google.com/store/apps/details?id=com.example.resort&hl=en",
                },
            },
        });
        expect(withApps.itunes).toEqual({ appId: "1234567890" });
        expect(withApps.other).toEqual({
            "google-play-app": "app-id=com.example.resort",
        });
    });

    it("leaves out a verification code that isn't one", () => {
        expect(
            siteMetadata({
                ...context,
                settings: {
                    ...settings,
                    googleSiteVerification: '"><script>x()</script>',
                },
            }).verification
        ).toBeUndefined();
    });
});

describe("structured data", () => {
    it("builds a postal address from Site settings", () => {
        expect(postalAddress(settings.contact)).toEqual({
            "@type": "PostalAddress",
            streetAddress: "1200 Summit Peak Rd",
            addressLocality: "Snowfield",
            addressRegion: "MT",
            postalCode: "59000",
            addressCountry: "US",
        });
        expect(postalAddress({ phone: "406-555-0100" })).toBeUndefined();
    });

    it("turns MtnManager schedules into opening hours", () => {
        const schedule = toOpeningSchedule(
            ScheduleFromJSON({
                days_string: "Saturday & Sunday",
                days_of_week: ["Saturday", "Sunday"],
                time_string: "9:00 AM to 4:00 PM",
                opens_at: "09:00",
                closes_at: "16:00",
                in_effect: true,
                effective_string: "December 1, 2026 to April 12, 2027",
                effective_from: "2026-12-01",
                effective_to: "2027-04-12",
            })
        );
        expect(openingHours([schedule])).toEqual([
            {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Saturday", "Sunday"],
                opens: "09:00",
                closes: "16:00",
                validFrom: "2026-12-01",
                validThrough: "2027-04-12",
            },
        ]);
    });

    it("links the resort to its social media accounts", async () => {
        const resort = await resortJsonLd({
            ...context,
            settings: {
                ...settings,
                social: [
                    {
                        platform: "instagram",
                        url: "https://instagram.com/demo",
                    },
                    { platform: "facebook", url: " " },
                ],
            },
            source: { capabilities: [] } as never,
            data: {} as never,
        });
        expect(resort).toMatchObject({
            "@type": "SkiResort",
            "@id": "https://www.resort.example/#resort",
            sameAs: ["https://instagram.com/demo"],
        });
        expect(
            (
                await resortJsonLd({
                    ...context,
                    source: { capabilities: [] } as never,
                    data: {} as never,
                })
            ).sameAs
        ).toBeUndefined();
    });

    it("describes a news article, by its author or else the resort", () => {
        const article = {
            id: 1,
            title: "Opening day",
            slug: "opening-day",
            publishedAt: "2026-11-20T14:00:00.000Z",
            updatedAt: "2026-11-21T09:00:00.000Z",
            author: "Sam Rivera",
            excerpt: "Lifts spin Saturday.",
            image: { url: "/api/images/file/opening.jpg" },
        };
        expect(
            newsArticleJsonLd(article, { ...context, language: "en" })
        ).toMatchObject({
            "@type": "NewsArticle",
            headline: "Opening day",
            url: "https://www.resort.example/news/opening-day",
            datePublished: "2026-11-20T14:00:00.000Z",
            dateModified: "2026-11-21T09:00:00.000Z",
            description: "Lifts spin Saturday.",
            image: ["https://www.resort.example/api/images/file/opening.jpg"],
            inLanguage: "en",
            author: { "@type": "Person", name: "Sam Rivera" },
            publisher: { name: "Demo Mountain" },
        });
        const unsigned = newsArticleJsonLd(
            {
                ...article,
                author: null,
                updatedAt: "2026-11-19T09:00:00.000Z",
            },
            { ...context, language: "en" }
        );
        expect(unsigned.author).toMatchObject({
            "@type": "Organization",
            name: "Demo Mountain",
        });
        expect(unsigned.dateModified).toBeUndefined();
    });

    it("describes an amenity as its kind of place at the resort", () => {
        const schedule = toOpeningSchedule(
            ScheduleFromJSON({
                days_string: "Daily",
                days_of_week: ["Monday", "Tuesday"],
                time_string: "11:00 AM to 3:00 PM",
                opens_at: "11:00",
                closes_at: "15:00",
                in_effect: true,
                effective_string: "December 1, 2026 to April 12, 2027",
                effective_from: "2026-12-01",
                effective_to: "2027-04-12",
            })
        );
        const doc = {
            id: 1,
            title: "Summit Grill",
            slug: "summit-grill",
            amenity: "a",
        };
        const amenity = {
            id: "a",
            name: "Summit Grill",
            slug: "summit-grill",
            category: "restaurant",
            description: "Burgers at the top.",
            imageUrls: ["https://cdn.example/grill.jpg"],
            logoUrl: "https://cdn.example/grill-logo.png",
            hasHours: true,
            schedules: [{ ...schedule, inEffect: true }],
        };
        expect(amenityJsonLd(doc, amenity, context)).toMatchObject({
            "@type": "Restaurant",
            name: "Summit Grill",
            url: "https://www.resort.example/amenities/summit-grill",
            description: "Burgers at the top.",
            image: ["https://cdn.example/grill.jpg"],
            logo: "https://cdn.example/grill-logo.png",
            address: { addressLocality: "Snowfield" },
            openingHoursSpecification: [{ opens: "11:00", closes: "15:00" }],
            containedInPlace: {
                "@type": "SkiResort",
                "@id": "https://www.resort.example/#resort",
            },
        });
        const lockers = amenityJsonLd(
            doc,
            { ...amenity, category: "lockers", hasHours: false },
            context
        );
        expect(lockers["@type"]).toBe("Place");
        expect(lockers.openingHoursSpecification).toBeUndefined();
        expect(amenityJsonLd(doc, undefined, context).logo).toBeUndefined();
        expect(amenityJsonLd(doc, undefined, context)["@type"]).toBe("Place");
    });

    it("describes an all-day event in the resort's dates", () => {
        const event = eventJsonLd(
            {
                id: 1,
                title: "Rail jam",
                slug: "rail-jam",
                startsAt: "2027-01-17T07:00:00.000Z",
                endsAt: "2027-01-18T06:59:00.000Z",
                allDay: true,
                amenity: {
                    id: 2,
                    title: "Base lodge",
                    slug: "base-lodge",
                    amenity: "a",
                },
            },
            context
        );
        expect(event).toMatchObject({
            "@type": "Event",
            startDate: "2027-01-17",
            endDate: "2027-01-17",
            url: "https://www.resort.example/events/rail-jam",
            location: {
                name: "Base lodge",
                url: "https://www.resort.example/amenities/base-lodge",
                address: { addressLocality: "Snowfield" },
            },
            organizer: {
                name: "Demo Mountain",
                logo: "https://www.resort.example/api/media/file/logo.png",
            },
        });
    });

    const content = {
        root: {
            type: "root",
            version: 1,
            direction: null,
            format: "",
            indent: 0,
            children: [
                {
                    type: "paragraph",
                    version: 1,
                    direction: null,
                    format: "",
                    indent: 0,
                    textFormat: 0,
                    children: [
                        {
                            type: "text",
                            version: 1,
                            text: "Run the lifts. ",
                            format: 0,
                            detail: 0,
                            mode: "normal",
                            style: "",
                        },
                        {
                            type: "link",
                            version: 3,
                            direction: null,
                            format: "",
                            indent: 0,
                            fields: {
                                linkType: "custom",
                                url: "https://x.com",
                            },
                            children: [
                                {
                                    type: "text",
                                    version: 1,
                                    text: "See perks",
                                    format: 0,
                                    detail: 0,
                                    mode: "normal",
                                    style: "",
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    } as unknown as SerializedEditorState;

    const job = {
        id: 1,
        title: "Lift operator",
        slug: "lift-operator",
        employmentType: "seasonal",
        closesAt: "2026-11-15T12:00:00.000Z",
        createdAt: "2026-10-01T16:00:00.000Z",
        content,
    };

    it("posts an open job for Google for Jobs", () => {
        expect(
            jobPostingJsonLd(job, context, new Date("2026-11-15T20:00:00Z"))
        ).toMatchObject({
            "@type": "JobPosting",
            title: "Lift operator",
            description: "<p>Run the lifts. See perks</p>",
            datePosted: "2026-10-01",
            validThrough: "2026-11-15T23:59:59-07:00",
            employmentType: "TEMPORARY",
            hiringOrganization: { name: "Demo Mountain" },
            jobLocation: { address: { addressCountry: "US" } },
        });
    });

    it("leaves a closed job out", () => {
        expect(
            jobPostingJsonLd(job, context, new Date("2026-11-16T08:00:00Z"))
        ).toBeUndefined();
    });

    it("ends a day with the zone's offset on that date", () => {
        expect(endOfDay("2026-07-04T18:00:00Z", "America/Denver")).toBe(
            "2026-07-04T23:59:59-06:00"
        );
        expect(endOfDay("2026-07-04T18:00:00Z", "UTC")).toBe(
            "2026-07-04T23:59:59+00:00"
        );
    });
});
