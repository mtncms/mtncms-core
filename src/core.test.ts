import type { MtnManagerApi } from "@mtnmanager/sdk";
import type { Field, Payload, SelectField } from "payload";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { translator } from "./i18n/index.ts";

import { createFonts, fontTypeFromExtension } from "./collections/fonts.ts";
import { createPages, pageSlugField } from "./collections/pages.ts";
import { createSettings } from "./collections/settings.ts";
import type { FullReport } from "@mtnmanager/sdk";
import {
    mtnManager,
    mtnManagerData,
    toConditions,
    toPowderAlerts,
    toResortInfo,
} from "./mtnmanager/source.ts";
import { resolveLocale, resolveOptions } from "./options.ts";
import { developmentSecret } from "./config.ts";
import {
    bestSnowfallPeriod,
    conditionsSummary,
    hoursTodayText,
} from "./render/conditions.ts";
import { weatherIcon } from "./render/icons.tsx";
import { unitsScript } from "./render/units.ts";
import { formatDay } from "./render/format.ts";
import {
    contrastWarnings,
    DEFAULT_COLORS,
    DEFAULT_DARK_COLORS,
    accentFillOn,
    accentOn,
    contrast,
    holdsWhiteText,
} from "./render/color.ts";
import {
    BODY_FONT_ADJUST,
    HEADING_FONT_ADJUST,
    HEADING_FONTS,
} from "./render/fonts.ts";
import { readableOn, themeCss } from "./render/context.ts";
import { colorScheme } from "./render/darkTheme.ts";
import {
    cardToneOf,
    itemColors,
    toneOf as toneOfBlock,
} from "./fields/tone.ts";
import {
    pagePath,
    revalidateContent,
    revalidatePage,
    revalidateSite,
    SKIP_REVALIDATE,
} from "./revalidate.ts";
import {
    linkedPagesFirst,
    starterNewsArticle,
    starterNavigation,
    titleCase,
    starterPages,
    type StarterSiteData,
} from "./seed.ts";
import { SAMPLE_HERO_WEBP } from "./assets/sampleHero.ts";
import { fullReport, weather } from "./test/fixtures.ts";

import { resolveBlocks } from "./test/blocks.ts";
const en = translator("en-US");

function conditionsFromReport(
    report: FullReport,
    metrics: Parameters<typeof conditionsSummary>[1]
) {
    return conditionsSummary(toConditions(report, weather()), metrics, en);
}

function starterData(
    report: FullReport,
    extra: Partial<StarterSiteData> = {}
): StarterSiteData {
    return {
        resort: toResortInfo(report),
        trailMaps: [],
        webcams: [],
        terrainParks: [],
        amenities: [],
        powderAlerts: true,
        ...extra,
    };
}

describe("resolveOptions", () => {
    it("normalizes the slug and fills defaults", () => {
        const options = resolveOptions({ resort: " Demo " });
        expect(options).toMatchObject({
            resort: "demo",
            imageCollection: "images",
            seed: false,
            locale: "en",
        });
        expect(options.dataSource.name).toBe("MtnManager");
    });

    it("canonicalizes the locale", () => {
        expect(
            resolveOptions({ resort: "demo", locale: " fr-ca " }).locale
        ).toBe("fr-CA");
        expect(() =>
            resolveOptions({ resort: "demo", locale: "fr_CA!" })
        ).toThrow(/not a language tag/);
    });

    it.each(["", "demo.mtnmanager.com", "-demo", "de mo"])(
        "rejects %j",
        (slug) => {
            expect(() => resolveOptions({ resort: slug })).toThrow(
                /not a valid resort slug/
            );
        }
    );
});

describe("developmentSecret", () => {
    it("is random, and kept for the next run", () => {
        const file = path.join(
            mkdtempSync(path.join(tmpdir(), "mtncms-")),
            ".mtncms-dev-secret"
        );
        const secret = developmentSecret(file);
        expect(secret).toMatch(/^[0-9a-f]{64}$/);
        expect(developmentSecret(file)).toBe(secret);
        expect(statSync(file).mode & 0o777).toBe(0o600);

        const other = path.join(
            mkdtempSync(path.join(tmpdir(), "mtncms-")),
            ".mtncms-dev-secret"
        );
        expect(developmentSecret(other)).not.toBe(secret);
    });
});

describe("resolveLocale", () => {
    const payload = {
        config: {
            custom: {
                mtncms: resolveOptions({ resort: "demo", locale: "fr" }),
            },
        },
    } as unknown as Payload;

    it("uses the request's locale when it has one", () => {
        expect(resolveLocale({ payload, locale: "de-CH" })).toBe("de-CH");
    });

    it.each([undefined, null, "all"])(
        "falls back to the site's for %j",
        (locale) => {
            expect(resolveLocale({ payload, locale })).toBe("fr");
        }
    );
});

describe("MtnManager trail maps", () => {
    const api = {
        getTrailMaps: async () => [
            {
                uuid: "94302c6d",
                name: "Winter",
                hostedUrl: "https://maps.example.com/trail-map/94302c6d",
            },
        ],
    } as unknown as MtnManagerApi;

    it("embeds the URL the API returns, in the page's language", async () => {
        const url = async (locale?: string) =>
            (
                await mtnManagerData(
                    api,
                    "https://demo.mtnmanager.com",
                    locale
                ).getTrailMaps()
            )[0]?.url;
        expect(await url()).toBe("https://maps.example.com/trail-map/94302c6d");
        expect(await url("fr-CA")).toBe(
            "https://maps.example.com/trail-map/94302c6d?language=fr-CA"
        );
    });
});

describe("MtnManager's full report", () => {
    it("is fetched once per connection, and again after a failure", async () => {
        const getFullReport = vi
            .fn()
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValue(fullReport());
        const data = mtnManagerData(
            {
                getFullReport,
                getWeather: vi.fn().mockResolvedValue(weather()),
            } as unknown as MtnManagerApi,
            "https://demo.mtnmanager.com"
        );
        await expect(data.getResort()).rejects.toThrow("offline");
        await Promise.all([
            data.getResort(),
            data.getConditions(),
            data.getLifts(),
            data.getPowderAlerts(),
        ]);
        expect(getFullReport).toHaveBeenCalledTimes(2);
    });

    it("takes the weather from its own endpoint, once per connection", async () => {
        const getWeather = vi.fn().mockResolvedValue(weather());
        const data = mtnManagerData(
            {
                getFullReport: vi.fn().mockResolvedValue(fullReport()),
                getWeather,
            } as unknown as MtnManagerApi,
            "https://demo.mtnmanager.com"
        );
        const [conditions, report] = await Promise.all([
            data.getConditions({ weather: true }),
            data.getWeather(),
        ]);
        expect(conditions.weather?.temperatureC).toBe(-4.6);
        expect(report?.current.temperatureC).toBe(-4.6);
        expect(getWeather).toHaveBeenCalledTimes(1);
    });

    it("leaves the weather out of the conditions unless it's asked for", async () => {
        const getWeather = vi.fn().mockResolvedValue(weather());
        const data = mtnManagerData(
            {
                getFullReport: vi.fn().mockResolvedValue(fullReport()),
                getWeather,
            } as unknown as MtnManagerApi,
            "https://demo.mtnmanager.com"
        );
        const conditions = await data.getConditions();
        expect(conditions.weather).toBeNull();
        expect(getWeather).not.toHaveBeenCalled();
    });

    it("shows the conditions without the weather when it fails", async () => {
        const data = mtnManagerData(
            {
                getFullReport: vi.fn().mockResolvedValue(fullReport()),
                getWeather: vi.fn().mockRejectedValue(new Error("offline")),
            } as unknown as MtnManagerApi,
            "https://demo.mtnmanager.com"
        );
        const conditions = await data.getConditions({ weather: true });
        expect(conditions.weather).toBeNull();
        expect(conditions.lifts).toMatchObject({ open: 9, total: 11 });
        await expect(data.getWeather()).rejects.toThrow("offline");
    });
});

describe("unitsScript", () => {
    function run(stored: string | null | Error) {
        const attributes: Record<string, string> = {};
        const globals = {
            localStorage: {
                getItem: () => {
                    if (stored instanceof Error) throw stored;
                    return stored;
                },
            },
            document: {
                documentElement: {
                    setAttribute: (name: string, value: string) => {
                        attributes[name] = value;
                    },
                },
            },
        };
        new Function(...Object.keys(globals), unitsScript())(
            ...Object.values(globals)
        );
        return attributes["data-mtn-units"];
    }

    it("applies the visitor's stored choice", () => {
        expect(run("imperial")).toBe("imperial");
    });

    it("leaves the resort's units for missing, unknown or blocked choices", () => {
        expect(run(null)).toBeUndefined();
        expect(run("kelvin")).toBeUndefined();
        expect(run(new Error("storage blocked"))).toBeUndefined();
    });
});

