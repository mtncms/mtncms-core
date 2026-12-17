import {
    hasCapability,
    type Amenity,
    type CalendarDay,
    type DailyHours,
    type Lift,
    type OpeningSchedule,
    type Region,
} from "../data/types.ts";
import type { MessageKey, Says, Translator } from "../i18n/translator.ts";
import { contentPath } from "../revalidate.ts";
import { type EventDoc } from "./contentBlocks.tsx";
import { findPublished } from "./populate.ts";
import type { RenderContext } from "./context.ts";
import {
    dayKey,
    formatClock,
    formatDay,
    formatEventDates,
    formatHours,
    formatTime,
    formatWeekdays,
    shortDayPeriod,
    weekdayIndex,
    weekdayName,
} from "./format.ts";
import {
    HoursCalendar,
    type CalendarCell,
    type CalendarEvent,
    type CalendarHours,
    type CalendarMonth,
} from "./HoursCalendar.tsx";
import { LiftIcon, liftIcon, type LiftIconData } from "./liftIcons.tsx";
import { EVENT_DATES, eventOccurrences, upcomingEvents } from "./recurrence.ts";
import { Section } from "./section.tsx";

/**
 * The hours block: the resort's regular weekly hours, then a calendar of
 * the days it's open, rendered from the data source, with the site's
 * events on their days unless the editor turns them off. Lifts' and
 * amenities' hours are left out unless the editor asks for them: on cards
 * under the regular hours, and on each day of the calendar.
 */
export async function Hours({
    block,
    context,
}: {
    block: Record<string, unknown>;
    context: RenderContext;
}) {
    const { data, source, t } = context;
    const showRegular = block.showRegularHours !== false;
    const showCalendar = block.showCalendar !== false;
    const showEvents = showCalendar && block.showCalendarEvents !== false;
    const showAmenities =
        block.showAmenityHours === true && hasCapability(source, "amenities");
    const showLifts =
        block.showLiftHours === true && hasCapability(source, "lifts");
    const chosen = chosenAmenities(block.amenities);
    if (!showRegular && !showCalendar && !showAmenities && !showLifts) {
        return null;
    }

    const [schedules, [calendar, events], resort, amenities, lifts] =
        await Promise.all([
            showRegular ? data.getHours().catch(() => null) : [],
            showCalendar
                ? data.getCalendar().then(
                      async (days) =>
                          [
                              days,
                              showEvents
                                  ? await calendarEventDocs(context, days)
                                  : [],
                          ] as const,
                      () => [null, []] as const
                  )
                : ([[], []] as const),
            data.getResort().catch(() => undefined),
            showAmenities ? data.getAmenities().catch(() => []) : [],
            showLifts ? data.getLifts().catch(() => []) : [],
        ]);
    if (schedules === null && calendar === null) {
        return (
            <Section name="hours">
                <p className="mtn-muted">{t("unavailable.hours")}</p>
            </Section>
        );
    }
    const timeZone = resort?.timezone ?? context.settings.timezone;
    const today = dayKey(new Date(), timeZone);

    return (
        <section className="mtn-block mtn-hours-page" data-block="hours">
            {showRegular && schedules ? (
                <RegularHours schedules={schedules} today={today} t={t} />
            ) : null}
            {showLifts ? <LiftHours lifts={lifts} today={today} t={t} /> : null}
            {showAmenities ? (
                <AmenityHours
                    t={t}
                    today={today}
                    amenities={
                        chosen.length
                            ? pickAmenities(amenities, chosen)
                            : [...amenities].sort((a, b) =>
                                  a.name.localeCompare(b.name, t.locale)
                              )
                    }
                />
            ) : null}
            {!showCalendar ? null : calendar ? (
                <section
                    className="mtn-report__section"
                    data-section="calendar"
                    aria-labelledby="hours-calendar-heading"
                >
                    <HoursCalendar
                        headingId="hours-calendar-heading"
                        messages={t.pick(
                            "calendar.heading",
                            "calendar.prevMonth",
                            "calendar.nextMonth",
                            "calendar.today",
                            "calendar.closed",
                            "calendar.events",
                            "hoursPage.lifts",
                            "hoursPage.amenities"
                        )}
                        {...calendarMonths(
                            calendar.map((day) => ({
                                ...day,
                                amenities: showAmenities
                                    ? pickAmenities(day.amenities, chosen)
                                    : [],
                                lifts: showLifts ? day.lifts : [],
                            })),
                            today,
                            resort?.region,
                            t,
                            eventsByDay(events, timeZone, t.locale, (slug) =>
                                context.href(contentPath("events", slug))
                            ),
                            liftIcons(lifts, t)
                        )}
                    />
                </section>
            ) : (
                <p className="mtn-muted">{t("unavailable.calendar")}</p>
            )}
        </section>
    );
}

