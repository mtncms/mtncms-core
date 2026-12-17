import type { Where } from "payload";

import type { Says } from "../i18n/translator.ts";
import { dayKey, formatWeekdays, zone } from "./format.ts";

/** The Repeat field's choices; see the Events collection. */
export const REPEAT_FREQUENCIES = ["weekly", "monthly"] as const;
export const REPEAT_WEEKDAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
] as const;
export const REPEAT_WEEKS = [
    "first",
    "second",
    "third",
    "fourth",
    "last",
] as const;

export type RepeatFrequency = (typeof REPEAT_FREQUENCIES)[number];
export type RepeatWeekday = (typeof REPEAT_WEEKDAYS)[number];
export type RepeatWeek = (typeof REPEAT_WEEKS)[number];

/** An event's repeat rule, used when its Repeats box is ticked. */
export interface EventRepeat {
    frequency?: RepeatFrequency | null;
    weekdays?: RepeatWeekday[] | null;
    /** Which of the month's weekdays, when it's monthly. */
    week?: RepeatWeek | null;
    /** The first and last days it may fall on. */
    from?: string | null;
    until?: string | null;
    /** Resort-local clock times, "19:00"; an end before the start is the next day's. */
    startTime?: string | null;
    endTime?: string | null;
    /** Days it doesn't happen. */
    skip?: { date?: string | null }[] | null;
}

export interface EventTimes {
    startsAt: string;
    endsAt?: string | null;
    allDay?: boolean | null;
    repeats?: boolean | null;
    repeat?: EventRepeat | null;
}

/** The fields an event's dates come from, for a query's `select`. */
export const EVENT_DATES = {
    startsAt: true,
    endsAt: true,
    allDay: true,
    repeats: true,
    repeat: true,
} as const;