describe("conditionsFromReport", () => {
    it("shows winter metrics in the editor's order, in metric units", () => {
        const { closedForSeason, items } = conditionsFromReport(fullReport(), [
            "status",
            "lifts",
            "runs",
            "snow24h",
            "snow7d",
            "baseDepth",
            "temperature",
        ]);
        expect(closedForSeason).toBe(false);
        expect(items.map(({ metric, value }) => [metric, value])).toEqual([
            ["status", "9:00 AM – 4:00 PM"],
            ["lifts", "9/11"],
            ["runs", "51/62"],
            ["snow24h", "12cm"],
            ["snow7d", "35cm"],
            ["baseDepth", "142cm"],
            ["temperature", "-5°C"],
        ]);
    });

    it("uses the resort's imperial units", () => {
        const { items } = conditionsFromReport(
            fullReport({ unitPreference: "imperial" }),
            ["snow24h", "temperature"]
        );
        expect(items.map((item) => item.value)).toEqual(['5"', "23°F"]);
    });

    it("picks the best snowfall window", () => {
        const { items } = conditionsFromReport(fullReport(), [
            "snowBest",
            "runs",
        ]);
        expect(items).toEqual([
            { metric: "snowBest", label: "24 hours", value: "12cm" },
            { metric: "runs", label: "Runs", value: "51/62" },
        ]);
    });

    it("shows a snowfall window once", () => {
        const values = (metrics: Parameters<typeof conditionsSummary>[1]) =>
            conditionsFromReport(fullReport(), metrics).items.map((item) => [
                item.metric,
                item.value,
            ]);
        // Recent snow picks 24 hours, which the first of the two stands for.
        expect(values(["snowBest", "snow24h", "snow48h"])).toEqual([
            ["snowBest", "12cm"],
            ["snow48h", "20cm"],
        ]);
        expect(values(["snow24h", "snowBest", "baseDepth"])).toEqual([
            ["snow24h", "12cm"],
            ["baseDepth", "142cm"],
        ]);
    });

    it("counts groomed runs in winter only", () => {
        const groomed = (season?: "summer") =>
            conditionsSummary(
                toConditions(fullReport(season ? { season } : {})),
                ["groomed"],
                en
            ).items;
        expect(groomed()).toEqual([
            { metric: "groomed", label: "Groomed", value: "19" },
        ]);
        expect(groomed("summer")).toEqual([]);
    });

    it("dates the seasons either side of the off-season", () => {
        const conditions = toConditions(
            fullReport({
                season: "closed",
                previousSeason: {
                    season_type: "winter",
                    starts_on: "2025-11-20",
                    ends_on: "2026-04-30",
                },
            })
        );
        expect(conditions.previousSeason).toEqual({
            season: "winter",
            startsOn: "2025-11-20",
            endsOn: "2026-04-30",
        });
        expect(conditions.nextSeason).toBeNull();
    });

    it("reaches past 24 hours for snow only when none fell today", () => {
        const totals = {
            overnight: 0,
            last24h: 0,
            last48h: 0,
            last7days: 0,
            seasonTotal: 300,
        };
        expect(bestSnowfallPeriod(totals)).toBe("last24h");
        expect(bestSnowfallPeriod({ ...totals, last7days: 9 })).toBe(
            "last7days"
        );
        expect(
            bestSnowfallPeriod({ ...totals, last48h: 4, last7days: 9 })
        ).toBe("last48h");
    });

    it("maps the weather to its icon", () => {
        expect(toConditions(fullReport(), weather()).weather?.condition).toBe(
            "Snow"
        );
        expect(weatherIcon("Snow")).toBe("snow");
        expect(weatherIcon("PartlyCloudy")).toBe("cloudSun");
        expect(weatherIcon("SomethingNew")).toBe("cloud");
        expect(weatherIcon(null)).toBe("thermometer");
    });

    it("swaps runs for summer trails and drops snow in summer", () => {
        const { items } = conditionsFromReport(
            fullReport({ season: "summer" }),
            ["lifts", "runs", "snow24h", "baseDepth"]
        );
        expect(items.map((item) => item.metric)).toEqual([
            "lifts",
            "summerTrails",
        ]);
    });

    it("shows today's hours, not whether the resort is open right now", () => {
        const closedToday = fullReport({
            status: "open",
            opensAt: null,
            closesAt: null,
        });
        expect(
            conditionsFromReport(closedToday, ["status"]).items[0]?.value
        ).toBe("Closed");
        expect(hoursTodayText(toConditions(closedToday), en)).toBe(
            "Closed today"
        );
        expect(
            hoursTodayText(
                toConditions(
                    fullReport({ status: "closed", opensAt: "08:30" })
                ),
                en
            )
        ).toBe("8:30 AM – 4:00 PM");
    });

    it("writes calendar days in the locale's form", () => {
        expect(formatDay("2099-01-04", "en-US")).toBe("Sun, Jan 4");
        expect(formatDay("2099-01-04", "fr")).toBe("dim. 4 janv.");
    });

    it("writes depths with thousands separators", () => {
        const report = fullReport();
        report.snow[0]!.snowfallCm.seasonTotal = 1063.2;
        expect(
            conditionsFromReport(report, ["snowSeason"]).items[0]?.value
        ).toBe("1,063cm");
    });

    it("leaves out summer trails when the resort has none", () => {
        const { items } = conditionsFromReport(
            fullReport({
                season: "summer",
                summerTrails: { open: 0, total: 0 },
            }),
            ["lifts", "runs"]
        );
        expect(items.map((item) => item.metric)).toEqual(["lifts"]);
    });

    it("falls back to the first area's snow, as the app does", () => {
        const area = (uuid: string, order: number, overnight: number) => ({
            uuid: `snow-${uuid}`,
            area_uuid: uuid,
            area_name: uuid,
            area_display_order: order,
            base_depth_cm: null,
            base_depth_in: null,
            snowfall_cm: {
                overnight,
                last_24h: 0,
                last_48h: 0,
                last_7days: 0,
                season_total: 0,
            },
            snowfall_in: {
                overnight: 0,
                last_24h: 0,
                last_48h: 0,
                last_7days: 0,
                season_total: 0,
            },
            reported_at: "2026-10-06T06:00:00Z",
        });
        const report = fullReport({
            snow: [area("upper", 2, 30), area("lower", 1, 10)],
        });
        expect(
            conditionsFromReport(report, ["snowOvernight"]).items[0]?.value
        ).toBe("10cm");
    });

    it("reports a closed season instead of zeros", () => {
        expect(
            conditionsFromReport(fullReport({ season: "closed" }), ["lifts"])
        ).toEqual({ closedForSeason: true, items: [] });
    });
});

describe("toResortInfo", () => {
    it("passes on the region, for European trail signs", () => {
        expect(toResortInfo(fullReport({ region: "eu" })).region).toBe("eu");
        expect(toResortInfo(fullReport()).region).toBe("na");
    });
});

describe("MtnManager powder alerts", () => {
    it("signs guests up on the resort's API, when it offers text alerts", () => {
        expect(
            toPowderAlerts(fullReport(), "https://demo.mtnmanager.com")
        ).toEqual({
            offered: true,
            signupUrl:
                "https://demo.mtnmanager.com/api/notifications/v1/text/powder/signup",
            privacyPolicyUrl: "https://demo.mtnmanager.com/privacy",
        });
    });

    it("offers none with only push alerts, none at all, or no privacy policy", () => {
        for (const powderAlerts of [
            { text: false, push: true, privacy_policy_url: "https://x.test/p" },
            { text: false, push: false, privacy_policy_url: null },
            { text: true, push: false, privacy_policy_url: null },
            { text: true, push: false },
        ]) {
            expect(
                toPowderAlerts(
                    fullReport({ powderAlerts }),
                    "https://demo.mtnmanager.com"
                ).offered
            ).toBe(false);
        }
    });
});

describe("MtnManager entity lists", () => {
    const report = fullReport();
    const { listEntities } = mtnManagerData(
        {
            getLifts: async () => report.lifts,
            getRuns: async () => report.runs,
            getSummerTrails: async () => report.summerTrails,
        } as unknown as MtnManagerApi,
        "https://demo.mtnmanager.com"
    );

    it("lists entities as picker options", async () => {
        expect(await listEntities("lift")).toEqual([
            {
                value: "6d17b597-0000-0000-0000-000000000001",
                label: "Village Gondola",
            },
            {
                value: "6d17b597-0000-0000-0000-000000000002",
                label: "Summit Express",
            },
        ]);
    });

    it("derives areas from lifts and runs, once each, in display order", async () => {
        expect(await listEntities("area")).toEqual([
            { value: "area-lower", label: "Lower Mountain" },
            { value: "area-upper", label: "Upper Mountain" },
        ]);
    });
});

