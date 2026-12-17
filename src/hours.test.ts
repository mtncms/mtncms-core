import { CalendarDayFromJSON } from "@mtnmanager/sdk";
import { describe, expect, it } from "vitest";

import { translator } from "./i18n/index.ts";

import type { CalendarDay, OpeningSchedule } from "./data/types.ts";
import { toCalendarDay } from "./mtnmanager/source.ts";
import { formatWeekdays } from "./render/format.ts";
import {
    calendarMonths,
    eventsByDay,
    formatShortClock,
    groupBySchedules,
    pickAmenities,
    scheduleDates,
    shownSchedules,
} from "./render/hours.tsx";

const en = translator("en-US");

const schedule = (
    days: string[],
    validFrom: string,
    validThrough: string
): OpeningSchedule => ({
    days,
    opens: "09:00",
    closes: "16:00",
    validFrom,
    validThrough,
});

describe("regular hours", () => {
    const weekends = schedule(
        ["Saturday", "Sunday"],
        "2026-11-20",
        "2027-04-11"
    );
    const weekdays = schedule(
        ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        "2026-12-05",
        "2027-04-11"
    );
    const summer = schedule(["Saturday"], "2027-06-15", "2027-09-07");

    const holidays = schedule(
        ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        "2026-12-19",
        "2027-01-03"
    );
    const shown = (schedules: OpeningSchedule[], today: string) =>
        shownSchedules(schedules, today);

    it("shows the schedules in effect, Monday's first", () => {
        expect(shown([summer, weekends, weekdays], "2027-01-10")).toEqual({
            schedules: [{ schedule: weekdays }, { schedule: weekends }],
            upcoming: false,
        });
    });

    it("adds those starting within a month, and says when they change", () => {
        expect(shown([weekends, holidays, summer], "2026-12-01")).toEqual({
            schedules: [
                { schedule: weekends },
                {
                    schedule: holidays,
                    from: "2026-12-19",
                    through: "2027-01-03",
                },
            ],
            upcoming: false,
        });
        // A month ahead, and no sooner.
        const midWinter = schedule(
            ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            "2027-02-13",
            "2027-02-21"
        );
        expect(shown([weekends, midWinter], "2027-01-13").schedules).toEqual([
            { schedule: weekends },
        ]);
        expect(shown([weekends, midWinter], "2027-01-14").schedules).toEqual([
            { schedule: weekends },
            {
                schedule: midWinter,
                from: "2027-02-13",
                through: "2027-02-21",
            },
        ]);
        // Far off, a season doesn't say when it ends.
        expect(shown([holidays, summer], "2027-05-20").schedules).toEqual([
            { schedule: summer, from: "2027-06-15" },
        ]);
        // A season ending within a month says so.
        expect(shown([weekends, summer], "2027-03-20").schedules).toEqual([
            { schedule: weekends, through: "2027-04-11" },
        ]);
    });

    it("shows upcoming ones between seasons, in the order they start", () => {
        // Nothing within a month: the next season's opening, and what
        // starts within a month of it.
        expect(shown([summer, weekdays, weekends], "2026-10-07")).toEqual({
            schedules: [
                { schedule: weekends, from: "2026-11-20" },
                { schedule: weekdays, from: "2026-12-05" },
            ],
            upcoming: true,
        });
        expect(shown([summer, weekdays, weekends], "2026-11-10")).toEqual({
            schedules: [
                { schedule: weekends, from: "2026-11-20" },
                { schedule: weekdays, from: "2026-12-05" },
            ],
            upcoming: true,
        });
        expect(shown([weekends], "2027-05-01").schedules).toEqual([]);
    });

    it("goes by an amenity's own word for what's in effect", () => {
        // Within its dates, but not in effect: neither current nor coming.
        const cafe = [
            { ...weekends, inEffect: false },
            { ...weekdays, inEffect: true },
        ];
        expect(
            shownSchedules(cafe, "2027-01-10", (s) => s.inEffect).schedules
        ).toEqual([{ schedule: cafe[1] }]);
    });

    it("words the dates", () => {
        expect(scheduleDates({ from: "2026-12-18" }, en)).toBe(
            "From Fri, Dec 18"
        );
        expect(scheduleDates({ through: "2026-12-17" }, en)).toBe(
            "Until Thu, Dec 17"
        );
        expect(
            scheduleDates({ from: "2026-12-19", through: "2027-01-03" }, en)
        ).toBe("Sat, Dec 19 – Sun, Jan 3");
        expect(scheduleDates({}, en)).toBeNull();
    });

    it("names the days", () => {
        expect(formatWeekdays(weekdays.days, en)).toBe("Monday – Friday");
        expect(formatWeekdays(weekends.days, en)).toBe("Saturday & Sunday");
        expect(formatWeekdays(["Wednesday"], en)).toBe("Wednesday");
        expect(
            formatWeekdays(["Sunday", "Friday", "Monday", "Saturday"], en)
        ).toBe("Friday – Monday");
        expect(
            formatWeekdays(["Monday", "Thursday", "Friday", "Saturday"], en)
        ).toBe("Monday, Thursday – Saturday");
        expect(
            formatWeekdays(
                [
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday",
                ],
                en
            )
        ).toBe("Every day");
    });

    it("writes short times", () => {
        expect(formatShortClock("09:00", "en-US")).toBe("9am");
        expect(formatShortClock("16:30", "en-US")).toBe("4:30pm");
    });

    it("writes short times however the locale writes AM and PM", () => {
        expect(formatShortClock("09:00", "en-CA")).toBe("9am");
        expect(formatShortClock("16:30", "en-CA")).toBe("4:30pm");
        expect(formatShortClock("12:00", "en-AU")).toBe("12pm");
        expect(formatShortClock("16:30", "en-GB")).toBe("16:30");
    });

    it("writes days and times in the page's language", () => {
        expect(formatWeekdays(weekdays.days, translator("fr"))).toBe(
            "lundi – vendredi"
        );
        expect(formatShortClock("09:00", "fr")).toBe("9:00");
        expect(formatShortClock("16:30", "fr-CA")).toBe("16 h 30");
        const { months, weekdays: names } = calendarMonths(
            [],
            "2026-11-15",
            "eu",
            translator("de")
        );
        expect(months[0]?.label).toBe("November 2026");
        expect(names[0]).toBe("Mo");
    });
});