/** The times a repeating event can start and end at: every quarter hour. */
export const CLOCK_TIMES = Array.from({ length: 96 }, (_, index) => {
    const minutes = index * 15;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** How far ahead a repeat with no end is followed, in days. */
const HORIZON = 2 * 366;

/**
 * Whether an event repeats: its box is ticked, and its rule says how often
 * and from when.
 */
export function repeats(event: EventTimes): boolean {
    return (
        event.repeats === true &&
        REPEAT_FREQUENCIES.includes(
            event.repeat?.frequency as RepeatFrequency
        ) &&
        Boolean(event.repeat?.from)
    );
}

/**
 * A query's condition for the published events that may have a date from
 * `from` on: one-off events that start or end then, and repeating events
 * whose last day isn't before. With a day's margin, for one that's on
 * until its day is over, as the resort's time zone isn't known here:
 * `eventOccurrences()` says which are.
 */
export function upcomingEvents(from: Date): Where {
    const dayBefore = new Date(from.getTime() - 36 * 3600_000).toISOString();
    return {
        or: [
            { startsAt: { greater_than_equal: dayBefore } },
            { endsAt: { greater_than_equal: dayBefore } },
            {
                and: [
                    { repeats: { equals: true } },
                    {
                        or: [
                            { "repeat.until": { exists: false } },
                            {
                                "repeat.until": {
                                    greater_than_equal: dayBefore,
                                },
                            },
                        ],
                    },
                ],
            },
        ],
    };
}

/** The condition for events that do, or don't, repeat. */
export function repeating(yes: boolean): Where {
    return yes
        ? { repeats: { equals: true } }
        : {
              or: [
                  { repeats: { equals: false } },
                  { repeats: { exists: false } },
              ],
          };
}

/**
 * An event's dates that end at `from` or later and start before `to`, in
 * order: at most `limit`, each the event with its own `startsAt` and
 * `endsAt`. A repeating event's dates are the days from its first to its
 * last that fit its rule, at its start and end times on the resort's
 * clocks, through a change to or from daylight saving time. One with no
 * `to` and no last day is followed two years ahead.
 */
export function eventOccurrences<T extends EventTimes>(
    event: T,
    timeZone: string | null | undefined,
    { from, to, limit }: { from: Date; to?: Date; limit: number }
): T[] {
    const fits = (startsAt: Date, over: Date) =>
        over > from && (!to || startsAt < to);
    const tz = zone(timeZone);
    if (!repeats(event)) {
        const start = new Date(event.startsAt);
        const end =
            event.endsAt && new Date(event.endsAt) >= start
                ? new Date(event.endsAt)
                : null;
        // On until its end; an all-day one, or one with no end, until its
        // (last) day is over.
        const over =
            event.allDay || !end
                ? atTime(addDays(dayKey(end ?? start, tz), 1), 0, tz)
                : end;
        return limit > 0 && fits(start, over) ? [event] : [];
    }

    const repeat = event.repeat!;
    const allDay = Boolean(event.allDay);
    const startTime = allDay ? 0 : (clockTime(repeat.startTime) ?? 0);
    const endTime = allDay ? null : clockTime(repeat.endTime);
    // An end at or before the start is the next day's.
    const endDays = endTime != null && endTime <= startTime ? 1 : 0;
    const weekdays = new Set(
        (repeat.weekdays ?? []).map((day) => REPEAT_WEEKDAYS.indexOf(day))
    );
    const skipped = new Set(
        (repeat.skip ?? [])
            .map((row) => (row.date ? dayKey(row.date, tz) : ""))
            .filter(Boolean)
    );
    const matches = (day: string) =>
        weekdays.has(weekdayOf(day)) &&
        (repeat.frequency === "weekly" ||
            (!!repeat.week && weekOfMonth(day, repeat.week)));

    const firstDay = dayKey(repeat.from!, tz);
    // From the day before `from`: a date that ends overnight may still be on.
    const fromDay = addDays(dayKey(from, tz), -1);
    let day = fromDay > firstDay ? fromDay : firstDay;
    const horizon = addDays(to ? dayKey(to, tz) : day, to ? 1 : HORIZON);
    const until = repeat.until ? dayKey(repeat.until, tz) : null;
    const last = until && until < horizon ? until : horizon;

    const dates: T[] = [];
    for (; day <= last && dates.length < limit; day = addDays(day, 1)) {
        if (skipped.has(day) || !matches(day)) continue;
        const startsAt = atTime(day, startTime, tz);
        const endsAt =
            endTime == null ? null : atTime(addDays(day, endDays), endTime, tz);
        // An all-day date is on until the day after begins.
        const over = allDay
            ? atTime(addDays(day, 1), 0, tz)
            : (endsAt ?? startsAt);
        if (!fits(startsAt, over)) continue;
        dates.push({
            ...event,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt?.toISOString() ?? null,
        });
    }
    return dates;
}

/**
 * A repeating event's first date, which its `startsAt` and `endsAt` keep,
 * so lists and sorting in the admin still work: the first day that fits
 * its rule, or its first day when none does.
 */
export function firstDate(
    event: EventTimes,
    timeZone: string | null | undefined
): { startsAt: string; endsAt: string | null } {
    const tz = zone(timeZone);
    const firstDay = dayKey(event.repeat!.from!, tz);
    const first = eventOccurrences(event, tz, {
        from: atTime(firstDay, 0, tz),
        limit: 1,
    })[0];
    if (first)
        return { startsAt: first.startsAt, endsAt: first.endsAt ?? null };
    const time = event.allDay ? 0 : (clockTime(event.repeat?.startTime) ?? 0);
    return { startsAt: atTime(firstDay, time, tz).toISOString(), endsAt: null };
}

/**
 * The next date of an event, from `from`: for a repeating one, its next
 * date; for one that's over, the event as it is.
 */
export function nextOccurrence<T extends EventTimes>(
    event: T,
    timeZone: string | null | undefined,
    from: Date
): T {
    return eventOccurrences(event, timeZone, { from, limit: 1 })[0] ?? event;
}

/** "19:30" in ms since midnight; null for anything else. */
function clockTime(value: string | null | undefined): number | null {
    const match = /^(\d{2}):(\d{2})$/.exec(value ?? "");
    if (!match) return null;
    return (Number(match[1]) * 60 + Number(match[2])) * 60_000;
}

const WEEK_MESSAGES = {
    first: "events.repeat.first",
    second: "events.repeat.second",
    third: "events.repeat.third",
    fourth: "events.repeat.fourth",
    last: "events.repeat.last",
} as const;

/**
 * A repeating event's rule in words, e.g. "Every Monday" or "First
 * Saturday of every month". Empty for one that doesn't repeat.
 */
export function formatRepeat(
    event: EventTimes,
    t: Says<
        | "events.repeat.weekly"
        | (typeof WEEK_MESSAGES)[RepeatWeek]
        | "hoursPage.everyDay"
        | "hoursPage.dayPair"
    >
): string {
    if (!repeats(event)) return "";
    const repeat = event.repeat!;
    const weekdays = repeat.weekdays ?? [];
    // `formatWeekdays` takes the days' English names.
    const days = formatWeekdays(
        weekdays.map((day) => day[0]!.toUpperCase() + day.slice(1)),
        t
    );
    return repeat.frequency === "weekly"
        ? weekdays.length === 7
            ? t("hoursPage.everyDay")
            : t("events.repeat.weekly", { days })
        : t(WEEK_MESSAGES[repeat.week ?? "first"], { days });
}

/**
 * A repeating event's last day, e.g. "Until Dec 31, 2026". Empty for one
 * that doesn't repeat, or repeats with no end.
 */
export function formatRepeatUntil(
    event: EventTimes,
    timeZone: string | null | undefined,
    t: Says<"events.repeat.until">
): string {
    if (!repeats(event) || !event.repeat?.until) return "";
    const date = new Intl.DateTimeFormat(t.locale, {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(
        new Date(`${dayKey(event.repeat.until, zone(timeZone))}T12:00:00Z`)
    );
    return t("events.repeat.until", { date });
}

/** A day, "YYYY-MM-DD", `count` days later. */
function addDays(day: string, count: number): string {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
}

/** A day's weekday; Monday is 0. */
function weekdayOf(day: string): number {
    return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Whether a day is its weekday's first, second… or last in its month. */
function weekOfMonth(day: string, week: RepeatWeek): boolean {
    const date = Number(day.slice(8, 10));
    if (week === "last") return addDays(day, 7).slice(0, 7) !== day.slice(0, 7);
    return Math.ceil(date / 7) === REPEAT_WEEKS.indexOf(week) + 1;
}

/** How far a moment's resort-local clock is ahead of UTC, in ms. */
function offset(moment: Date, tz: string): number {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
        hourCycle: "h23",
    }).formatToParts(moment);
    const part = (type: string) =>
        Number(parts.find((p) => p.type === type)?.value ?? 0);
    const wall = Date.UTC(
        part("year"),
        part("month") - 1,
        part("day"),
        part("hour"),
        part("minute"),
        part("second")
    );
    return wall - Math.floor(moment.getTime() / 1000) * 1000;
}

/**
 * The moment a day's clocks at the resort show `time`. A time the change
 * to daylight saving time skips is read on the clocks before it, so 2:30
 * AM is 3:30 AM; one shown twice when it ends is the first.
 */
function atTime(day: string, time: number, tz: string): Date {
    const wall = Date.parse(`${day}T00:00:00Z`) + time;
    // The zone's offsets half a day either side: a change is between them.
    const before = wall - offset(new Date(wall - 43_200_000), tz);
    const after = wall - offset(new Date(wall + 43_200_000), tz);
    const shows = (moment: number) =>
        moment + offset(new Date(moment), tz) === wall;
    const moments = [before, after].filter(shows).sort((a, b) => a - b);
    return new Date(moments[0] ?? before);
}