describe("starterPages", () => {
    it("creates the core pages and skips ones without data", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        expect(pages.map((page) => [page.slug, page.draft ?? false])).toEqual([
            ["home", false],
            ["mountain-report", false],
            // Published for editors to finish, without the resort's maps or
            // webcams.
            ["trail-map", false],
            ["webcams", false],
            ["hours", false],
            ["safety", false],
            ["tickets-passes", false],
            ["lessons-rentals", false],
            ["getting-here", false],
            ["events", false],
            ["news", false],
            ["powder-alerts", false],
            ["jobs", false],
        ]);
        // Four quick links on the home page.
        const tiles = pages[0].layout[1] as { items: { page: string }[] };
        expect(tiles.items.map((item) => item.page)).toEqual([
            "tickets-passes",
            "hours",
            "trail-map",
            "lessons-rentals",
        ]);
        expect(pages[0].layout[0]).toMatchObject({
            blockType: "hero",
            heading: "Demo Mountain",
        });
        expect(pages[0].layout[0]).not.toHaveProperty("image");
    });

    it("opens every page but the home page with a page header", () => {
        for (const pages of [
            starterPages(mtnManager(), starterData(fullReport())),
            starterPages(
                mtnManager(),
                starterData(fullReport(), {
                    trailMaps: [{ id: "map-1", name: "Winter" }],
                })
            ),
        ]) {
            for (const page of pages.slice(1)) {
                expect(page.layout[0], page.slug).toMatchObject({
                    blockType: "pageHeader",
                    heading: page.title,
                });
            }
        }
    });

    it("gives the home page's hero the sample photo", () => {
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), { heroImage: 7 })
        );
        expect(pages[0].layout[0]).toMatchObject({
            blockType: "hero",
            image: 7,
        });
    });

    it("adds trail map and webcam pages when the resort has them", () => {
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), {
                webcams: [{ id: "cam-1", name: "Summit", imageUrl: "" }],
                trailMaps: [
                    { id: "map-1", name: "Winter" },
                    { id: "map-2", name: "Summer" },
                ],
            })
        );
        const trailMap = pages.find((page) => page.slug === "trail-map");
        expect(trailMap?.title).toBe("Trail Maps");
        expect(trailMap?.layout).toEqual([
            expect.objectContaining({
                blockType: "pageHeader",
                heading: "Trail Maps",
            }),
            { blockType: "mtnTrailMap", trailMap: "map-1" },
            { blockType: "mtnTrailMap", trailMap: "map-2" },
        ]);
        expect(pages.find((page) => page.slug === "webcams")?.layout).toEqual([
            expect.objectContaining({ blockType: "pageHeader" }),
            { blockType: "mtnWebcam" },
        ]);
    });

    it("adds a terrain parks page when the resort has parks, in the header in winter only", () => {
        const park = {
            id: "park-1",
            name: "Jib Park",
            status: "open",
            conditionNotes: "",
            features: [],
        };
        expect(
            starterPages(mtnManager(), starterData(fullReport())).some(
                (page) => page.slug === "terrain-parks"
            )
        ).toBe(false);

        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), { terrainParks: [park] })
        );
        expect(pages.find((page) => page.slug === "terrain-parks")).toEqual({
            title: "Terrain Parks",
            slug: "terrain-parks",
            layout: [
                expect.objectContaining({
                    blockType: "pageHeader",
                    heading: "Terrain Parks",
                }),
                {
                    blockType: "mtnHighlights",
                    kind: "terrain_park",
                    items: [{ entity: "park-1" }],
                },
            ],
        });

        const ids = new Map(pages.map((page, index) => [page.slug, index]));
        const { header, footer } = starterNavigation(pages, ids);
        const parksLink = (menu: Record<string, unknown> | undefined) =>
            (menu?.children as Record<string, unknown>[]).find(
                (child) => child.label === "Terrain Parks"
            );
        expect(
            (header[0].children as { label: string }[]).map(
                (child) => child.label
            )
        ).toEqual([
            "Mountain Report",
            "Webcams",
            "Trail Map",
            "Hours of Operation",
            "Terrain Parks",
            "Safety",
        ]);
        expect(parksLink(header[0])).toMatchObject({ showIn: "winter" });
        // The footer has no seasons.
        expect(parksLink(footer[0])).not.toHaveProperty("showIn");
        expect(
            (header[0].children as Record<string, unknown>[]).filter(
                (child) => "showIn" in child
            )
        ).toHaveLength(1);
    });

    it("links the conditions card and snow report to the webcams, even without any yet", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        const link = { webcamsLink: { label: "Webcams", page: "webcams" } };
        expect(pages[0].layout[0]).toMatchObject(link);
        expect(
            pages
                .find((page) => page.slug === "mountain-report")
                ?.layout.find((block) => block.blockType === "mtnSnowReport")
        ).toMatchObject(link);
    });

    it("links the snow report's terrain parks heading to the parks page", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        expect(
            pages
                .find((page) => page.slug === "mountain-report")
                ?.layout.find((block) => block.blockType === "mtnSnowReport")
        ).toMatchObject({
            parksLink: { page: "terrain-parks" },
        });
    });

    it("ends the conditions page with the powder alerts sign-up, when the resort has them", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        const conditions = pages.find(
            (page) => page.slug === "mountain-report"
        );
        expect(conditions?.layout.at(-1)).toMatchObject({
            blockType: "mtnPowderAlerts",
            heading: "Never Miss a Powder Day",
        });
        expect(pages.some((page) => page.slug === "powder-alerts")).toBe(true);
    });

    it("leaves out powder alerts when the resort doesn't offer text alerts", () => {
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), { powderAlerts: false })
        );
        expect(pages.some((page) => page.slug === "powder-alerts")).toBe(false);
        expect(
            pages.find((page) => page.slug === "mountain-report")?.layout.at(-1)
        ).toMatchObject({ blockType: "mtnSnowReport" });
    });

    it("leaves the powder alerts sign-up off the home page", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        expect(
            pages[0].layout.some(
                (block) =>
                    block.blockType === "cards" ||
                    block.blockType === "mtnPowderAlerts"
            )
        ).toBe(false);
    });

    it("gives inner pages a heading on the nav color, without a subheading", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        for (const page of pages.slice(1)) {
            expect(page.layout[0]).toEqual({
                blockType: "pageHeader",
                tone: "header",
                heading: page.title,
            });
        }
    });

    it("creates pages after the pages they link to", () => {
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), {
                webcams: [{ id: "cam-1", name: "Summit", imageUrl: "" }],
            })
        );
        const order = linkedPagesFirst(pages).map((page) => page.slug);
        expect(order).toHaveLength(pages.length);
        expect(order.indexOf("webcams")).toBeLessThan(
            order.indexOf("mountain-report")
        );
        expect(order.indexOf("mountain-report")).toBeLessThan(
            order.indexOf("home")
        );
        expect(order.at(-1)).toBe("home");
    });

    it("organizes the navigation into menus, leaving out missing pages", () => {
        const pages = starterPages(mtnManager(), starterData(fullReport()));
        const ids = new Map(pages.map((page, index) => [page.slug, index]));
        const navigation = starterNavigation(pages, ids);
        const outline = (items: Record<string, unknown>[]) =>
            items.map((item) =>
                item.type === "menu"
                    ? [
                          item.label,
                          (item.children as { label: string }[]).map(
                              (child) => child.label
                          ),
                      ]
                    : item.label
            );
        expect(outline(navigation.header)).toEqual([
            [
                "The Mountain",
                [
                    "Mountain Report",
                    "Webcams",
                    "Trail Map",
                    "Hours of Operation",
                    "Safety",
                ],
            ],
            "Tickets & Passes",
            "Lessons & Rentals",
            ["Plan Your Visit", ["Events", "News", "Getting Here"]],
        ]);
        expect(navigation.cta).toMatchObject({
            label: "Tickets",
            reference: {
                relationTo: "pages",
                value: ids.get("tickets-passes"),
            },
        });
        expect(outline(navigation.footer)).toEqual([
            [
                "The Mountain",
                [
                    "Mountain Report",
                    "Webcams",
                    "Trail Map",
                    "Hours of Operation",
                    "Safety",
                ],
            ],
            [
                "Plan Your Visit",
                [
                    "Tickets & Passes",
                    "Lessons & Rentals",
                    "Events",
                    "News",
                    "Getting Here",
                ],
            ],
            ["More", ["Powder Alerts", "Jobs"]],
        ]);
    });

    it("lists amenities by kind, linking straight to a kind's only amenity", () => {
        // One restaurant still has a dining page.
        expect(
            starterPages(
                mtnManager(),
                starterData(fullReport(), {
                    amenities: [
                        {
                            id: 1,
                            title: "Summit Grill",
                            category: "restaurant",
                        },
                    ],
                })
            ).some((page) => page.slug === "dining")
        ).toBe(true);

        const amenities = [
            { id: 1, title: "Summit Grill", category: "restaurant" },
            { id: 2, title: "Java Cafe", category: "coffee" },
            { id: 3, title: "The Inn at Base Camp", category: "hotel" },
            // Day lodges and other amenities have no page.
            { id: 4, title: "Summit Lodge", category: "lodge" },
            { id: 5, title: "Ski Patrol", category: "other" },
        ];
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), { amenities })
        );
        expect(pages.find((page) => page.slug === "dining")).toMatchObject({
            title: "Dining",
            layout: [
                expect.objectContaining({ blockType: "pageHeader" }),
                {
                    blockType: "amenitiesDirectory",
                    categories: ["restaurant", "coffee", "bar"],
                },
            ],
        });
        // One hotel and no shops: no lodging or retail page.
        expect(
            pages.filter((page) => ["lodging", "retail"].includes(page.slug))
        ).toEqual([]);

        const ids = new Map(pages.map((page, index) => [page.slug, index]));
        const plan = starterNavigation(pages, ids, { amenities }).header.at(
            -1
        ) as {
            children: Record<string, unknown>[];
        };
        expect(plan.children.slice(0, 2)).toEqual([
            {
                label: "Dining",
                type: "reference",
                reference: { relationTo: "pages", value: ids.get("dining") },
            },
            {
                // A hotel by its name, as it's written.
                label: "The Inn at Base Camp",
                type: "reference",
                reference: { relationTo: "amenities", value: 3 },
            },
        ]);
    });
});

