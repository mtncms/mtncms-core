import { describe, expect, it } from "vitest";

import { translator } from "./i18n/index.ts";
import { formatEventDates } from "./render/format.ts";
import {
    eventOccurrences,
    firstDate,
    formatRepeat,
    formatRepeatUntil,
    nextOccurrence,
    type EventRepeat,
} from "./render/recurrence.ts";

const zone = "America/Denver";
const en = translator("en-US");

/** Mondays, 7:00–9:00 PM in Denver, from Dec 1, 2026. */
const mondays: EventRepeat = {
    frequency: "weekly",
    weekdays: ["monday"],
    startTime: "19:00",
    endTime: "21:00",
    from: "2026-12-01T12:00:00Z",
};

function event(repeat: EventRepeat, allDay = false) {
    return {
        startsAt: "2026-12-08T02:00:00Z",
        repeats: true,
        allDay,
        repeat: { ...mondays, ...repeat },
    };
}

function dates(
    repeat: EventRepeat,
    {
        allDay = false,
        from = "2026-12-01T00:00:00Z",
        to,
        limit = 50,
        timeZone = zone,
    }: {
        allDay?: boolean;
        from?: string;
        to?: string;
        limit?: number;
        timeZone?: string;
    } = {}
) {
    return eventOccurrences(event(repeat, allDay), timeZone, {
        from: new Date(from),
        to: to ? new Date(to) : undefined,
        limit,
    }).map((date) => formatEventDates(date, timeZone, "en-US"));
}

describe("a repeating event's dates", () => {
    it("are every Monday in December", () => {
        expect(dates({ until: "2026-12-31T12:00:00Z" })).toEqual([
            "Mon, Dec 7, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Dec 14, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Dec 21, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Dec 28, 2026 · 7:00 PM – 9:00 PM",
        ]);
    });

    it("are the days from the first to the last that fit, less the skipped ones", () => {
        expect(
            dates({
                weekdays: ["monday", "wednesday"],
                from: "2026-12-09T12:00:00Z",
                until: "2026-12-21T12:00:00Z",
                skip: [{ date: "2026-12-16T12:00:00Z" }],
            })
        ).toEqual([
            "Wed, Dec 9, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Dec 14, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Dec 21, 2026 · 7:00 PM – 9:00 PM",
        ]);
    });

    it("happen once when the box isn't ticked", () => {
        const once = {
            startsAt: "2026-12-08T02:00:00Z",
            endsAt: "2026-12-08T04:00:00Z",
            repeats: false,
            repeat: mondays,
        };
        expect(
            eventOccurrences(once, zone, {
                from: new Date("2026-12-01T00:00:00Z"),
                limit: 5,
            })
        ).toEqual([once]);
    });

    it("of a one-off event: on until it ends, or its day does", () => {
        const on = (
            once: { startsAt: string; endsAt?: string; allDay?: boolean },
            at: string
        ) =>
            eventOccurrences(once, zone, { from: new Date(at), limit: 1 })
                .length === 1;
        // All day on Tuesday, Dec 8 in Denver (from 07:00 UTC).
        const today = { startsAt: "2026-12-08T07:00:00Z", allDay: true };
        expect(on(today, "2026-12-08T23:30:00Z")).toBe(true); // 4:30 PM
        expect(on(today, "2026-12-09T07:00:00Z")).toBe(false); // Wednesday
        // All day Tuesday to Thursday.
        expect(
            on(
                { ...today, endsAt: "2026-12-10T07:00:00Z" },
                "2026-12-10T20:00:00Z"
            )
        ).toBe(true);
        // At 9 AM, without an end: on until midnight.
        const morning = { startsAt: "2026-12-08T16:00:00Z" };
        expect(on(morning, "2026-12-09T05:00:00Z")).toBe(true);
        expect(on(morning, "2026-12-09T07:00:00Z")).toBe(false);
        // With an end: until then.
        const timed = { ...morning, endsAt: "2026-12-08T18:00:00Z" };
        expect(on(timed, "2026-12-08T17:59:00Z")).toBe(true);
        expect(on(timed, "2026-12-08T18:01:00Z")).toBe(false);
    });

    it("fall on the month's first or last of a weekday", () => {
        const range = { to: "2027-04-01T00:00:00Z" };
        expect(
            dates(
                { frequency: "monthly", week: "first", weekdays: ["saturday"] },
                range
            )
        ).toEqual([
            "Sat, Dec 5, 2026 · 7:00 PM – 9:00 PM",
            "Sat, Jan 2, 2027 · 7:00 PM – 9:00 PM",
            "Sat, Feb 6, 2027 · 7:00 PM – 9:00 PM",
            "Sat, Mar 6, 2027 · 7:00 PM – 9:00 PM",
        ]);
        expect(dates({ frequency: "monthly", week: "last" }, range)).toEqual([
            "Mon, Dec 28, 2026 · 7:00 PM – 9:00 PM",
            "Mon, Jan 25, 2027 · 7:00 PM – 9:00 PM",
            "Mon, Feb 22, 2027 · 7:00 PM – 9:00 PM",
            "Mon, Mar 29, 2027 · 7:00 PM – 9:00 PM",
        ]);
    });

    it("end the next day when the end is before the start", () => {
        expect(
            dates({
                startTime: "22:00",
                endTime: "01:00",
                until: "2026-12-14T12:00:00Z",
            })
        ).toEqual([
            "Mon, Dec 7, 2026 10:00 PM – Tue, Dec 8, 2026 1:00 AM",
            "Mon, Dec 14, 2026 10:00 PM – Tue, Dec 15, 2026 1:00 AM",
        ]);
        // Still on after midnight.
        expect(
            dates(
                { startTime: "22:00", endTime: "01:00" },
                { from: "2026-12-08T07:30:00Z", limit: 1 }
            )
        ).toEqual(["Mon, Dec 7, 2026 10:00 PM – Tue, Dec 8, 2026 1:00 AM"]);
    });

    it("keep their local times when daylight saving time starts", () => {
        // March 14, 2027 is the change in Denver.
        expect(
            dates(
                {},
                { from: "2027-03-01T00:00:00Z", to: "2027-03-24T00:00:00Z" }
            )
        ).toEqual([
            "Mon, Mar 1, 2027 · 7:00 PM – 9:00 PM",
            "Mon, Mar 8, 2027 · 7:00 PM – 9:00 PM",
            "Mon, Mar 15, 2027 · 7:00 PM – 9:00 PM",
            "Mon, Mar 22, 2027 · 7:00 PM – 9:00 PM",
        ]);
    });

    it("move a time the change skips an hour later, and take the first of one shown twice", () => {
        const at = (repeat: EventRepeat, from: string, timeZone: string) =>
            eventOccurrences(event(repeat), timeZone, {
                from: new Date(from),
                limit: 3,
            }).map((date) => date.startsAt);
        // 2:30 AM in Denver: on March 14, 2027 the clocks skip from 2 to 3.
        expect(
            at(
                { weekdays: ["sunday"], startTime: "02:30", endTime: null },
                "2027-03-07T00:00:00Z",
                zone
            )
        ).toEqual([
            "2027-03-07T09:30:00.000Z",
            "2027-03-14T09:30:00.000Z",
            "2027-03-21T08:30:00.000Z",
        ]);
        // 2:30 AM in Paris: on October 31, 2027 it's shown twice.
        expect(
            at(
                { weekdays: ["sunday"], startTime: "02:30", endTime: null },
                "2027-10-24T00:00:00Z",
                "Europe/Paris"
            )
        ).toEqual([
            "2027-10-24T00:30:00.000Z",
            "2027-10-31T00:30:00.000Z",
            "2027-11-07T01:30:00.000Z",
        ]);
    });

    it("are whole days when all day, and on until the day ends", () => {
        const allDay = {
            weekdays: ["saturday", "sunday"] as EventRepeat["weekdays"],
            until: "2026-12-13T12:00:00Z",
        };
        expect(dates(allDay, { allDay: true })).toEqual([
            "Sat, Dec 5, 2026",
            "Sun, Dec 6, 2026",
            "Sat, Dec 12, 2026",
            "Sun, Dec 13, 2026",
        ]);
        // 3 PM on the 13th: still on.
        expect(
            dates(allDay, { allDay: true, from: "2026-12-13T22:00:00Z" })
        ).toEqual(["Sun, Dec 13, 2026"]);
    });

    it("stop at the limit, and are followed two years ahead without a last day", () => {
        expect(dates({}, { limit: 2 })).toHaveLength(2);
        expect(dates({}, { limit: 1000 })).toHaveLength(104);
    });

    it("give the next one, or the event when they're over", () => {
        const weekly = event({ until: "2026-12-14T12:00:00Z" });
        expect(
            nextOccurrence(weekly, zone, new Date("2026-12-10T00:00:00Z"))
                .startsAt
        ).toBe("2026-12-15T02:00:00.000Z");
        expect(
            nextOccurrence(weekly, zone, new Date("2026-12-20T00:00:00Z"))
        ).toBe(weekly);
    });

    it("keep the first in the event's start and end", () => {
        expect(firstDate(event({}), zone)).toEqual({
            startsAt: "2026-12-08T02:00:00.000Z",
            endsAt: "2026-12-08T04:00:00.000Z",
        });
        // None fits: its first day, at its start time.
        expect(
            firstDate(
                event({
                    from: "2026-12-01T12:00:00Z",
                    until: "2026-12-05T12:00:00Z",
                }),
                zone
            )
        ).toEqual({ startsAt: "2026-12-02T02:00:00.000Z", endsAt: null });
    });
});

