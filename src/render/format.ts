import type { Says } from "../i18n/translator.ts";

const FALLBACK_TIME_ZONE = "America/Denver";

/** The time zone, or the fallback when it's missing or unknown. */
export function zone(timeZone: string | null | undefined): string {
    if (!timeZone) return FALLBACK_TIME_ZONE;
    try {
        new Intl.DateTimeFormat("en", { timeZone });
        return timeZone;
    } catch {
        return FALLBACK_TIME_ZONE;
    }
}

/*
 * Formatters for what visitors read take the page's `locale`. Those whose
 * output is compared or parsed (dayKey, minuteOfDay) keep a fixed one.
 */

/** "Sat, Jan 17, 2027" */
export function formatDate(
    value: string | Date,
    timeZone: string | null | undefined,
    locale: string
): string {
    return new Intl.DateTimeFormat(locale, {
        timeZone: zone(timeZone),
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(value));
}

/** "6:30 PM" */
export function formatTime(
    value: string | Date,
    timeZone: string | null | undefined,
    locale: string
): string {
    return new Intl.DateTimeFormat(locale, {
        timeZone: zone(timeZone),
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date(value));
}

/**
 * "16:00" (local 24-hour time) as the locale writes it, e.g. "4:00 PM" or
 * "16 h 00"; anything else as is.
 */
export function formatClock(time: string, locale: string): string {
    const match = /^(\d{1,2}):(\d{2})/.exec(time);
    if (!match) return time;
    return new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        hour: "numeric",
        minute: "2-digit",
    }).format(Date.UTC(2000, 0, 1, Number(match[1]) % 24, Number(match[2])));
}

/**
 * When live data was last updated, e.g. "Updated 6:45 AM", with the date
 * when it wasn't today: "Updated Jan 5, 6:45 AM".
 */
export function formatUpdated(
    value: string | Date,
    timeZone: string | null | undefined,
    t: Says<"updated.time" | "updated.label">,
    now: Date = new Date()
): string {
    const time = formatTime(value, timeZone, t.locale);
    if (dayKey(value, timeZone) === dayKey(now, timeZone)) {
        return t("updated.time", { time });
    }
    const date = formatMonthDay(value, timeZone, t.locale);
    return t("updated.label", { date, time });
}

/**
 * A day period as short as it reads: "AM", "a.m." (en-CA) and "a. m."
 * (Spanish) all become "am".
 */
export function shortDayPeriod(period: string): string {
    return period.replace(/[.\s]/g, "").toLowerCase();
}

/**
 * An hour of a forecast, as the resort's clocks show it: "3pm" where
 * clocks have AM and PM, otherwise "15:00".
 */
export function formatHour(
    value: string | Date,
    timeZone: string | null | undefined,
    locale: string
): string {
    const date = new Date(value);
    const parts = new Intl.DateTimeFormat(locale, {
        timeZone: zone(timeZone),
        hour: "numeric",
    }).formatToParts(date);
    if (parts.some((part) => part.type === "dayPeriod")) {
        return parts
            .filter((part) => part.type === "hour" || part.type === "dayPeriod")
            .map((part) =>
                part.type === "dayPeriod"
                    ? shortDayPeriod(part.value)
                    : part.value
            )
            .join("");
    }
    return new Intl.DateTimeFormat(locale, {
        timeZone: zone(timeZone),
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

/** A forecast day, "YYYY-MM-DD": "Today", or its weekday, e.g. "Mon". */
export function formatForecastDay(
    date: string,
    timeZone: string | null | undefined,
    t: Says<"weather.today">,
    now: Date = new Date()
): string {
    if (date === dayKey(now, timeZone)) return t("weather.today");
    return new Intl.DateTimeFormat(t.locale, {
        timeZone: "UTC",
        weekday: "short",
    }).format(new Date(`${date}T12:00:00Z`));
}

/** A moment's day at the resort, e.g. "Jul 10". */
export function formatMonthDay(
    value: string | Date,
    timeZone: string | null | undefined,
    locale: string
): string {
    return new Intl.DateTimeFormat(locale, {
        timeZone: zone(timeZone),
        month: "short",
        day: "numeric",
    }).format(new Date(value));
}

/** Minutes since midnight at the resort, e.g. 750 for 12:30 PM. */
export function minuteOfDay(
    value: string | Date,
    timeZone: string | null | undefined
): number {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: zone(timeZone),
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
    }).formatToParts(new Date(value));
    const part = (type: string) =>
        Number(parts.find((p) => p.type === type)?.value ?? 0);
    return part("hour") * 60 + part("minute");
}

/** A calendar date, "YYYY-MM-DD", as "Sat, Dec 5". */
export function formatDay(date: string, locale: string): string {
    return new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
    }).format(new Date(`${date}T12:00:00Z`));
}

/** A day's hours, e.g. "9:00 AM – 4:00 PM". */
export function formatHours(
    hours: { opens: string; closes: string },
    locale: string
): string {
    return `${formatClock(hours.opens, locale)} – ${formatClock(hours.closes, locale)}`;
}

/** A whole number with thousands separators, e.g. "1,063". */
export function formatCount(value: number, locale: string): string {
    return Math.round(value).toLocaleString(locale);
}

