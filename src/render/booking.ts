/**
 * Booking an amenity, from its booking link in the data source
 * (`Amenity.bookingUrl`): a plain link, or, to book a stay, a template in
 * Google Hotel Ads' variables, e.g.
 * `?arrive=(CHECKINYEAR)-(CHECKINMONTH)-(CHECKINDAY)&nights=(LENGTH)`,
 * the format booking engines already fill for Google's hotel search. The
 * booking form fills a template with the guest's stay.
 *
 * Shared by the server and the form in the browser.
 */

import type { MessageKey } from "../i18n/translator.ts";

/** What the guest chose. */
export interface Stay {
    /** "YYYY-MM-DD" */
    checkIn: string;
    nights: number;
    adults: number;
    children: number;
}

/** The variables a template can use, each a number or the language. */
export const BOOKING_VARIABLES = [
    "CHECKINYEAR",
    "CHECKINMONTH",
    "CHECKINDAY",
    "CHECKOUTYEAR",
    "CHECKOUTMONTH",
    "CHECKOUTDAY",
    "LENGTH",
    "NUM-ADULTS",
    "NUM-CHILDREN",
    "NUM-GUESTS",
    "USER-LANGUAGE",
] as const;

type BookingVariable = (typeof BOOKING_VARIABLES)[number];

/** Upper-case words in parentheses, the variables' shape. */
const VARIABLE = /\(([A-Z][A-Z-]*)\)/g;

/** The variables in a template, in order, unknown ones too. */
export function templateVariables(template: string): string[] {
    return [...template.matchAll(VARIABLE)].map((match) => match[1]);
}

/**
 * Why a template can't be used, in English, or true. A template has to say
 * when the stay starts and how long it is.
 */
export function checkBookingTemplate(template: string): true | string {
    if (!isHttps(template))
        return "Use the booking page's full https:// address.";
    const variables = templateVariables(template);
    const unknown = variables.filter(
        (name) => !(BOOKING_VARIABLES as readonly string[]).includes(name)
    );
    if (unknown.length) {
        return "The link has a variable MtnCMS doesn't know.";
    }
    const has = (...names: BookingVariable[]) =>
        names.every((name) => variables.includes(name));
    if (!has("CHECKINYEAR", "CHECKINMONTH", "CHECKINDAY")) {
        return "Add the check-in date: (CHECKINYEAR), (CHECKINMONTH) and (CHECKINDAY).";
    }
    if (
        !has("LENGTH") &&
        !has("CHECKOUTYEAR", "CHECKOUTMONTH", "CHECKOUTDAY")
    ) {
        return "Add the length of the stay, (LENGTH), or the check-out date.";
    }
    return true;
}

/** What an amenity's booking link offers guests. */
export type BookingLink =
    /** A form for the stay, which fills the template. */
    | { template: string }
    /** A button to the booking page. */
    | { href: string };

/**
 * An amenity's booking link (`Amenity.bookingUrl`): a template the form
 * fills, or a page to link to as it is. Undefined for none, or one that
 * isn't usable.
 */
export function bookingLink(
    url: string | null | undefined
): BookingLink | undefined {
    const value = url?.trim();
    if (!value || !isHttps(value)) return undefined;
    if (!templateVariables(value).length) return { href: value };
    return checkBookingTemplate(value) === true
        ? { template: value }
        : undefined;
}

/** Which guests the form asks about: what the link can pass on. */
export function bookingGuests(template: string): {
    /** Adults, or guests without children. */
    adults: boolean;
    children: boolean;
} {
    const variables = templateVariables(template);
    return {
        adults:
            variables.includes("NUM-ADULTS") ||
            variables.includes("NUM-GUESTS"),
        children: variables.includes("NUM-CHILDREN"),
    };
}

/** The guest's stay, filled into the template. */
export function bookingUrl(
    template: string,
    stay: Stay,
    language: string
): string {
    const [year, month, day] = stay.checkIn.split("-");
    const [outYear, outMonth, outDay] = addDays(
        stay.checkIn,
        stay.nights
    ).split("-");
    const values: Record<BookingVariable, string | number> = {
        CHECKINYEAR: year,
        CHECKINMONTH: month,
        CHECKINDAY: day,
        CHECKOUTYEAR: outYear,
        CHECKOUTMONTH: outMonth,
        CHECKOUTDAY: outDay,
        LENGTH: stay.nights,
        "NUM-ADULTS": stay.adults,
        "NUM-CHILDREN": stay.children,
        "NUM-GUESTS": stay.adults + stay.children,
        "USER-LANGUAGE": language.slice(0, 2).toLowerCase(),
    };
    return template.replace(VARIABLE, (match, name: string) =>
        name in values ? String(values[name as BookingVariable]) : match
    );
}

/** "YYYY-MM-DD", `days` later. */
export function addDays(date: string, days: number): string {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days))
        .toISOString()
        .slice(0, 10);
}

/** Today's date somewhere, "YYYY-MM-DD". */
export function todayIn(timeZone: string, now = new Date()): string {
    // Swedish writes dates as ISO 8601 does.
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);
}

/** How many nights and guests the form allows. */
export const BOOKING_LIMITS = {
    nights: { min: 1, max: 30, start: 2 },
    adults: { min: 1, max: 12, start: 2 },
    children: { min: 0, max: 10, start: 0 },
} as const;

/** The form's wording. */
export const BOOKING_MESSAGES = [
    "booking.checkIn",
    "booking.nights",
    "booking.adults",
    "booking.guests",
    "booking.children",
    "booking.decrease",
    "booking.increase",
    "booking.submit",
] as const satisfies MessageKey[];

function isHttps(value: string): boolean {
    try {
        return new URL(value).protocol === "https:";
    } catch {
        return false;
    }
}