describe("a repeating event's rule", () => {
    const rule = (repeat: EventRepeat, t = en) =>
        formatRepeat(event(repeat), t);

    it("reads in words", () => {
        expect(rule({})).toBe("Every Monday");
        expect(rule({ weekdays: ["tuesday", "thursday"] })).toBe(
            "Every Tuesday, Thursday"
        );
        expect(
            rule({
                weekdays: [
                    "monday",
                    "tuesday",
                    "wednesday",
                    "thursday",
                    "friday",
                    "saturday",
                    "sunday",
                ],
            })
        ).toBe("Every day");
        expect(
            rule({
                frequency: "monthly",
                week: "first",
                weekdays: ["saturday"],
            })
        ).toBe("First Saturday of every month");
        expect(rule({ frequency: "monthly", week: "last" })).toBe(
            "Last Monday of every month"
        );
        expect(formatRepeat({ ...event({}), repeats: false }, en)).toBe("");
    });

    it("gives its last day apart", () => {
        const until = (repeat: EventRepeat, t = en) =>
            formatRepeatUntil(event(repeat), zone, t);
        expect(until({ until: "2026-12-31T12:00:00Z" })).toBe(
            "Until Dec 31, 2026"
        );
        expect(until({ until: "2026-12-31T12:00:00Z" }, translator("fr"))).toBe(
            "Jusqu'au 31 déc. 2026"
        );
        expect(until({})).toBe("");
    });

    it("reads in the page's language", () => {
        expect(
            rule(
                { frequency: "monthly", week: "first", weekdays: ["saturday"] },
                translator("es")
            )
        ).toBe("El primer sábado de cada mes");
    });
});
