import type { CollectionSlug } from "payload";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { translator } from "./i18n/index.ts";
import { resortOptions } from "./options.ts";
import { EventsList } from "./render/contentBlocks.tsx";
import type { RenderContext } from "./render/context.ts";
import { saveSettings, SITE_SETTINGS } from "./settings.ts";
import { startSite } from "./test/seeding.ts";

/**
 * The events list reads repeating events from the database: the query has
 * to find those whose first date is long past, and leave out those that
 * are over.
 */
const site = startSite("recurring-events", null);
const resort = { slug: "demo" };

// Saving works out a repeating event's first date on the resort's clocks.
beforeAll(async () => {
    await saveSettings({ payload: site.payload, resort }, SITE_SETTINGS, {
        timezone: "America/Denver",
    });
});

/** A moment `days` from now, at 7 PM in Denver. */
function inDays(days: number): string {
    const date = new Date(Date.now() + days * 86_400_000);
    date.setUTCHours(26, 0, 0, 0);
    return date.toISOString();
}

async function event(title: string, data: Record<string, unknown>) {
    return (await site.payload.create({
        collection: "events" as CollectionSlug,
        data: { title, _status: "published", ...data } as never,
        ...resortOptions(resort),
        overrideAccess: true,
    })) as unknown as { startsAt: string; endsAt?: string | null };
}

async function list(limit: number): Promise<string> {
    const context = {
        payload: site.payload,
        query: resortOptions(resort),
        language: "en",
        locale: "en-US",
        settings: { timezone: "America/Denver" },
        href: (path: string) => path,
        t: translator("en-US"),
    } as unknown as RenderContext;
    return renderToStaticMarkup(
        await EventsList({ block: { limit }, context })
    );
}

describe("a repeating event", () => {
    it("keeps its first date in its start and end when saved", async () => {
        // Mondays in December 2025, the first on the 1st; saved without a start.
        const saved = await event("Mondays in December", {
            repeats: true,
            repeat: {
                frequency: "weekly",
                weekdays: ["monday"],
                startTime: "19:00",
                endTime: "21:00",
                from: "2025-12-01T12:00:00Z",
                until: "2025-12-31T12:00:00Z",
            },
        });
        expect(saved.startsAt).toBe("2025-12-02T02:00:00.000Z");
        expect(saved.endsAt).toBe("2025-12-02T04:00:00.000Z");
    });
});

describe("repeating events in the events list", () => {
    it("shows each that's still on once, at its next date", async () => {
        await event("Once, next week", { startsAt: inDays(7) });
        await event("Once, last month", { startsAt: inDays(-30) });
        await event("Every week since two months ago", {
            repeats: true,
            repeat: {
                frequency: "weekly",
                weekdays: ["monday", "thursday"],
                startTime: "19:00",
                endTime: "21:00",
                from: inDays(-60),
                until: inDays(60),
            },
        });
        await event("First Saturday since last year", {
            repeats: true,
            repeat: {
                frequency: "monthly",
                week: "first",
                weekdays: ["saturday"],
                startTime: "10:00",
                from: inDays(-400),
            },
        });
        await event("Every week, over", {
            repeats: true,
            repeat: {
                frequency: "weekly",
                weekdays: ["friday"],
                startTime: "10:00",
                from: inDays(-90),
                until: inDays(-10),
            },
        });

        const html = await list(10);
        const titles = [...html.matchAll(/<h3><a [^>]*>([^<]+)<\/a>/g)].map(
            (match) => match[1]
        );
        expect(titles.sort()).toEqual([
            "Every week since two months ago",
            "First Saturday since last year",
            "Once, next week",
        ]);
        expect(html).toContain("First Saturday of every month");
        // The rule, without its last day.
        expect(html).toContain("· Every Monday, Thursday<");
        expect(html).not.toContain("Until");

        // Cut to the limit after they're merged, in date order.
        expect([...(await list(1)).matchAll(/<h3>/g)].length).toBe(1);
    });
});