describe("terrain", () => {
    it("calls a hill a hill", () => {
        const pages = starterPages(
            mtnManager(),
            starterData(fullReport(), { terrain: "hill" })
        );
        expect(pages[1]).toMatchObject({
            title: "Hill Report",
            slug: "hill-report",
        });
        expect(pages[0].layout[0]).toMatchObject({
            conditionsLink: { page: "hill-report" },
        });
        // Apart from the resort's name, "Demo Mountain".
        expect(
            JSON.stringify(pages).replaceAll("Demo Mountain", "")
        ).not.toMatch(/mountain/i);

        const ids = new Map(pages.map((page, index) => [page.slug, index]));
        const { header } = starterNavigation(pages, ids, { terrain: "hill" });
        expect(header[0]).toMatchObject({ label: "The Hill" });
        expect(header[0].children).toContainEqual(
            expect.objectContaining({ label: "Hill Report" })
        );
        expect(JSON.stringify(starterNewsArticle("Demo Hill"))).not.toMatch(
            /mountain/i
        );
    });

    it("takes only a mountain or a hill", () => {
        expect(resolveOptions({ resort: "demo" }).terrain).toBe("mountain");
        expect(
            resolveOptions({ resort: "demo", terrain: "hill" }).terrain
        ).toBe("hill");
        expect(() =>
            resolveOptions({ resort: "demo", terrain: "Hill" as never })
        ).toThrow(/"mountain" or "hill"/);
    });
});

describe("titleCase", () => {
    it("capitalizes all but minor words in the middle", () => {
        expect(titleCase("The mountain")).toBe("The Mountain");
        expect(titleCase("Plan your visit")).toBe("Plan Your Visit");
        expect(titleCase("Lessons & rentals")).toBe("Lessons & Rentals");
        expect(titleCase("Things to do in town")).toBe("Things to Do in Town");
        expect(titleCase("Where to go")).toBe("Where to Go");
    });
});