/** The amenities the editor picked, by ID; none means all of them. */
function chosenAmenities(rows: unknown): string[] {
    if (!Array.isArray(rows)) return [];
    return rows.flatMap((row) => {
        const id = (row as { amenity?: unknown } | null)?.amenity;
        return typeof id === "string" && id ? [id] : [];
    });
}

/** The chosen amenities, in the editor's order, or all of them. */
export function pickAmenities<T extends { id: string }>(
    items: T[],
    chosen: string[]
): T[] {
    if (!chosen.length) return items;
    return chosen.flatMap((id) => items.find((item) => item.id === id) ?? []);
}

// Regular hours

/**
 * How many days ahead a schedule that hasn't started shows beside the
 * current ones, and how soon a schedule's end must come for it to say so.
 */
export const UPCOMING_DAYS = 30;

/** A schedule as the hours show it, with the dates it should mention. */
export interface ShownSchedule<T extends OpeningSchedule = OpeningSchedule> {
    schedule: T;
    /** The day it starts, when that's after today. */
    from?: string;
    /**
     * The day it ends, when that's within {@link UPCOMING_DAYS} of today
     * or its start, whichever is later.
     */
    through?: string;
}

/** `day` ("YYYY-MM-DD") moved by `days`. */
function addDays(day: string, days: number): string {
    const date = new Date(`${day}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

/**
 * The schedules to show: those in effect today (Monday's first), then
 * those starting within {@link UPCOMING_DAYS}, in the order they start.
 * When none is in effect or starting that soon (between seasons), the
 * next to start, with those starting within as long after it. A schedule
 * mentions its start when that's after today, and its end when that comes
 * within as many days of today or its start, whichever is later: a season
 * says when it ends, a holiday period how long it lasts. `upcoming` is
 * true when none is in effect.
 */
export function shownSchedules<T extends OpeningSchedule>(
    schedules: T[],
    today: string,
    inEffect: (schedule: T) => boolean = (schedule) =>
        schedule.validFrom <= today && today <= schedule.validThrough
): { schedules: ShownSchedule<T>[]; upcoming: boolean } {
    const current = schedules.filter(inEffect);
    const later = schedules.filter(
        (schedule) => !inEffect(schedule) && schedule.validFrom > today
    );
    const first = later.map((schedule) => schedule.validFrom).sort()[0];
    const soon = (anchor: string) => {
        const until = addDays(anchor, UPCOMING_DAYS);
        return later.filter((schedule) => schedule.validFrom <= until);
    };
    let upcoming = soon(today);
    if (!current.length && !upcoming.length && first) upcoming = soon(first);
    const firstDay = (schedule: T) =>
        Math.min(...schedule.days.map(weekdayIndex), 7);
    const byDay = (a: T, b: T) => firstDay(a) - firstDay(b);
    const shown = (schedule: T): ShownSchedule<T> => ({
        schedule,
        ...(schedule.validFrom > today ? { from: schedule.validFrom } : {}),
        ...(schedule.validThrough <=
        addDays(
            schedule.validFrom > today ? schedule.validFrom : today,
            UPCOMING_DAYS
        )
            ? { through: schedule.validThrough }
            : {}),
    });
    return {
        schedules: [
            ...[...current].sort(byDay),
            ...upcoming.sort(
                (a, b) => a.validFrom.localeCompare(b.validFrom) || byDay(a, b)
            ),
        ].map(shown),
        upcoming: !current.length,
    };
}

/**
 * When a shown schedule starts or ends, in words: "From Fri, Dec 18",
 * "Until Thu, Dec 17", "Sat, Dec 19 – Sun, Jan 3"; null when neither.
 */
export function scheduleDates(
    { from, through }: Omit<ShownSchedule, "schedule">,
    t: Says<"hoursPage.from" | "hoursPage.until">
): string | null {
    const { locale } = t;
    if (from && through) {
        return `${formatDay(from, locale)} – ${formatDay(through, locale)}`;
    }
    if (from) return t("hoursPage.from", { date: formatDay(from, locale) });
    if (through) {
        return t("hoursPage.until", { date: formatDay(through, locale) });
    }
    return null;
}

/** "9:00 AM – 4:00 PM" as short as it reads, for big figures: "9am – 4pm". */
function shortHours(
    hours: { opens: string; closes: string },
    locale: string
): string {
    return `${formatShortClock(hours.opens, locale)} – ${formatShortClock(hours.closes, locale)}`;
}

/** The weekly schedules, as tiles like the snow report's snow figures. */
function RegularHours({
    schedules: all,
    today,
    t,
}: {
    schedules: OpeningSchedule[];
    today: string;
    t: Translator;
}) {
    const { locale } = t;
    const { schedules, upcoming } = shownSchedules(all, today);
    return (
        <section
            className="mtn-report__section"
            data-section="regular-hours"
            aria-labelledby="hours-regular-heading"
        >
            <div className="mtn-report__head">
                <div className="mtn-report__title">
                    <h2 id="hours-regular-heading">
                        {t(
                            upcoming && schedules.length
                                ? "hoursPage.upcomingHeading"
                                : "hoursPage.regularHeading"
                        )}
                    </h2>
                </div>
            </div>
            {schedules.length ? (
                <dl className="mtn-hours-page__schedules">
                    {schedules.map(({ schedule, ...dates }, index) => (
                        <div key={index}>
                            <dt>
                                {formatWeekdays(schedule.days, t)}
                                <ScheduleDates dates={dates} t={t} />
                            </dt>
                            <dd>
                                <span aria-hidden="true">
                                    {shortHours(schedule, locale)}
                                </span>
                                <span className="mtn-visually-hidden">
                                    {formatHours(schedule, locale)}
                                </span>
                            </dd>
                        </div>
                    ))}
                </dl>
            ) : (
                <p className="mtn-muted">{t("hoursPage.noRegularHours")}</p>
            )}
        </section>
    );
}

/** A lift or amenity, as a card of hours names it. */
interface CardMember {
    id: string;
    name: string;
    /** A lift's type, for its icon. */
    lift?: Lift;
}

/** A card of hours: the lifts or amenity that keep its schedules. */
export interface ScheduleCard {
    members: CardMember[];
    schedules: ShownSchedule[];
}

/**
 * Lifts that show the same schedules share a card, so a resort whose lifts
 * mostly run the same hours lists them once. The cards keep the order of
 * their first lift.
 */
export function groupBySchedules(
    lifts: (CardMember & { schedules: ShownSchedule[] })[]
): ScheduleCard[] {
    const cards = new Map<string, ScheduleCard>();
    for (const { schedules, ...member } of lifts) {
        const key = JSON.stringify(
            schedules.map(({ schedule, from, through }) => [
                schedule.days,
                schedule.opens,
                schedule.closes,
                from ?? null,
                through ?? null,
            ])
        );
        const card = cards.get(key);
        if (card) card.members.push(member);
        else cards.set(key, { members: [member], schedules });
    }
    return [...cards.values()];
}

/**
 * Lifts' hours, under the resort's: a card for each set of hours, naming
 * the lifts that keep them, with their types' icons.
 */
function LiftHours({
    lifts,
    today,
    t,
}: {
    lifts: Lift[];
    today: string;
    t: Translator;
}) {
    const shown = lifts.flatMap((lift) => {
        const { schedules } = shownSchedules(lift.schedules ?? [], today);
        return schedules.length
            ? [{ id: lift.id, name: lift.name, lift, schedules }]
            : [];
    });
    if (!shown.length) return null;
    return (
        <ScheduleCards
            section="lift-hours"
            heading={t("hoursPage.lifts")}
            cards={groupBySchedules(shown)}
            t={t}
        />
    );
}

/**
 * Amenities' hours, a card each, under the resort's. Their days read like
 * the resort's: "Monday – Friday", then the hours on a line of their own.
 */
function AmenityHours({
    amenities,
    today,
    t,
}: {
    amenities: Amenity[];
    today: string;
    t: Translator;
}) {
    const cards = amenities.flatMap((amenity): ScheduleCard[] => {
        if (!amenity.hasHours) return [];
        const { schedules } = shownSchedules(
            amenity.schedules,
            today,
            (schedule) => schedule.inEffect
        );
        return schedules.length
            ? [{ members: [{ id: amenity.id, name: amenity.name }], schedules }]
            : [];
    });
    if (!cards.length) return null;
    return (
        <ScheduleCards
            section="amenity-hours"
            heading={t("hoursPage.amenities")}
            cards={cards}
            t={t}
        />
    );
}

/**
 * Lifts' or amenities' hours under their heading, on raised cards: each
 * named by its heading, or by a list when lifts share it.
 */
function ScheduleCards({
    section,
    heading,
    cards,
    t,
}: {
    section: string;
    heading: string;
    cards: ScheduleCard[];
    t: Translator;
}) {
    const { locale } = t;
    const headingId = `hours-${section}-heading`;
    return (
        <section
            className="mtn-report__section"
            data-section={section}
            aria-labelledby={headingId}
        >
            <div className="mtn-report__head">
                <div className="mtn-report__title">
                    <h2 id={headingId}>{heading}</h2>
                </div>
            </div>
            <ul className="mtn-hours-page__cards">
                {cards.map(({ members, schedules }) => (
                    <li key={members[0]?.id}>
                        {members.length === 1 && members[0] ? (
                            <h3>
                                <MemberName member={members[0]} t={t} />
                            </h3>
                        ) : (
                            <ul className="mtn-hours-page__names">
                                {members.map((member) => (
                                    <li key={member.id}>
                                        <MemberName member={member} t={t} />
                                    </li>
                                ))}
                            </ul>
                        )}
                        <dl>
                            {schedules.map(({ schedule, ...dates }, index) => (
                                <div key={index}>
                                    <dt>
                                        {formatWeekdays(schedule.days, t)}
                                        <ScheduleDates dates={dates} t={t} />
                                    </dt>
                                    <dd>{formatHours(schedule, locale)}</dd>
                                </div>
                            ))}
                        </dl>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** A card's lift or amenity: a lift with its type's icon. */
function MemberName({ member, t }: { member: CardMember; t: Translator }) {
    return (
        <>
            {member.lift ? <LiftIcon lift={member.lift} t={t} /> : null}
            <span>{member.name}</span>
        </>
    );
}

/** Lifts' icons by ID, for the calendar's days. */
function liftIcons(lifts: Lift[], t: Translator): Map<string, LiftIconData> {
    return new Map(
        lifts.flatMap((lift) => {
            const icon = liftIcon(lift, t);
            return icon ? [[lift.id, icon] as const] : [];
        })
    );
}

/** A shown schedule's start or end, after its days. */
function ScheduleDates({
    dates,
    t,
}: {
    dates: Omit<ShownSchedule, "schedule">;
    t: Translator;
}) {
    const text = scheduleDates(dates, t);
    return text ? <span className="mtn-hours-page__from">{text}</span> : null;
}

// Calendar

/** Closure reasons: short for a calendar day, and in a sentence. */
const CLOSURES: Record<string, { short: MessageKey; summary: MessageKey }> = {
    extreme_cold: {
        short: "closure.short.extremeCold",
        summary: "closure.extremeCold",
    },
    high_winds: {
        short: "closure.short.highWinds",
        summary: "closure.highWinds",
    },
    snow_conditions: {
        short: "closure.short.snowConditions",
        summary: "closure.snowConditions",
    },
    mechanical_issues: {
        short: "closure.short.mechanicalIssues",
        summary: "closure.mechanicalIssues",
    },
};

/**
 * An hour as short as it reads: "9am", "4:30pm". Clocks without AM and PM
 * stay as the locale writes them, e.g. "09:00".
 */
export function formatShortClock(time: string, locale: string): string {
    const match = /^(\d{1,2}):(\d{2})/.exec(time);
    if (!match) return time;
    // Read from its parts, as locales write AM and PM differently: "AM",
    // "a.m." (en-CA), "a. m." (Spanish).
    const parts = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        hour: "numeric",
        minute: "2-digit",
    }).formatToParts(
        Date.UTC(2000, 0, 1, Number(match[1]) % 24, Number(match[2]))
    );
    const period = parts.find((part) => part.type === "dayPeriod");
    if (!period) return formatClock(time, locale);
    const hour = parts.find((part) => part.type === "hour")?.value ?? "";
    const minutes = parts.find((part) => part.type === "minute")?.value;
    const shown = minutes && minutes !== "00" ? `:${minutes}` : "";
    return `${hour}${shown}${shortDayPeriod(period.value)}`;
}

/**
 * The calendar's months, from the first scheduled day to the last, widened
 * to take in the current month, so before the season the months until it
 * show too, and after it the months since. It always opens on the current
 * month.
 * North American calendars start on Sunday, European ones on Monday.
 */
export function calendarMonths(
    days: CalendarDay[],
    today: string,
    region: Region | null | undefined,
    t: Translator,
    events: Map<string, CalendarEvent[]> = new Map(),
    /** Lifts' icons by ID, for their hours on each day. */
    liftIcons: Map<string, LiftIconData> = new Map()
): {
    months: CalendarMonth[];
    initial: number;
    weekdays: string[];
    today: string;
} {
    const byDate = new Map(days.map((day) => [day.date, day]));
    const { first, last } = calendarRange(days, today);
    const mondayFirst = region === "eu";
    const { locale } = t;

    const months: CalendarMonth[] = [];
    for (let month = first; month <= last; month = nextMonth(month)) {
        const [year, number] = month.split("-").map(Number) as [number, number];
        const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
        const weekday = new Date(Date.UTC(year, number - 1, 1)).getUTCDay();
        const cells: CalendarCell[] = [];
        for (let date = 1; date <= length; date++) {
            const key = `${month}-${String(date).padStart(2, "0")}`;
            cells.push(
                calendarCell(
                    key,
                    date,
                    byDate.get(key),
                    events.get(key),
                    today,
                    t,
                    liftIcons
                )
            );
        }
        months.push({
            key: month,
            label: new Intl.DateTimeFormat(locale, {
                timeZone: "UTC",
                month: "long",
                year: "numeric",
            }).format(new Date(Date.UTC(year, number - 1, 1))),
            offset: mondayFirst ? (weekday + 6) % 7 : weekday,
            cells,
        });
    }

    return {
        months,
        initial: Math.max(
            0,
            months.findIndex((month) => month.key === today.slice(0, 7))
        ),
        weekdays: Array.from({ length: 7 }, (_, index) =>
            weekdayName(mondayFirst ? index : (index + 6) % 7, locale, "short")
        ),
        today,
    };
}

/**
 * The first and last months the calendar shows ("YYYY-MM"): the scheduled
 * days' and the current one's.
 */
function calendarRange(
    days: CalendarDay[],
    today: string
): { first: string; last: string } {
    const months = [today, ...days.map((day) => day.date)]
        .map((date) => date.slice(0, 7))
        .sort();
    return { first: months[0]!, last: months.at(-1)! };
}

/** What the calendar needs of an event. */
const CALENDAR_EVENT = {
    title: true,
    slug: true,
    ...EVENT_DATES,
} as const;

type CalendarEventDoc = Pick<
    EventDoc,
    "title" | "slug" | "startsAt" | "endsAt" | "allDay" | "repeat"
>;

/**
 * The published events that touch the calendar's months, a repeating one
 * once for each of its dates there. The query reaches past them, since it
 * runs before the resort's time zone is known and the dates are UTC;
 * `eventsByDay()` places them. None when the query fails: the hours still
 * show.
 */
async function calendarEventDocs(
    context: RenderContext,
    days: CalendarDay[]
): Promise<CalendarEventDoc[]> {
    const { timezone } = context.settings;
    const { first, last } = calendarRange(days, dayKey(new Date(), timezone));
    const [firstYear, firstMonth] = first.split("-").map(Number) as [
        number,
        number,
    ];
    const [lastYear, lastMonth] = last.split("-").map(Number) as [
        number,
        number,
    ];
    // From the month before the first to the 2nd of the month after the last.
    const from = new Date(Date.UTC(firstYear, firstMonth - 2, 1));
    const to = new Date(Date.UTC(lastYear, lastMonth, 2));
    const events = await findPublished<CalendarEventDoc>(context, "events", {
        where: {
            and: [
                { startsAt: { less_than: to.toISOString() } },
                upcomingEvents(from),
            ],
        },
        sort: "startsAt",
        limit: 500,
        select: CALENDAR_EVENT,
    }).catch(() => []);
    return events
        .flatMap((event) =>
            eventOccurrences(event, timezone, { from, to, limit: 500 })
        )
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/**
 * Events by the resort-local days they fall on, "YYYY-MM-DD", in the order
 * given. One that runs several days is on each; one that ends at midnight
 * isn't on the day after. Its time says when on the day, or for one of
 * several days, its whole run.
 */
export function eventsByDay(
    events: readonly CalendarEventDoc[],
    timeZone: string | null | undefined,
    locale: string,
    href: (slug: string) => string
): Map<string, CalendarEvent[]> {
    const byDay = new Map<string, CalendarEvent[]>();
    for (const event of events) {
        const startsAt = new Date(event.startsAt);
        const endsAt =
            event.endsAt && new Date(event.endsAt) > startsAt
                ? new Date(event.endsAt)
                : null;
        const start = dayKey(startsAt, timeZone);
        const end = !endsAt
            ? start
            : dayKey(
                  event.allDay ? endsAt : new Date(endsAt.getTime() - 1),
                  timeZone
              );
        const time = (value: Date) => formatTime(value, timeZone, locale);
        const entry: CalendarEvent = {
            title: event.title,
            href: href(event.slug),
            time:
                start !== end
                    ? formatEventDates(event, timeZone, locale)
                    : event.allDay
                      ? undefined
                      : endsAt
                        ? `${time(startsAt)} – ${time(endsAt)}`
                        : time(startsAt),
        };
        // A year at most, so a mistyped end can't fill the calendar.
        for (
            let day = start, count = 0;
            day <= end && count < 366;
            day = nextDay(day), count++
        ) {
            byDay.set(day, [...(byDay.get(day) ?? []), entry]);
        }
    }
    return byDay;
}

function nextDay(day: string): string {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
}

function nextMonth(month: string): string {
    const [year, number] = month.split("-").map(Number) as [number, number];
    return number === 12
        ? `${year + 1}-01`
        : `${year}-${String(number + 1).padStart(2, "0")}`;
}

function calendarCell(
    date: string,
    day: number,
    data: CalendarDay | undefined,
    events: CalendarEvent[] | undefined,
    today: string,
    t: Translator,
    liftIcons: Map<string, LiftIconData>
): CalendarCell {
    const { locale } = t;
    const status = !data ? "none" : data.open ? "open" : "closed";
    const reason = data?.closure ? CLOSURES[data.closure] : undefined;
    const closure = reason ? t(reason.short) : undefined;
    const hours = data?.open && data.hours ? data.hours : null;
    // A day without hours is closed: MtnManager schedules the open ones.
    const summary = !data
        ? t("closure.default")
        : hours
          ? t("hours.open", { hours: formatHours(hours, locale) })
          : data.open
            ? t("calendar.open")
            : t(reason ? reason.summary : "closure.default");
    return {
        date,
        day,
        label: formatDay(date, locale),
        status,
        summary,
        opens: hours ? formatShortClock(hours.opens, locale) : undefined,
        closes: hours ? formatShortClock(hours.closes, locale) : undefined,
        closure,
        events: events?.length ? events : undefined,
        lifts: data?.lifts?.length
            ? data.lifts.map((lift) => ({
                  ...dayHours(lift, t),
                  icon: liftIcons.get(lift.id),
              }))
            : undefined,
        amenities: data?.amenities.length
            ? data.amenities.map((amenity) => dayHours(amenity, t))
            : undefined,
        past: date < today,
    };
}

/** A lift's or amenity's hours on a day, for the day's details. */
function dayHours(
    { id, name, hours }: { id: string; name: string; hours: DailyHours | null },
    t: Translator
): CalendarHours {
    return hours
        ? { id, name, hours: formatHours(hours, t.locale) }
        : { id, name, hours: t("calendar.closed"), closed: true };
}
