"use client";

import { useState } from "react";

import type { Messages } from "../i18n/translator.ts";
import { LiftIconGlyph, type LiftIconData } from "./liftIcons.tsx";

type CalendarMessages = Messages<
    | "calendar.heading"
    | "calendar.prevMonth"
    | "calendar.nextMonth"
    | "calendar.today"
    | "calendar.closed"
    | "calendar.events"
    | "hoursPage.lifts"
    | "hoursPage.amenities"
>;

/** One of the site's events, on a day of the calendar. */
export interface CalendarEvent {
    title: string;
    href: string;
    /** "6:30 PM – 9:00 PM", or for one of several days, its whole run. */
    time?: string;
}

/** A lift's or amenity's hours on a day, formatted. */
export interface CalendarHours {
    id: string;
    name: string;
    /** "9:00 AM – 4:00 PM", or "Closed". */
    hours: string;
    closed?: true;
    /** A lift's type. */
    icon?: LiftIconData;
}

/** A day on the hours calendar, with its text already formatted. */
export interface CalendarCell {
    /** "YYYY-MM-DD" */
    date: string;
    day: number;
    /** "Sat, Dec 5" */
    label: string;
    /** "none" for a day the resort hasn't scheduled. */
    status: "open" | "closed" | "none";
    /** "Open 9:00 AM – 4:00 PM", "Closed due to high winds" */
    summary: string;
    /** Short times for the grid, e.g. "9am". */
    opens?: string;
    closes?: string;
    closure?: string;
    /** The site's events that day. */
    events?: CalendarEvent[];
    /** Lifts' hours, when the block shows them. */
    lifts?: CalendarHours[];
    /** Amenities' hours, when the block shows them. */
    amenities?: CalendarHours[];
    past: boolean;
}

export interface CalendarMonth {
    /** "YYYY-MM" */
    key: string;
    /** "December 2026" */
    label: string;
    /** Blank cells before the 1st. */
    offset: number;
    cells: CalendarCell[];
}

/**
 * The hours block's calendar: a month at a time, with buttons for the
 * others. Choosing a day shows its details under the grid; today's show
 * to start with. Without JavaScript, the current month shows.
 */
export function HoursCalendar({
    headingId,
    months,
    initial,
    weekdays,
    today,
    messages,
}: {
    headingId: string;
    months: CalendarMonth[];
    initial: number;
    weekdays: string[];
    today: string;
    /** The cells' text comes formatted; these are the calendar's own. */
    messages: CalendarMessages;
}) {
    const [index, setIndex] = useState(initial);
    const [selected, setSelected] = useState<string | null>(today);
    const month = months[index];
    if (!month) return null;

    const show = (next: number) => {
        setIndex(next);
        const key = months[next]?.key;
        setSelected(key && today.startsWith(key) ? today : null);
    };
    const chosen = month.cells.find(
        (cell) => cell.date === selected && selectable(cell)
    );

    return (
        <div className="mtn-calendar">
            <div className="mtn-report__head">
                <div className="mtn-report__title">
                    <h2 id={headingId}>{messages["calendar.heading"]}</h2>
                </div>
                <div className="mtn-calendar__nav">
                    <button
                        type="button"
                        aria-label={messages["calendar.prevMonth"]}
                        disabled={index === 0}
                        onClick={() => show(index - 1)}
                    >
                        <Chevron flip />
                    </button>
                    <span className="mtn-calendar__month" aria-live="polite">
                        {month.label}
                    </span>
                    <button
                        type="button"
                        aria-label={messages["calendar.nextMonth"]}
                        disabled={index === months.length - 1}
                        onClick={() => show(index + 1)}
                    >
                        <Chevron />
                    </button>
                </div>
            </div>
            <div className="mtn-calendar__weekdays" aria-hidden="true">
                {weekdays.map((weekday) => (
                    <span key={weekday}>{weekday}</span>
                ))}
            </div>
            <ol className="mtn-calendar__grid" aria-label={month.label}>
                {month.cells.map((cell, position) => (
                    <li
                        key={cell.date}
                        data-status={cell.status}
                        data-today={cell.date === today ? "" : undefined}
                        data-past={cell.past ? "" : undefined}
                        style={
                            position === 0 && month.offset
                                ? { gridColumnStart: month.offset + 1 }
                                : undefined
                        }
                    >
                        <Day
                            cell={cell}
                            pressed={cell.date === chosen?.date}
                            closedLabel={messages["calendar.closed"]}
                            eventsLabel={messages["calendar.events"]}
                            onSelect={() =>
                                setSelected(
                                    cell.date === chosen?.date
                                        ? null
                                        : cell.date
                                )
                            }
                        />
                    </li>
                ))}
            </ol>
            {chosen ? (
                <DayDetails cell={chosen} today={today} messages={messages} />
            ) : null}
        </div>
    );
}

