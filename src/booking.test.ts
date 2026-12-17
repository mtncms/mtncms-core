import { describe, expect, it } from "vitest";

import {
    addDays,
    bookingGuests,
    bookingLink,
    bookingUrl,
    checkBookingTemplate,
    todayIn,
} from "./render/booking.ts";
import { amenityButton } from "./render/views.tsx";

const stay = { checkIn: "2026-12-30", nights: 3, adults: 2, children: 1 };

describe("booking links", () => {
    it("fills a template's Google Hotel Ads variables", () => {
        const template =
            "https://book.example.com/search?in=(CHECKINYEAR)-(CHECKINMONTH)-(CHECKINDAY)&out=(CHECKOUTDAY)%2F(CHECKOUTMONTH)%2F(CHECKOUTYEAR)&n=(LENGTH)&a=(NUM-ADULTS)&c=(NUM-CHILDREN)&g=(NUM-GUESTS)&lang=(USER-LANGUAGE)";
        expect(bookingUrl(template, stay, "fr")).toBe(
            "https://book.example.com/search?in=2026-12-30&out=02%2F01%2F2027&n=3&a=2&c=1&g=3&lang=fr"
        );
    });

    it("reads a link as a form's template or a page to open", () => {
        const template =
            "https://book.example.com/?d=(CHECKINYEAR)-(CHECKINMONTH)-(CHECKINDAY)&n=(LENGTH)";
        expect(bookingLink(template)).toEqual({ template });
        expect(bookingLink(" https://book.example.com/lessons ")).toEqual({
            href: "https://book.example.com/lessons",
        });
    });

    it("has nothing without a usable link", () => {
        expect(bookingLink(undefined)).toBeUndefined();
        expect(bookingLink("")).toBeUndefined();
        expect(bookingLink("http://example.com")).toBeUndefined();
        expect(bookingLink("example.com")).toBeUndefined();
        // A template the form can't fill.
        expect(bookingLink("https://example.com/?n=(LENGTH)")).toBeUndefined();
    });

    it("checks a template says when the stay starts and how long it is", () => {
        const check = checkBookingTemplate;
        const start =
            "https://example.com/?d=(CHECKINYEAR)(CHECKINMONTH)(CHECKINDAY)";
        expect(check(`${start}&n=(LENGTH)`)).toBe(true);
        expect(
            check(`${start}&o=(CHECKOUTYEAR)(CHECKOUTMONTH)(CHECKOUTDAY)`)
        ).toBe(true);
        expect(check(`${start}`)).toMatch(/length of the stay/);
        expect(check("https://example.com/?n=(LENGTH)")).toMatch(/check-in/);
        expect(check(`${start}&n=(LENGTH)&x=(PARTNER-HOTEL-ID)`)).toMatch(
            /doesn't know/
        );
        expect(check("example.com")).toMatch(/https/);
    });

    it("asks about the guests the link passes on", () => {
        expect(bookingGuests("?a=(NUM-ADULTS)&c=(NUM-CHILDREN)")).toEqual({
            adults: true,
            children: true,
        });
        expect(bookingGuests("?g=(NUM-GUESTS)")).toEqual({
            adults: true,
            children: false,
        });
        expect(bookingGuests("?n=(LENGTH)")).toEqual({
            adults: false,
            children: false,
        });
    });

    it("counts days across months and years, and knows the resort's today", () => {
        expect(addDays("2027-02-27", 2)).toBe("2027-03-01");
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(
            todayIn("America/Denver", new Date("2026-12-31T05:00:00Z"))
        ).toBe("2026-12-30");
    });
});

describe("amenityButton", () => {
    const page = { href: "https://book.example.com/lessons" };
    const form = {
        template:
            "https://book.example.com/?d=(CHECKINYEAR)-(CHECKINMONTH)-(CHECKINDAY)&n=(LENGTH)",
    };
    const call = {
        label: "Call us",
        type: "custom" as const,
        url: "tel:+14065550123",
    };

    it("is the editor's link, over the booking page", () => {
        expect(amenityButton(call, page)).toEqual({ kind: "link" });
        expect(amenityButton(call, undefined)).toEqual({ kind: "link" });
    });

    it("is the booking page without one, with the editor's text if given", () => {
        expect(amenityButton(null, page)).toEqual({
            kind: "booking",
            href: page.href,
        });
        expect(
            amenityButton({ label: "Book a lesson", type: "custom" }, page)
        ).toEqual({ kind: "booking", href: page.href, label: "Book a lesson" });
    });

    it("is nothing for a booking form, or neither", () => {
        expect(amenityButton(null, form)).toBeUndefined();
        expect(
            amenityButton({ label: "Text only" }, undefined)
        ).toBeUndefined();
    });
});