describe("hours calendar", () => {
    it("reads MtnManager's calendar days", () => {
        const day = (json: object) =>
            toCalendarDay(
                CalendarDayFromJSON({
                    date: "2026-12-05",
                    day_of_week: "Saturday",
                    ...json,
                })
            );
        expect(
            day({
                is_open: true,
                opens_at: "09:00",
                closes_at: "16:00",
                amenities: [
                    {
                        uuid: "lodge",
                        name: "Summit Lodge",
                        category: "lodge",
                        opens_at: "08:30",
                        closes_at: "16:30",
                    },
                    {
                        uuid: "bar",
                        name: "Pub",
                        category: "bar",
                    },
                ],
                lifts: [
                    {
                        uuid: "gondola",
                        name: "Village Gondola",
                        number: 1,
                        lift_type: "gondola",
                        opens_at: "08:30",
                        closes_at: "16:30",
                    },
                    {
                        uuid: "tbar",
                        name: "Glacier T-Bar",
                        number: 2,
                        lift_type: "t_bar",
                    },
                ],
            })
        ).toEqual({
            date: "2026-12-05",
            open: true,
            hours: { opens: "09:00", closes: "16:00" },
            closure: null,
            amenities: [
                {
                    id: "lodge",
                    name: "Summit Lodge",
                    hours: { opens: "08:30", closes: "16:30" },
                },
                { id: "bar", name: "Pub", hours: null },
            ],
            lifts: [
                {
                    id: "gondola",
                    name: "Village Gondola",
                    hours: { opens: "08:30", closes: "16:30" },
                },
                { id: "tbar", name: "Glacier T-Bar", hours: null },
            ],
        });
        expect(
            day({
                is_open: false,
                opens_at: "09:00",
                closes_at: "16:00",
                closure_reason: "high_winds",
            })
        ).toMatchObject({ open: false, hours: null, closure: "high_winds" });
    });

    const days: CalendarDay[] = [
        {
            date: "2026-11-28",
            open: true,
            hours: { opens: "09:00", closes: "16:00" },
            amenities: [
                {
                    id: "lodge",
                    name: "Summit Lodge",
                    hours: { opens: "08:30", closes: "16:30" },
                },
            ],
        },
        {
            date: "2026-11-29",
            open: false,
            closure: "high_winds",
            amenities: [],
        },
        {
            date: "2027-01-02",
            open: true,
            hours: { opens: "09:00", closes: "16:00" },
            amenities: [],
        },
    ];

    it("has every month from the first day to the last, opening on today's", () => {
        const { months, initial, weekdays } = calendarMonths(
            days,
            "2026-12-15",
            "na",
            en
        );
        expect(months.map((month) => month.key)).toEqual([
            "2026-11",
            "2026-12",
            "2027-01",
        ]);
        expect(months[0]?.label).toBe("November 2026");
        expect(initial).toBe(1);
        expect(weekdays[0]).toBe("Sun");
        // November 1, 2026 is a Sunday.
        expect(months[0]?.offset).toBe(0);
        expect(months[1]?.cells).toHaveLength(31);
    });

    it("starts weeks on Monday in Europe", () => {
        const { months, weekdays } = calendarMonths(
            days,
            "2026-12-15",
            "eu",
            en
        );
        expect(weekdays[0]).toBe("Mon");
        expect(months[0]?.offset).toBe(6);
    });

    it("opens on the current month outside the season", () => {
        // Before it, from the current month.
        const before = calendarMonths(days, "2026-09-07", "na", en);
        expect(before.months.map((month) => month.key)).toEqual([
            "2026-09",
            "2026-10",
            "2026-11",
            "2026-12",
            "2027-01",
        ]);
        expect(before.initial).toBe(0);
        expect(before.months[0]?.cells[0]).toMatchObject({ status: "none" });
        // After it, to the current month.
        const after = calendarMonths(days, "2027-03-08", "na", en);
        expect(after.months.map((month) => month.key)).toEqual([
            "2026-11",
            "2026-12",
            "2027-01",
            "2027-02",
            "2027-03",
        ]);
        expect(after.initial).toBe(4);
        expect(after.months[4]?.cells[7]).toMatchObject({ status: "none" });
        expect(calendarMonths([], "2027-05-01", "na", en).months).toEqual([
            expect.objectContaining({ key: "2027-05" }),
        ]);
    });

    it("describes each day", () => {
        const cells = (amenities: boolean) =>
            calendarMonths(
                amenities
                    ? days
                    : days.map((day) => ({ ...day, amenities: [] })),
                "2026-11-29",
                "na",
                en
            ).months[0]!.cells;
        const [open, closed] = [cells(false)[27], cells(false)[28]];
        expect(open).toMatchObject({
            status: "open",
            summary: "Open 9:00 AM – 4:00 PM",
            opens: "9am",
            closes: "4pm",
            amenities: undefined,
            past: true,
        });
        expect(closed).toMatchObject({
            status: "closed",
            summary: "Closed due to high winds",
            closure: "High winds",
            past: false,
        });
        expect(cells(false)[0]).toMatchObject({
            status: "none",
            summary: "Closed",
        });
        expect(cells(true)[27]?.amenities).toEqual([
            { id: "lodge", name: "Summit Lodge", hours: "8:30 AM – 4:30 PM" },
        ]);
    });

    it("gives each day its lifts' hours, with their icons", () => {
        const icon = { path: "M0 0", label: "Gondola" };
        const [cell] = calendarMonths(
            [
                {
                    date: "2026-11-01",
                    open: true,
                    hours: { opens: "09:00", closes: "16:00" },
                    amenities: [],
                    lifts: [
                        {
                            id: "gondola",
                            name: "Village Gondola",
                            hours: { opens: "08:30", closes: "16:30" },
                        },
                        { id: "tbar", name: "Glacier T-Bar", hours: null },
                    ],
                },
            ],
            "2026-11-01",
            "na",
            en,
            new Map(),
            new Map([["gondola", icon]])
        ).months[0]!.cells;
        expect(cell?.lifts).toEqual([
            {
                id: "gondola",
                name: "Village Gondola",
                hours: "8:30 AM – 4:30 PM",
                icon,
            },
            {
                id: "tbar",
                name: "Glacier T-Bar",
                hours: "Closed",
                closed: true,
                icon: undefined,
            },
        ]);
    });
});

