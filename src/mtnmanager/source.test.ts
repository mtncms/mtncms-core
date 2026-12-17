import { afterEach, describe, expect, it, vi } from "vitest";

import { AmenityFromJSON } from "@mtnmanager/sdk";

import { mtnManager, toAmenity } from "./source.ts";

const CACHE = () => ({
    revalidate: 60,
    tags: [],
    day: "2026-11-04",
    lifetime: { revalidate: 60, expire: 300 },
    failed: { revalidate: 60, expire: 300 },
});

const TIME = "2026-11-04T15:30:00+00:00";
const AREA = {
    area_uuid: "area-1",
    area_name: "Lower Mountain",
    area_display_order: 0,
};
const DAILY = {
    days_string: "Daily",
    days_of_week: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    time_string: "9:00 AM to 4:00 PM",
    opens_at: "09:00",
    closes_at: "16:00",
    in_effect: true,
    effective_string: "November 1, 2026 to April 30, 2027",
    effective_from: "2026-11-01",
    effective_to: "2027-04-30",
};

/** A report (`/report`, as MtnManager sends it) with one of each. */
const REPORT = {
    resort: {
        uuid: "resort-1",
        name: "Summit Peak",
        slug: "summit-peak",
        timezone: "America/Denver",
        region: "na",
        unit_preference: "imperial",
        default_language: "en",
    },
    status: {
        status: "open",
        opens_at: "09:00",
        closes_at: "16:00",
        season: "winter",
        previous_season: null,
        next_season: null,
        news: [],
        runs: { open: 1, groomed: 0, total: 1, updated_at: TIME },
        lifts: { open: 1, total: 1, updated_at: TIME },
        summer_trails: { total: 0, updated_at: TIME },
        terrain_parks: { open: 0, groomed: 0, total: 0, updated_at: TIME },
        powder_alerts: { text: false, push: false },
    },
    snow: [],
    lifts: [
        {
            uuid: "lift-1",
            name: "Summit Express",
            slug: "summit-express",
            number: 1,
            lift_type: "chair",
            high_speed: true,
            status: "open",
            opens_at: "09:00",
            closes_at: "16:00",
            ...AREA,
            updated_at: TIME,
            images: [],
        },
    ],
    runs: [
        {
            uuid: "run-1",
            name: "Upper Ridge",
            slug: "upper-ridge",
            number: 1,
            difficulty: "intermediate",
            status: "open",
            last_groomed: null,
            groomed_today: false,
            snowmaking: false,
            night_skiing: false,
            condition_notes: "",
            ...AREA,
            updated_at: TIME,
            images: [],
        },
    ],
    terrain_parks: [],
    parking_lots: [
        {
            uuid: "lot-1",
            name: "Base Lot",
            slug: "base-lot",
            status: "open",
            capacity: 200,
            shuttle: false,
            paid: false,
            reservation_required: false,
            updated_at: TIME,
            images: [],
        },
    ],
    summer_trails: [],
    hours: {
        schedules: [DAILY],
        calendar_days: [
            {
                date: "2026-11-04",
                day_of_week: "Wednesday",
                is_open: true,
                opens_at: "09:00",
                closes_at: "16:00",
            },
        ],
        amenity_schedules: [],
        lift_schedules: [
            {
                uuid: "lift-1",
                name: "Summit Express",
                number: 1,
                lift_type: "chair",
                schedules: [DAILY],
            },
        ],
    },
};

describe("the MtnManager source", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("reads the runs, parking, hours and calendar from the report, once", async () => {
        const fetch = vi.fn(async () => Response.json(REPORT));
        vi.stubGlobal("fetch", fetch);
        const data = mtnManager().connect(
            { slug: "summit-peak" },
            { cache: CACHE }
        );

        const [runs, lots, hours, calendar, lifts] = await Promise.all([
            data.getRuns(),
            data.getParkingLots(),
            data.getHours(),
            data.getCalendar(),
            data.getLifts(),
        ]);

        expect(runs.map((run) => run.name)).toEqual(["Upper Ridge"]);
        expect(lots.map((lot) => lot.name)).toEqual(["Base Lot"]);
        expect(hours).toHaveLength(1);
        expect(calendar).toHaveLength(1);
        expect(lifts.map((lift) => lift.name)).toEqual(["Summit Express"]);
        expect(lifts[0]?.schedules).toEqual(hours);
        expect(fetch).toHaveBeenCalledTimes(1);
        const [url] = fetch.mock.calls[0] as unknown as [string];
        expect(new URL(url).pathname).toBe("/api/v1/report");
    });

    it("passes on an amenity's status", () => {
        const amenity = (status: string) =>
            toAmenity(
                AmenityFromJSON({
                    uuid: "amenity-1",
                    name: "Skating Rink",
                    slug: "skating-rink",
                    category: "skating",
                    description: "",
                    status,
                    has_operating_hours: false,
                    schedules: [],
                    images: [],
                })
            );
        expect(amenity("on_hold")).toMatchObject({
            category: "skating",
            status: "on_hold",
        });
        expect(amenity("unknown").status).toBe("unknown");
    });
});