/** A day with hours or events has details to show. */
function selectable(cell: CalendarCell): boolean {
    return cell.status !== "none" || !!cell.events?.length;
}

/** What's on: the site's events that day. */
function eventNames(cell: CalendarCell): string[] {
    return (cell.events ?? []).map((event) => event.title);
}

function Day({
    cell,
    pressed,
    closedLabel,
    eventsLabel,
    onSelect,
}: {
    cell: CalendarCell;
    pressed: boolean;
    closedLabel: string;
    eventsLabel: string;
    onSelect: () => void;
}) {
    const names = eventNames(cell);
    const content = (
        <>
            <span className="mtn-calendar__date">{cell.day}</span>
            {cell.opens && cell.closes ? (
                <span className="mtn-calendar__hours" aria-hidden="true">
                    <span>{cell.opens}</span>
                    <span>–{cell.closes}</span>
                </span>
            ) : cell.status === "closed" ? (
                <span className="mtn-calendar__hours" aria-hidden="true">
                    {cell.closure ? <ClosedIcon /> : null}
                    <span className="mtn-calendar__closed">{closedLabel}</span>
                </span>
            ) : null}
            {names[0] ? (
                <span className="mtn-calendar__event" aria-hidden="true">
                    {names[0]}
                </span>
            ) : null}
            {names.length > 1 ? (
                <span className="mtn-calendar__more" aria-hidden="true">
                    +{names.length - 1}
                </span>
            ) : null}
            <span className="mtn-visually-hidden">
                {`${cell.label}: ${cell.summary}`}
                {names.length ? `. ${eventsLabel}: ${names.join(", ")}` : ""}
            </span>
        </>
    );
    if (!selectable(cell)) {
        return <span className="mtn-calendar__day">{content}</span>;
    }
    return (
        <button
            type="button"
            className="mtn-calendar__day"
            aria-pressed={pressed}
            onClick={onSelect}
        >
            {content}
        </button>
    );
}

function DayDetails({
    cell,
    today,
    messages,
}: {
    cell: CalendarCell;
    today: string;
    messages: CalendarMessages;
}) {
    return (
        <div className="mtn-calendar__details" data-status={cell.status}>
            <p className="mtn-calendar__details-date">
                {cell.date === today ? messages["calendar.today"] : cell.label}
            </p>
            <p className="mtn-calendar__details-summary">{cell.summary}</p>
            {cell.events?.length ? (
                <div className="mtn-calendar__group mtn-calendar__events">
                    <p className="mtn-calendar__group-label">
                        {messages["calendar.events"]}
                    </p>
                    <ul>
                        {cell.events.map((event) => (
                            <li key={event.href}>
                                <a href={event.href}>{event.title}</a>
                                {event.time ? <span>{event.time}</span> : null}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            <DayHours label={messages["hoursPage.lifts"]} items={cell.lifts} />
            <DayHours
                label={messages["hoursPage.amenities"]}
                items={cell.amenities}
            />
        </div>
    );
}

/** Lifts' or amenities' hours on the chosen day, under their label. */
function DayHours({
    label,
    items,
}: {
    label: string;
    items: CalendarHours[] | undefined;
}) {
    if (!items?.length) return null;
    return (
        <div className="mtn-calendar__group">
            <p className="mtn-calendar__group-label">{label}</p>
            <dl className="mtn-calendar__hours-list">
                {items.map((item) => (
                    <div
                        key={item.id}
                        data-closed={item.closed ? "" : undefined}
                    >
                        <dt>
                            {item.icon ? (
                                <LiftIconGlyph icon={item.icon} />
                            ) : null}
                            <span>{item.name}</span>
                        </dt>
                        <dd>{item.hours}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function Chevron({ flip = false }: { flip?: boolean }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={flip ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
        </svg>
    );
}

/** Lucide's x, for a day closed for a reason. */
function ClosedIcon() {
    return (
        <svg
            className="mtn-calendar__closed-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    );
}