describe("events on the hours calendar", () => {
    const zone = "America/Denver";
    const href = (slug: string) => `/en/events/${slug}`;
    const place = (event: Partial<Parameters<typeof eventsByDay>[0][number]>) =>
        Object.fromEntries(
            eventsByDay(
                [{ title: "Race", slug: "race", startsAt: "", ...event }],
                zone,
                "en-US",
                href
            )
        );

    it("puts an event on its resort-local day, with its times", () => {
        // 6:30 PM on the 16th in Denver is the 17th in UTC.
        expect(
            place({
                startsAt: "2027-01-17T01:30:00Z",
                endsAt: "2027-01-17T04:00:00Z",
            })
        ).toEqual({
            "2027-01-16": [
                {
                    title: "Race",
                    href: "/en/events/race",
                    time: "6:30 PM – 9:00 PM",
                },
            ],
        });
        expect(place({ startsAt: "2027-01-16T17:00:00Z" })).toEqual({
            "2027-01-16": [expect.objectContaining({ time: "10:00 AM" })],
        });
    });

    it("puts one that runs several days on each", () => {
        const days = place({
            startsAt: "2027-01-16T07:00:00Z",
            endsAt: "2027-01-18T07:00:00Z",
            allDay: true,
        });
        expect(Object.keys(days)).toEqual([
            "2027-01-16",
            "2027-01-17",
            "2027-01-18",
        ]);
        expect(days["2027-01-17"]?.[0]?.time).toBe(
            "Sat, Jan 16, 2027 – Mon, Jan 18, 2027"
        );
        expect(
            place({ startsAt: "2027-01-16T07:00:00Z", allDay: true })[
                "2027-01-16"
            ]?.[0]?.time
        ).toBeUndefined();
    });

    it("leaves one that ends at midnight off the day after", () => {
        expect(
            Object.keys(
                place({
                    startsAt: "2027-01-17T03:00:00Z",
                    endsAt: "2027-01-17T07:00:00Z",
                })
            )
        ).toEqual(["2027-01-16"]);
    });

    it("ignores an end before the start", () => {
        expect(
            Object.keys(
                place({
                    startsAt: "2027-01-16T17:00:00Z",
                    endsAt: "2027-01-10T17:00:00Z",
                })
            )
        ).toEqual(["2027-01-16"]);
    });

    it("gives the calendar's days their events", () => {
        const events = eventsByDay(
            [
                {
                    title: "Torchlight parade",
                    slug: "torchlight",
                    startsAt: "2026-12-02T01:00:00Z",
                },
            ],
            zone,
            "en-US",
            href
        );
        const { cells } = calendarMonths([], "2026-12-01", "na", en, events)
            .months[0]!;
        expect(cells[0]).toMatchObject({
            date: "2026-12-01",
            status: "none",
            events: [
                {
                    title: "Torchlight parade",
                    href: "/en/events/torchlight",
                    time: "6:00 PM",
                },
            ],
        });
        expect(cells[1]?.events).toBeUndefined();
    });
});