describe("theme", () => {
    it("shows the admin the defaults tokens.css sets", () => {
        const tokens = readFileSync(
            new URL("./render/tokens.css", import.meta.url),
            "utf8"
        );
        const token = (name: string) =>
            tokens.match(new RegExp(`${name}:\\s*(#[0-9a-f]+);`, "i"))?.[1];
        expect({
            primaryColor: token("--mtn-color-primary"),
            accentColor: token("--mtn-color-accent"),
            inverseColor: token("--mtn-color-inverse"),
            backgroundColor: token("--mtn-color-background"),
            textColor: token("--mtn-color-text"),
            ...Object.fromEntries(
                [1, 2, 3, 4].map((n) => [
                    `palette${n}`,
                    token(`--mtn-palette-${n}`),
                ])
            ),
            ...DEFAULT_DARK_COLORS,
        }).toEqual(DEFAULT_COLORS);

        // The default fonts, for the preview.
        const value = (name: string) =>
            tokens
                .match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]
                .replace(/\s+/g, " ")
                .trim();
        const heading = HEADING_FONTS["barlow-condensed"];
        expect(value("--mtn-font-display")).toMatch(/^"Barlow Condensed"/);
        expect({
            weight: value("--mtn-font-display-weight"),
            transform: value("--mtn-font-display-transform"),
            tracking: value("--mtn-font-display-tracking"),
            leading: value("--mtn-font-display-leading"),
        }).toEqual({
            weight: heading.weight,
            transform: heading.transform,
            tracking: heading.tracking,
            leading: heading.leading,
        });
        expect(value("--mtn-font-sans")).toMatch(/^"Inter Variable"/);
        // Other fonts are scaled to the defaults' proportions.
        expect(value("--mtn-font-sans-adjust")).toBe(BODY_FONT_ADJUST);
        expect(value("--mtn-font-display-adjust")).toBe(HEADING_FONT_ADJUST);
    });

    it("knows which colors hold white text, for the dark footer", () => {
        // The default inverse color.
        expect(holdsWhiteText("#0a2140")).toBe(true);
        expect(holdsWhiteText("#000")).toBe(true);
        expect(holdsWhiteText("#f3f7fb")).toBe(false);
        // Mid-tones that fail AA with white.
        expect(holdsWhiteText("#3b82f6")).toBe(false);
    });

    it("warns about theme colors whose text wouldn't read", () => {
        // The defaults all read.
        for (const name of [...Object.keys(DEFAULT_COLORS), "navColor"]) {
            expect(contrastWarnings(name as "navColor", {})).toEqual([]);
        }
        // A red neither white nor dark text reads on: a darker shade helps
        // white, which reads better. As headings, it's short of 4.5:1 too.
        expect(
            contrastWarnings("primaryColor", { primaryColor: "#d64545" })
        ).toEqual([
            {
                use: "Text on this color",
                ratio: expect.closeTo(4.38, 2),
                shade: "darker",
            },
            {
                use: "Headings and links on the background",
                ratio: expect.closeTo(4.05, 2),
            },
        ]);
        // A burnt orange that holds dark text better, so lighter.
        expect(
            contrastWarnings("palette2", { palette2: "#cc5f2c" })[0]
        ).toMatchObject({
            shade: "lighter",
        });
        // A light primary is fine for buttons but not for headings and links
        // on the background, and that pair is checked on the primary. What
        // fails with it (links on cards, too) isn't warned about as well.
        const light = { primaryColor: "#4fa3e0" };
        expect(contrastWarnings("primaryColor", light)).toEqual([
            {
                use: "Headings and links on the background",
                ratio: expect.closeTo(2.54, 2),
            },
        ]);
        expect(contrastWarnings("backgroundColor", light)).toEqual([]);
        // An empty nav color is the primary, warned about there.
        expect(
            contrastWarnings("navColor", { primaryColor: "#d64545" })
        ).toEqual([]);
        expect(
            contrastWarnings("navColor", { navColor: "#d64545" })
        ).toHaveLength(1);
        // The header shades the accent for itself, so it needs no warning.
        expect(
            contrastWarnings("accentColor", { primaryColor: "#7fb6e8" })
        ).toEqual([]);
        expect(
            contrastWarnings("textColor", { backgroundColor: "#0a2140" })
        ).toEqual([
            { use: "Body text on the background", ratio: expect.any(Number) },
        ]);
    });

    it("warns about muted text and text on cards that wouldn't read", () => {
        // Body text just at AA on white: its muted shade, and it on the
        // cards and Light sections tokens.css mixes, are short of it.
        const uses = (
            name: Parameters<typeof contrastWarnings>[0],
            values: Parameters<typeof contrastWarnings>[1]
        ) => contrastWarnings(name, values).map((warning) => warning.use);
        expect(
            uses("textColor", {
                backgroundColor: "#ffffff",
                textColor: "#767676",
            })
        ).toEqual([
            "Muted text on the background",
            "Body text on cards",
            "Muted text on cards",
        ]);
        // Dark mode's, on its own fields: a gray that reads, muted less so
        expect(uses("darkTextColor", { darkTextColor: "#9aa4b8" })).toEqual([
            "Muted text on the background",
            "Muted text on cards",
        ]);
        // Links just at AA on the page, short of it on a Light section
        expect(
            uses("primaryColor", {
                backgroundColor: "#ffffff",
                primaryColor: "#6f6f9f",
            })
        ).toContain("Headings and links on cards");
        // A section in a color its text only just reads on
        expect(uses("palette1", { palette1: "#e86a6a" })).toContain(
            "Muted text and cards on this color"
        );
        expect(uses("accentColor", { accentColor: "#0f766e" })).toContain(
            "Muted text and cards on this color"
        );
    });

    it("draws the accent's muted text in its text color", () => {
        // The default accent's white is 5.2:1 on its cards; muted white
        // would be 3.3:1, so the default warns without it.
        expect(contrastWarnings("accentColor", {})).toEqual([]);
        const tokens = readFileSync(
            new URL("./render/tokens.css", import.meta.url),
            "utf8"
        );
        // Last, after Increase Contrast's muted text.
        const rule = tokens.lastIndexOf(
            '[data-tone="accent"] {\n        --mtn-color-muted: var(--mtn-color-text);'
        );
        expect(rule).toBeGreaterThan(
            tokens.indexOf("@media (prefers-contrast: more)")
        );
        expect(tokens.indexOf("--mtn-color-muted:", rule + 50)).toBe(-1);
    });

    it("offers every theme color with its default, and tidies typed ones", () => {
        const settings = createSettings("images", [], mtnManager()).find(
            (global) => global.slug === "site-settings"
        );
        const theme = settings?.fields.find(
            (field) => "name" in field && field.name === "theme"
        );
        const flatten = (fields: Field[]): Field[] =>
            fields.flatMap((field) =>
                field.type === "row" || field.type === "collapsible"
                    ? flatten(field.fields)
                    : [field]
            );
        const colors = flatten(
            theme?.type === "group" ? theme.fields : []
        ).filter((field) => field.type === "text");
        const clientProps = (name: string) => {
            const component = colors.find((field) => field.name === name)?.admin
                ?.components?.Field;
            return typeof component === "object"
                ? component.clientProps
                : undefined;
        };
        // The nav color follows the primary while it's empty.
        expect(clientProps("navColor")).toEqual({
            defaultColor: DEFAULT_COLORS.primaryColor,
            defaultFrom: { name: "primaryColor", label: "Primary" },
        });
        expect(
            Object.fromEntries(
                colors
                    .filter((field) => field.name !== "navColor")
                    .map((field) => {
                        const component = field.admin?.components?.Field;
                        return [
                            field.name,
                            typeof component === "object" &&
                                (
                                    component.clientProps as
                                        { defaultColor?: string } | undefined
                                )?.defaultColor,
                        ];
                    })
            )
        ).toEqual(DEFAULT_COLORS);

        const inverse = colors.find((field) => field.name === "inverseColor");
        const tidy = inverse?.hooks?.beforeValidate?.[0];
        const validate = inverse?.validate as (value: string) => unknown;
        expect(tidy?.({ value: " 10264A " } as never)).toBe("#10264a");
        expect(tidy?.({ value: "" } as never)).toBeNull();
        expect(validate("#10264a")).toBe(true);
        expect(validate("#8dc7ea")).toMatch(/darker/);
        expect(validate("navy")).toMatch(/hex/);
    });

    it("colors the header from the nav color, with readable text", () => {
        expect(themeCss({ theme: { navColor: "#ffd447" } })).toContain(
            "--mtn-header-background:#ffd447;--mtn-header-text:#0d1a2d;"
        );
        // Without one, the header keeps following the primary.
        expect(themeCss({ theme: { primaryColor: "#1c4587" } })).not.toContain(
            "--mtn-header"
        );
    });

    it("sets palette colors with readable text on each", () => {
        const css = themeCss({
            theme: { palette1: "#1d4ed8", palette4: "#ffe680" },
        });
        expect(css).toContain("--mtn-palette-1:#1d4ed8;");
        expect(css).toContain("--mtn-color-on-palette-1:#ffffff;");
        expect(css).toContain("--mtn-palette-4:#ffe680;");
        expect(css).toContain("--mtn-color-on-palette-4:#0d1a2d;");
        expect(css).not.toContain("--mtn-palette-2");
    });

    it("draws the palette in the accent when the theme is accent only", () => {
        const css = themeCss({
            theme: { colorStyle: "accent", palette1: "#1d4ed8" },
        });
        expect(css).not.toContain("#1d4ed8");
        for (const n of [1, 2, 3, 4]) {
            expect(css).toContain(
                `--mtn-palette-${n}:var(--mtn-color-accent-base);`
            );
            expect(css).toContain(
                `--mtn-color-on-palette-${n}:var(--mtn-color-on-accent-base);`
            );
        }
        // On the accent, it would vanish, so it's the brand color there.
        expect(css).toContain(
            '[data-tone="accent"],[data-tone^="palette-"] *{--mtn-palette-1:var(--mtn-color-on-accent-base);'
        );
        // Figures are tints; what's drawn in lines stays solid.
        expect(css).toContain(
            "--mtn-report-snow:var(--mtn-color-accent-tint);"
        );
        expect(css).toContain(
            "--mtn-hours-schedule:var(--mtn-color-accent-tint);"
        );
    });

    it("shades the accent for what it's drawn on", () => {
        // Where it reads, it's left alone, as a site's yellow is.
        expect(accentOn("#ffd447", "#14244b")).toBe("#ffd447");
        // The default's deep accent takes a light shade on the dark surfaces.
        const shade = accentOn(
            DEFAULT_COLORS.accentColor,
            DEFAULT_COLORS.primaryColor
        );
        expect(shade).toBe("#b1caff");
        expect(
            readFileSync(
                new URL("./render/tokens.css", import.meta.url),
                "utf8"
            )
        ).toContain(`--mtn-accent-header: ${shade};`);
        // A pale accent takes a deep shade on a light header.
        expect(
            contrast(accentOn("#b5dcf7", "#ffffff"), "#ffffff")
        ).toBeGreaterThan(4.5);
        const css = themeCss({ theme: { accentColor: "#2a51b8" } });
        expect(css).toContain("--mtn-accent-inverse:#b1caff;");
        expect(css).toContain("--mtn-on-accent-inverse:#0d1a2d;");
    });

    it("fills accent buttons with the accent wherever their label reads", () => {
        // The default's deep accent holds white text, so its buttons are the
        // accent itself on the dark header too.
        expect(
            accentFillOn(
                DEFAULT_COLORS.accentColor,
                DEFAULT_COLORS.primaryColor
            )
        ).toBe(DEFAULT_COLORS.accentColor);
        const tokens = readFileSync(
            new URL("./render/tokens.css", import.meta.url),
            "utf8"
        );
        for (const surface of ["header", "primary", "inverse"]) {
            expect(tokens).toContain(
                `--mtn-accent-fill-${surface}: ${DEFAULT_COLORS.accentColor};`
            );
            expect(tokens).toContain(
                `--mtn-on-accent-fill-${surface}: ${readableOn(DEFAULT_COLORS.accentColor)};`
            );
        }
        const css = themeCss({ theme: { accentColor: "#2a51b8" } });
        expect(css).toContain("--mtn-accent-fill-header:#2a51b8;");
        expect(css).toContain("--mtn-on-accent-fill-header:#ffffff;");
        // A mid-tone accent no label reads on takes the surface's shade.
        const mid = "#7a7a7a";
        expect(contrast(mid, readableOn(mid))).toBeLessThan(4.5);
        expect(accentFillOn(mid, "#14244b")).toBe(accentOn(mid, "#14244b"));
        expect(accentFillOn(mid, "#14244b")).not.toBe(mid);
        // So does one that holds its label but vanishes into the surface: a
        // navy accent's buttons and badges on a navy footer or a dark page.
        const navy = "#14304f";
        expect(holdsWhiteText(navy)).toBe(true);
        for (const surface of [navy, "#131927"]) {
            expect(accentFillOn(navy, surface)).toBe(accentOn(navy, surface));
            expect(
                contrast(accentFillOn(navy, surface), surface)
            ).toBeGreaterThan(4.5);
        }
    });

    it("draws a deep accent in its light shade on a dark page", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toContain("--mtn-color-accent:#b1caff;");
        expect(dark).toContain("--mtn-color-on-accent:#0d1a2d;");
        // Its buttons stay the accent, which their label reads on.
        expect(dark).toContain(
            "--mtn-color-accent-fill:#2a51b8;--mtn-color-on-accent-fill:#ffffff;"
        );
    });

    it("keeps Accent only's tiles in the light accent", () => {
        const dark = themeCss({
            theme: { darkMode: "device", colorStyle: "accent" },
        });
        for (const n of [1, 2, 3, 4]) {
            expect(dark).toContain(
                `--mtn-palette-${n}:#2a51b8;--mtn-color-on-palette-${n}:#ffffff;`
            );
        }
        // Sections that look the same in both modes keep the light accent's,
        // a Light card in one the dark page's, and on the accent itself
        // what's in it still takes its text color.
        expect(dark).toMatch(
            /:where\(\[data-tone\]:not\(\[data-tone="surface"\]\),\.mtn-header\)\{--mtn-palette-1:#2a51b8;/
        );
        expect(dark).toMatch(/\[data-tone="surface"\]\{--mtn-palette-1:#/);
        expect(dark.indexOf('[data-tone^="palette-"] *{')).toBeLessThan(
            dark.indexOf(":where([data-tone]")
        );
        // Shadows are the same in both modes.
        expect(dark).not.toContain("--mtn-shadow");
        // The four colors are fixed, so they stay as they are.
        expect(themeCss({ theme: { darkMode: "device" } })).not.toMatch(
            /--mtn-palette-\d:/
        );
    });

    it("keeps Accent sections and the palette in the light accent", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toMatch(
            /\[data-tone="accent"\],\[data-tone\^="palette-"\]\{[^}]*--mtn-color-accent-base:#2a51b8;--mtn-color-on-accent-base:#ffffff;/
        );
        // A Light card in one takes the dark page's accent back.
        expect(dark).toMatch(
            /\[data-tone="surface"\]\{[^}]*--mtn-color-accent-base:#b1caff;--mtn-color-on-accent-base:#0d1a2d;--mtn-color-accent-fill-base:#2a51b8;/
        );
    });

    it("has no dark mode unless the site turns it on", () => {
        expect(themeCss({ theme: { darkMode: "off" } })).toBe("");
        expect(
            themeCss({ theme: { darkBackgroundColor: "#000000" } })
        ).not.toContain("prefers-color-scheme");
    });

    it("declares the color scheme, so browsers don't darken a light-only theme", () => {
        expect(colorScheme({ darkMode: "device" })).toBe("light dark");
        expect(colorScheme({})).toBe("light only");
        expect(colorScheme({ darkMode: "off" })).toBe("light only");
        // A theme that's dark already.
        expect(colorScheme({ backgroundColor: "#101820" })).toBe("dark only");
    });

    it("adds dark colors after the theme and before custom CSS", () => {
        const css = themeCss({
            theme: {
                darkMode: "device",
                primaryColor: "#1c4587",
                darkBackgroundColor: "#101010",
                darkPrimaryColor: "#ffd447",
                customCss: "body{margin:0}",
            },
        });
        const [theme, dark, custom] = css.split("\n");
        expect(theme).toContain("--mtn-color-primary:#1c4587;");
        expect(dark).toMatch(/^@media \(prefers-color-scheme:dark\)\{:root\{/);
        expect(dark).toContain("color-scheme:dark;");
        expect(dark).toContain("--mtn-color-background:#101010;");
        expect(dark).toContain("--mtn-color-primary:#ffd447;");
        expect(dark).toContain("--mtn-color-on-primary:#0d1a2d;");
        // An empty color is the default.
        expect(dark).toContain(
            `--mtn-color-text:${DEFAULT_COLORS.darkTextColor};`
        );
        expect(custom).toBe("body{margin:0}");
    });

    it("leaves Dark sections and the footer their own color", () => {
        const css = themeCss({
            theme: { darkMode: "device", inverseColor: "#0a2140" },
        });
        expect(css).toContain("--mtn-color-inverse:#0a2140;");
        expect(css.split("\n")[1]).not.toContain("--mtn-color-inverse");
    });

    it("keeps the brand color in the header and Brand color sections", () => {
        const dark = themeCss({
            theme: { darkMode: "device", primaryColor: "#1c4587" },
        });
        expect(dark).toContain("--mtn-header-background:#1c4587;");
        expect(dark).toContain("--mtn-header-text:#ffffff;");
        expect(dark).toContain(
            '[data-tone="primary"],[data-tone="accent"],[data-tone^="palette-"]{--mtn-color-primary-base:#1c4587;'
        );
        expect(dark).toContain(
            `[data-tone="surface"]{--mtn-color-primary-base:${DEFAULT_COLORS.darkPrimaryColor};`
        );
        // The nav color, when there is one.
        expect(
            themeCss({
                theme: {
                    darkMode: "device",
                    primaryColor: "#1c4587",
                    navColor: "#ffd447",
                },
            })
        ).toContain(
            "--mtn-header-background:#ffd447;--mtn-header-text:#0d1a2d;"
        );
    });

    it("lightens the calendar's closed text, not the closed badges", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toContain("--mtn-calendar-closed:#ff8a80;");
        expect(dark).not.toContain("--mtn-color-closed");
        expect(dark).not.toContain("--mtn-color-on-closed");
        expect(dark).not.toContain("--mtn-color-emergency");
    });

    it("gives sections that stay light their light fixed colors", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toContain("--mtn-color-precipitation:#6cb0f5;");
        expect(dark).toContain(
            '[data-tone="accent"],[data-tone^="palette-"]{--mtn-color-precipitation:#1460d2;'
        );
    });

    it("backs logos only where the page turns dark", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toMatch(/:root\{[^}]*--mtn-logo-backing:#ffffff;/);
        expect(dark).toContain(
            '[data-tone]:not([data-tone="surface"]){--mtn-logo-backing:initial;--mtn-logo-backing-padding:initial;}'
        );
        expect(dark).toMatch(
            /\[data-tone="surface"\]\{[^}]*--mtn-logo-backing:#ffffff;/
        );
    });

    it("puts an amenity's logo on the light page's background in dark mode", () => {
        const dark = themeCss({
            theme: { darkMode: "device", backgroundColor: "#f4f1ea" },
        });
        expect(dark).toMatch(
            /:root\{[^}]*--mtn-amenity-logo-background:#f4f1ea;--mtn-amenity-logo-padding:var\(--mtn-space-3\);/
        );
    });

    it("outlines trail signs in white, keeping their colors", () => {
        const dark = themeCss({ theme: { darkMode: "device" } });
        expect(dark).toContain(
            "--mtn-sign-stroke:#ffffff;--mtn-sign-stroke-width:1.25;"
        );
        // Not on the sections that stay light.
        expect(dark).toContain("--mtn-sign-stroke:initial;");
        for (const color of [
            "beginner",
            "intermediate",
            "advanced",
            "eu-beginner",
            "eu-intermediate",
            "eu-advanced",
            "eu-expert",
        ]) {
            expect(dark).not.toContain(`--mtn-color-${color}:`);
        }
    });

    it("warns about dark colors that don't read, and not the defaults", () => {
        expect(contrastWarnings("darkPrimaryColor", {})).toEqual([]);
        expect(contrastWarnings("darkTextColor", {})).toEqual([]);
        expect(
            contrastWarnings("darkPrimaryColor", {
                darkPrimaryColor: "#1f4f8f",
            }).map((warning) => warning.use)
        ).toContain("Headings and links on the background");
        expect(
            contrastWarnings("darkTextColor", { darkTextColor: "#1f2a38" }).map(
                (warning) => warning.use
            )
        ).toEqual(["Body text on the background"]);
    });

    it("adds nothing for a palette theme with no colors of its own", () => {
        expect(themeCss({ theme: { colorStyle: "palette" } })).toBe("");
    });

    it("offers bundled fonts, and asks for a file for your own", () => {
        const settings = createSettings("images", [], mtnManager()).find(
            (global) => global.slug === "site-settings"
        );
        const theme = settings?.fields.find(
            (field) => "name" in field && field.name === "theme"
        );
        const flatten = (fields: Field[]): Field[] =>
            fields.flatMap((field) =>
                field.type === "row" || field.type === "collapsible"
                    ? flatten(field.fields)
                    : [field]
            );
        const fields = flatten(theme?.type === "group" ? theme.fields : []);
        const field = (name: string) =>
            fields.find((field) => "name" in field && field.name === name);

        const heading = field("headingFont");
        expect(
            heading?.type === "select" &&
                heading.options.map((option) =>
                    typeof option === "object" ? option.value : option
                )
        ).toEqual([
            "barlow-condensed",
            "oswald",
            "archivo",
            "fraunces",
            "custom",
        ]);
        expect(
            heading && "defaultValue" in heading && heading.defaultValue
        ).toBe("barlow-condensed");

        const validate = (name: string, value: unknown, bodyFont: string) =>
            (
                field(name) as {
                    validate: (value: unknown, options: unknown) => unknown;
                }
            ).validate(value, { siblingData: { bodyFont } });
        expect(validate("bodyFontFile", null, "custom")).toMatch(/Upload/);
        expect(validate("bodyFontFile", 3, "custom")).toBe(true);
        expect(validate("bodyFontFile", null, "inter")).toBe(true);
        // The bold file is optional.
        expect(validate("bodyBoldFontFile", null, "custom")).toBe(true);
    });

    it("lets the file picker offer fonts browsers have no type for", () => {
        const fonts = createFonts();
        const mimeTypes =
            typeof fonts.upload === "object" ? fonts.upload.mimeTypes : [];
        expect(mimeTypes).toEqual(
            expect.arrayContaining(["font/woff2", ".woff2", ".otf"])
        );

        const upload = (name: string, mimetype: string) => {
            const file = { name, mimetype };
            void fontTypeFromExtension({ req: { file } } as never);
            return file.mimetype;
        };
        // macOS has no type for .woff2, so browsers send it as a download.
        expect(upload("Peak Sans.WOFF2", "application/octet-stream")).toBe(
            "font/woff2"
        );
        expect(upload("peak.ttf", "")).toBe("font/ttf");
        // A type the browser knew stays, and other files are left to fail.
        expect(upload("peak.otf", "application/vnd.ms-opentype")).toBe(
            "application/vnd.ms-opentype"
        );
        expect(upload("peak.exe", "application/octet-stream")).toBe(
            "application/octet-stream"
        );
    });

    it("leaves the default fonts to tokens.css", () => {
        expect(
            themeCss({
                theme: { headingFont: "barlow-condensed", bodyFont: "inter" },
            })
        ).toBe("");
    });

    it("sets a bundled heading font with its style, and a body font", () => {
        const css = themeCss({
            theme: { headingFont: "fraunces", bodyFont: "source-serif-4" },
        });
        expect(css).toContain(
            '--mtn-font-display:"Fraunces Variable",Georgia,serif;'
        );
        expect(css).toContain("--mtn-font-display-transform:none;");
        // Wide, so a little smaller.
        expect(css).toContain("--mtn-font-display-adjust:cap-height 0.65;");
        // A serif's buttons are in the body font, as typed.
        expect(css).toContain("--mtn-button-font:var(--mtn-font-sans);");
        expect(css).toContain(
            "--mtn-button-font-adjust:var(--mtn-font-sans-adjust);"
        );
        expect(css).toContain("--mtn-button-transform:none;");
        expect(css).toContain("--mtn-button-tracking:normal;");
        expect(css).toContain('--mtn-font-sans:"Source Serif 4 Variable"');
        expect(css).not.toContain("@font-face");
        // A font that isn't offered is ignored.
        expect(themeCss({ theme: { headingFont: "comic-sans" } })).toBe("");
    });

    it("loads uploaded fonts from their files", () => {
        const css = themeCss({
            theme: {
                headingFont: "custom",
                headingFontFile: {
                    url: "/api/fonts/file/Peak Sans.woff2",
                    mimeType: "font/woff2",
                },
                headingFontAllCaps: true,
                bodyFont: "custom",
                bodyFontFile: {
                    url: "https://cdn.example.com/fonts/body.ttf",
                    filename: "body.ttf",
                },
                bodyBoldFontFile: {
                    url: "https://cdn.example.com/fonts/body-bold.otf",
                    mimeType: "font/otf",
                },
            },
        });
        expect(css).toContain(
            '@font-face{font-family:"MtnCMS Heading";src:url("/api/fonts/file/Peak%20Sans.woff2") format("woff2");font-weight:1 1000;font-display:swap;}'
        );
        expect(css).toContain(
            'src:url("https://cdn.example.com/fonts/body.ttf") format("truetype");font-weight:1 599;'
        );
        expect(css).toContain('format("opentype");font-weight:600 1000;');
        expect(css).toContain(
            '--mtn-font-display:"MtnCMS Heading",system-ui,sans-serif;'
        );
        expect(css).toContain("--mtn-font-display-transform:uppercase;");
        expect(css).toContain(
            '--mtn-font-sans:"MtnCMS Body",system-ui,sans-serif;'
        );

        // Without a bold file, the regular one covers every weight.
        expect(
            themeCss({
                theme: {
                    bodyFont: "custom",
                    bodyFontFile: { url: "/fonts/body.woff2" },
                },
            })
        ).toContain("font-weight:1 1000;");
        // Not uploaded yet (or not populated): the defaults stay.
        expect(
            themeCss({ theme: { headingFont: "custom", headingFontFile: 4 } })
        ).toBe("");
    });

    it("gives brand colors a readable text color", () => {
        const css = themeCss({
            theme: {
                primaryColor: "#1c4587",
                accentColor: "#ffd447",
                inverseColor: "#10264a",
            },
        });
        expect(css).toContain("--mtn-color-on-primary:#ffffff;");
        expect(css).toContain("--mtn-color-on-accent:#0d1a2d;");
        expect(css).toContain("--mtn-color-on-inverse:#ffffff;");
        // White wins while it passes WCAG AA, even if dark contrasts more.
        expect(readableOn("#0b57c4")).toBe("#ffffff");
        expect(readableOn("#ff6a2b")).toBe("#0d1a2d");
        expect(readableOn("#fff")).toBe("#0d1a2d");
    });

    it("drops values that could break out of the stylesheet", () => {
        const css = themeCss({
            theme: {
                primaryColor: "red;}body{display:none",
                headingFont: "custom",
                headingFontFile: {
                    url: 'https://x.example.com/a.woff2");}*{color:red',
                },
                backgroundColor: "#fff",
            },
        });
        expect(css).toBe(":root{--mtn-color-background:#fff;}");
        for (const url of [
            "http://insecure.example.com/f.woff2",
            "/fonts/a.woff2</style><script>alert(1)</script>",
            "javascript:alert(1)",
        ]) {
            expect(
                themeCss({
                    theme: { bodyFont: "custom", bodyFontFile: { url } },
                })
            ).toBe("");
        }
    });
});