/** The resort-local calendar day, for comparing two moments. */
export function dayKey(
    value: string | Date,
    timeZone: string | null | undefined
): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: zone(timeZone),
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date(value));
}

/**
 * The last second of a moment's resort-local day, with the zone's offset,
 * e.g. "2027-01-17T23:59:59-07:00".
 */
export function endOfDay(
    value: string | Date,
    timeZone: string | null | undefined
): string {
    const day = dayKey(value, timeZone);
    return `${day}T23:59:59${dayOffset(day, timeZone)}`;
}

/** The zone's offset on a day, e.g. "-07:00". */
function dayOffset(day: string, timeZone: string | null | undefined): string {
    // The offset at noon that day: a DST change happens overnight.
    const noon = new Date(`${day}T12:00:00Z`);
    const name =
        new Intl.DateTimeFormat("en-US", {
            timeZone: zone(timeZone),
            timeZoneName: "longOffset",
        })
            .formatToParts(noon)
            .find((part) => part.type === "timeZoneName")?.value ?? "GMT";
    return name === "GMT" ? "+00:00" : name.replace("GMT", "");
}

/**
 * An event's dates in the resort's time zone, e.g.
 * "Sat, Jan 17, 2027 · 6:30 PM – 9:00 PM" or
 * "Sat, Jan 17, 2027 – Sun, Jan 18, 2027" for all-day events.
 */
export function formatEventDates(
    event: {
        startsAt: string;
        endsAt?: string | null;
        allDay?: boolean | null;
    },
    timeZone: string | null | undefined,
    locale: string
): string {
    const tz = zone(timeZone);
    const date = (value: string) => formatDate(value, tz, locale);
    const time = (value: string) => formatTime(value, tz, locale);
    const start = date(event.startsAt);
    const end = event.endsAt;
    const sameDay = !end || dayKey(event.startsAt, tz) === dayKey(end, tz);

    if (event.allDay) {
        return sameDay ? start : `${start} – ${date(end)}`;
    }
    const startTime = time(event.startsAt);
    if (!end) return `${start} · ${startTime}`;
    if (sameDay) return `${start} · ${startTime} – ${time(end)}`;
    return `${start} ${startTime} – ${date(end)} ${time(end)}`;
}

/**
 * "$129", "$12.50", "CHF 79". A site has one currency, so it's shown
 * the way locals write it: $ for Canadian dollars too, not CA$.
 */
export function formatPrice(
    amount: number,
    currency: string | null | undefined,
    locale: string
): string {
    const whole = Number.isInteger(amount);
    try {
        return new Intl.NumberFormat(locale, {
            style: "currency",
            currency: currency || "USD",
            currencyDisplay: "narrowSymbol",
            minimumFractionDigits: whole ? 0 : undefined,
            maximumFractionDigits: whole ? 0 : undefined,
        }).format(amount);
    } catch {
        return `${currency ?? ""} ${amount}`.trim();
    }
}

/** "Ages 7–14", "Ages 18+", "Ages 5 and under" */
export function formatAges(
    min: number | null | undefined,
    max: number | null | undefined,
    t: Says<"ages.range" | "ages.exactly" | "ages.over" | "ages.under">
): string | undefined {
    if (min != null && max != null) {
        return min === max
            ? t("ages.exactly", { age: min })
            : t("ages.range", { min, max });
    }
    if (min != null) return t("ages.over", { min });
    if (max != null) return t("ages.under", { max });
    return undefined;
}

const WEEKDAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

/** Monday is 0; a day MtnCMS doesn't know, 7. */
export function weekdayIndex(day: string): number {
    const index = WEEKDAYS.indexOf(day);
    return index === -1 ? 7 : index;
}

/** A weekday's name in the locale; Monday is 0. */
export function weekdayName(
    day: number,
    locale: string,
    width: "long" | "short" = "long"
): string {
    // January 2, 2023 was a Monday.
    return new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: width,
    }).format(new Date(Date.UTC(2023, 0, 2 + day)));
}

/**
 * A schedule's days in words: "Every day", "Monday – Friday",
 * "Saturday & Sunday", or runs of them, e.g. "Monday, Thursday – Sunday".
 */
export function formatWeekdays(
    days: string[],
    t: Says<"hoursPage.everyDay" | "hoursPage.dayPair">
): string {
    const set = new Set(days.map(weekdayIndex).filter((day) => day < 7));
    if (set.size === 7) return t("hoursPage.everyDay");
    if (!set.size) return "";
    // Start after a day it's closed, so a run over the weekend
    // ("Friday – Monday") stays whole.
    let start = 0;
    if (set.has(0) && set.has(6)) {
        while (set.has(start)) start++;
    }
    const runs: number[][] = [];
    for (let offset = 0; offset < 7; offset++) {
        const day = (start + offset) % 7;
        if (!set.has(day)) continue;
        const run = runs.at(-1);
        if (run && (run.at(-1)! + 1) % 7 === day) run.push(day);
        else runs.push([day]);
    }
    return runs
        .map((run) => {
            const [first, last] = [
                weekdayName(run[0]!, t.locale),
                weekdayName(run.at(-1)!, t.locale),
            ];
            if (run.length === 1) return first;
            return run.length === 2
                ? t("hoursPage.dayPair", { first, last })
                : `${first} – ${last}`;
        })
        .join(", ");
}