describe("lift hours", () => {
    const daily = shownSchedules(
        [
            schedule(
                ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                "2026-11-20",
                "2027-04-11"
            ),
        ],
        "2026-12-01"
    ).schedules;
    const weekends = shownSchedules(
        [schedule(["Saturday", "Sunday"], "2026-11-20", "2027-04-11")],
        "2026-12-01"
    ).schedules;
    const later = shownSchedules(
        [
            schedule(
                ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                "2026-12-10",
                "2027-04-11"
            ),
        ],
        "2026-12-01"
    ).schedules;

    it("puts lifts that keep the same hours on one card, in the lifts' order", () => {
        const cards = groupBySchedules([
            { id: "a", name: "A", schedules: daily },
            { id: "b", name: "B", schedules: weekends },
            { id: "c", name: "C", schedules: daily },
            // The same days and times, from a later day.
            { id: "d", name: "D", schedules: later },
        ]);
        expect(
            cards.map((card) => card.members.map((member) => member.id))
        ).toEqual([["a", "c"], ["b"], ["d"]]);
        expect(cards[0]?.schedules).toBe(daily);
    });
});

describe("amenity hours", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

    it("shows every amenity unless some are chosen, in the editor's order", () => {
        expect(pickAmenities(items, [])).toEqual(items);
        expect(pickAmenities(items, ["c", "gone", "a"])).toEqual([
            { id: "c" },
            { id: "a" },
        ]);
    });
});