describe("revalidation", () => {
    it("is skipped for writes that ask, which touch nothing", async () => {
        const doc = { id: 1, slug: "home" };
        // Reading anything would throw.
        const req = { context: { [SKIP_REVALIDATE]: true } };
        for (const hook of [
            revalidatePage,
            revalidateSite,
            revalidateContent,
        ]) {
            expect(await hook({ doc, req } as never)).toBe(doc);
        }
    });
});

describe("pagePath", () => {
    it("maps the home slug to the root", () => {
        expect(pagePath("home")).toBe("/");
        expect(pagePath("trail-map")).toBe("/trail-map");
    });
});

describe("a page's slug in another language", () => {
    /**
     * A request in `locale` for a site in English, where page 1 has `own`:
     * or, with `resortLocale`, for a resort with its own language on a
     * deployment serving several.
     */
    const request = (locale: string, own: string, resortLocale?: string) =>
        ({
            locale,
            context: resortLocale
                ? { mtncmsResort: { slug: "demo", locale: resortLocale } }
                : {},
            payload: {
                config: {
                    localization: { defaultLocale: "en" },
                    custom: { mtncms: { resort: "demo" } },
                },
                findByID: async ({ id }: { id: number }) =>
                    id === 1 ? { slug: own } : null,
            },
        }) as never;
    const field = pageSlugField();
    const fill = (value: string, locale: string, own: string, id?: number) =>
        field.hooks!.beforeValidate!.reduce<Promise<unknown>>(
            async (previous, hook) =>
                hook({
                    value: await previous,
                    data: { title: "Accueil" },
                    originalDoc: id ? { id } : undefined,
                    req: request(locale, own),
                } as never),
            Promise.resolve(value)
        );
    const validate = (value: string, locale: string, own: string, id = 1) =>
        (
            field.validate as unknown as (
                value: string,
                options: unknown
            ) => Promise<unknown>
        )(value, { req: request(locale, own), id });

    it("keeps the home page at home", async () => {
        expect(await fill("", "fr", "home", 1)).toBe("home");
        expect(await fill("accueil", "fr", "home", 1)).toBe("home");
    });

    it("translates any other page's slug", async () => {
        expect(await fill("", "fr", "trail-map", 1)).toBe("accueil");
        expect(await fill("plan-des-pistes", "fr", "trail-map", 1)).toBe(
            "plan-des-pistes"
        );
        expect(await fill("accueil", "en", "home", 1)).toBe("accueil");
    });

    it("leaves home to the home page", async () => {
        expect(await validate("home", "fr", "home")).toBe(true);
        expect(await validate("home", "fr", "trail-map")).toMatch(/home page/);
        expect(await validate("home", "fr", "trail-map", 2)).toMatch(
            /home page/
        );
        expect(await validate("home", "en", "trail-map")).toBe(true);
        expect(await validate("Home!", "fr", "home")).toMatch(/lowercase/);
    });

    it("counts the resort's own language as its own, not the config's", async () => {
        // A French resort on a deployment whose config defaults to English:
        // its home page is made in French.
        const validateFor = (value: string, locale: string, id?: number) =>
            (
                field.validate as unknown as (
                    value: string,
                    options: unknown
                ) => Promise<unknown>
            )(value, { req: request(locale, "trail-map", "fr-CA"), id });
        expect(await validateFor("home", "fr")).toBe(true);
        expect(await validateFor("home", "en", 1)).toMatch(/home page/);
    });
});

describe("the page header's background", () => {
    const pages = createPages(resolveOptions({ resort: "demo" }));
    const layout = pages.fields.find(
        (field) => "name" in field && field.name === "layout"
    );
    const blocks =
        layout?.type === "blocks" ? resolveBlocks(layout.blocks) : [];
    const toneOf = (slug: string) =>
        blocks
            .find((block) => block.slug === slug)
            ?.fields.flatMap((field) =>
                field.type === "row" ? field.fields : [field]
            )
            .find((field) => "name" in field && field.name === "tone") as
            SelectField | undefined;

    it("is the nav color by default, and offers it in place of the brand color", () => {
        const tone = toneOf("pageHeader");
        expect(tone?.defaultValue).toBe("header");
        expect(tone?.options).toEqual([
            { label: "None", value: "default" },
            { label: "Light", value: "surface" },
            { label: "Dark", value: "inverse" },
            { label: "Nav color", value: "header" },
            { label: "Accent", value: "accent" },
            { label: "Palette 1", value: "palette-1" },
            { label: "Palette 2", value: "palette-2" },
            { label: "Palette 3", value: "palette-3" },
            { label: "Palette 4", value: "palette-4" },
        ]);
        expect(toneOf("content")?.options).toEqual([
            { label: "None", value: "default" },
            { label: "Light", value: "surface" },
            { label: "Dark", value: "inverse" },
            { label: "Nav color", value: "header" },
            { label: "Brand color", value: "primary" },
            { label: "Accent", value: "accent" },
            { label: "Palette 1", value: "palette-1" },
            { label: "Palette 2", value: "palette-2" },
            { label: "Palette 3", value: "palette-3" },
            { label: "Palette 4", value: "palette-4" },
        ]);
    });

    it("gives the hero no choice: it's always on the nav color", () => {
        expect(toneOf("hero")).toBeUndefined();
        expect(toneOfBlock({ blockType: "hero", tone: "primary" })).toBe(
            "header"
        );
        expect(toneOfBlock({ blockType: "content", tone: "header" })).toBe(
            "header"
        );
    });

    it("leaves other blocks with no background, except logos, on the brand color", () => {
        expect(toneOf("logos")?.defaultValue).toBe("primary");
        expect(toneOf("content")?.defaultValue).toBe("default");
    });

    it("is the nav color, and not offered, with a photo", () => {
        const tone = toneOf("pageHeader");
        const condition = tone?.admin?.condition as (
            data: unknown,
            siblingData: Record<string, unknown>
        ) => boolean;
        expect(condition({}, {})).toBe(true);
        expect(condition({}, { image: 1 })).toBe(false);
        const [hook] = (tone?.hooks?.beforeChange ?? []) as ((args: {
            value: unknown;
            siblingData: Record<string, unknown>;
        }) => unknown)[];
        expect(hook({ value: "surface", siblingData: {} })).toBe("surface");
        expect(hook({ value: "surface", siblingData: { image: 1 } })).toBe(
            "header"
        );
    });
});

describe("the footer", () => {
    const footer = createSettings("images", [], mtnManager()).find(
        (global) => global.slug === "footer"
    );
    const field = (fields: Field[] | undefined, name: string) =>
        fields
            ?.flatMap((field) =>
                field.type === "row" ? field.fields : [field]
            )
            .find((field) => "name" in field && field.name === name);

    it("has optional logos, menus, a copyright line and links beside it", () => {
        expect(
            footer?.fields.map((field) => ("name" in field ? field.name : ""))
        ).toEqual([
            "title",
            "logos",
            "navItems",
            "showCopyright",
            "copyright",
            "legalLinks",
            "poweredBy",
        ]);
        const logos = field(footer?.fields, "logos");
        expect(
            logos?.type === "blocks" &&
                resolveBlocks(logos.blocks).map((b) => b.slug)
        ).toEqual(["logos"]);
        expect(logos && "required" in logos && logos.required).toBeFalsy();
        // The footer's logos are on the brand color too.
        const block =
            logos?.type === "blocks"
                ? resolveBlocks(logos.blocks)[0]
                : undefined;
        expect(
            (field(block?.fields, "tone") as SelectField | undefined)
                ?.defaultValue
        ).toBe("primary");
    });

    it("holds only menus: the link type is always Menu, and hidden", () => {
        const navItems = field(footer?.fields, "navItems");
        const type = field(
            navItems?.type === "array" ? navItems.fields : [],
            "type"
        );
        expect(type?.type === "radio" && type.defaultValue).toBe("menu");
        expect(type?.type === "radio" && type.admin?.hidden).toBe(true);
    });
});

describe("block colors", () => {
    const blocks = (() => {
        const pages = createPages(resolveOptions({ resort: "demo" }));
        const layout = pages.fields.find(
            (field) => "name" in field && field.name === "layout"
        );
        return layout?.type === "blocks" ? resolveBlocks(layout.blocks) : [];
    })();
    const besideTone = (slug: string) => {
        const row = blocks
            .find((block) => block.slug === slug)
            ?.fields.find(
                (field) =>
                    field.type === "row" &&
                    field.fields.some(
                        (each) => "name" in each && each.name === "tone"
                    )
            );
        return row?.type === "row"
            ? row.fields.map((field) => ("name" in field ? field.name : ""))
            : [];
    };

    it("puts a card's color, or its tiles', beside the background", () => {
        expect(besideTone("cards")).toEqual(["tone"]);
        expect(besideTone("newsletterSignup")).toEqual(["tone", "cardTone"]);
        expect(besideTone("quickLinks")).toEqual(["tone", "colors"]);
        expect(besideTone("stats")).toEqual(["tone", "colors"]);
        expect(besideTone("content")).toEqual(["tone"]);
    });

    it("shows a swatch of each color, and each icon, in the admin", () => {
        const fieldsOf = (slug: string) =>
            (blocks.find((block) => block.slug === slug)?.fields ?? []).flatMap(
                function flat(field: Field): Field[] {
                    if (field.type === "row") return field.fields.flatMap(flat);
                    if (field.type === "array") {
                        return [field, ...field.fields.flatMap(flat)];
                    }
                    return [field];
                }
            );
        const component = (slug: string, name: string) => {
            const field = fieldsOf(slug).find(
                (each) => "name" in each && each.name === name
            ) as SelectField | undefined;
            return field?.admin?.components?.Field;
        };
        const swatches = (automatic: string) => ({
            path: "@mtncms/core/client#SwatchSelectField",
            clientProps: { automatic },
        });
        expect(component("pageHeader", "tone")).toEqual(swatches("palette"));
        expect(component("content", "tone")).toEqual(swatches("palette"));
        expect(component("cards", "cardTone")).toEqual(swatches("plain"));
        expect(component("quickLinks", "colors")).toEqual(swatches("palette"));
        expect(component("quickLinks", "color")).toEqual(swatches("palette"));
        expect(component("stats", "color")).toEqual(swatches("palette"));
        expect(component("quickLinks", "icon")).toBe(
            "@mtncms/core/client#IconSelectField"
        );
    });

    it("takes the palette in turn on no background, light, dark or the brand color", () => {
        const items = [{}, {}, {}, {}, {}, {}];
        const turn = [
            "palette-1",
            "palette-2",
            "palette-3",
            "palette-4",
            "palette-1",
            "palette-2",
        ];
        expect(itemColors({}, items)).toEqual(turn);
        expect(itemColors({ colors: "auto", tone: "surface" }, items)).toEqual(
            turn
        );
        expect(itemColors({ tone: "inverse" }, items)).toEqual(turn);
        expect(itemColors({ tone: "primary" }, items)).toEqual(turn);
    });

    it("is one color on the accent or a palette color, like its buttons", () => {
        for (const tone of ["accent", "palette-3"]) {
            expect(itemColors({ tone }, [{}, {}])).toEqual([
                "primary",
                "primary",
            ]);
        }
    });

    it("takes an item's own color, then the block's", () => {
        expect(
            itemColors({ colors: "palette-4" }, [
                { color: "inverse" },
                { color: "auto" },
            ])
        ).toEqual(["inverse", "palette-4"]);
    });

    it("gives a card its own tone only when one is chosen", () => {
        expect(cardToneOf({ cardTone: "palette-2" })).toBe("palette-2");
        expect(cardToneOf({ cardTone: "auto" })).toBeUndefined();
        expect(cardToneOf({ cardTone: "header" })).toBeUndefined();
        expect(cardToneOf({})).toBeUndefined();
    });
});

describe("the sample hero photo", () => {
    it("decodes to a WebP image", () => {
        const data = Buffer.from(SAMPLE_HERO_WEBP, "base64");
        expect(data.subarray(0, 4).toString("ascii")).toBe("RIFF");
        expect(data.subarray(8, 12).toString("ascii")).toBe("WEBP");
    });
});
