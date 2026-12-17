import { AmenityFromJSON, MenuFromJSON } from "@mtnmanager/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Menu } from "./data/types.ts";
import { translator } from "./i18n/index.ts";
import { toAmenity, toMenu } from "./mtnmanager/source.ts";
import { changeOf } from "./mtnmanager/webhooks.ts";
import { AmenityMenus, menuPriceFormat } from "./render/menus.tsx";
import { showcaseMenus } from "./showcase/source.ts";

/** A menu as the API's JSON has it. */
function apiMenu(fields: Record<string, unknown> = {}) {
    return MenuFromJSON({
        uuid: "menu-1",
        amenity_uuid: "amenity-1",
        amenity_slug: "summit-grill",
        amenity_name: "Summit Grill",
        kind: "structured",
        language: "en",
        languages: ["en"],
        name: "Lunch",
        description: "",
        currency: "USD",
        availability: [],
        sections: [],
        pdf: null,
        ...fields,
    });
}

const burger = {
    uuid: "item-1",
    name: "Bison burger",
    description: "Brioche bun.",
    price: 1850,
    variants: [{ label: "Double", price: 2400 }],
    dietary: ["vegetarian", "a-tag-from-later"],
    dietary_options: ["vegan"],
    allergens: ["gluten", "milk"],
    labels: ["Local"],
    image_url: null,
    featured: true,
    sold_out: false,
};

describe("toMenu", () => {
    it("reads prices in the currency's units and days from Sunday", () => {
        const menu = toMenu(
            apiMenu({
                availability: [{ days: [0, 6], start: "11:00", end: "15:00" }],
                sections: [
                    {
                        uuid: "s-1",
                        name: "Mains",
                        description: "",
                        items: [burger],
                    },
                ],
            })
        );
        expect(menu.amenityId).toBe("amenity-1");
        expect(menu.servedAt).toEqual([
            { days: ["Sunday", "Saturday"], opens: "11:00", closes: "15:00" },
        ]);
        const [item] = menu.sections[0].items;
        expect(item.price).toBe(18.5);
        expect(item.variants).toEqual([{ label: "Double", price: 24 }]);
        // Tags MtnCMS doesn't know yet are left out.
        expect(item.dietary).toEqual(["vegetarian"]);
        expect(item.dietaryOptions).toEqual(["vegan"]);
    });

    it("knows currencies without cents", () => {
        const menu = toMenu(
            apiMenu({
                currency: "JPY",
                sections: [
                    { uuid: "s-1", name: "", description: "", items: [burger] },
                ],
            })
        );
        expect(menu.sections[0].items[0].price).toBe(1850);
    });

    it("reads a PDF menu's file", () => {
        const menu = toMenu(
            apiMenu({
                kind: "pdf",
                pdf: {
                    url: "https://cdn.example.com/menu.pdf",
                    file_name: "menu.pdf",
                    file_size: 240_000,
                    language: "fr",
                },
            })
        );
        expect(menu.pdf).toEqual({
            url: "https://cdn.example.com/menu.pdf",
            size: 240_000,
            language: "fr",
        });
    });
});

describe("toAmenity's booking link and logo", () => {
    const amenity = (booking_url: string, logo_url: string | null = null) =>
        toAmenity(
            AmenityFromJSON({
                logo_url,
                uuid: "a-1",
                name: "Hotel",
                slug: "hotel",
                description: "",
                category: "hotel",
                website: "",
                booking_url,
                status: "unknown",
                has_operating_hours: false,
                schedules: [],
            })
        );

    it("keeps a link, and leaves out none", () => {
        expect(amenity("https://book.example.com").bookingUrl).toBe(
            "https://book.example.com"
        );
        expect(amenity("")).not.toHaveProperty("bookingUrl");
    });

    it("keeps a logo, and leaves out none", () => {
        const logo = "https://cdn.example/amenity-logo/a-1.png";
        expect(amenity("", logo).logoUrl).toBe(logo);
        expect(amenity("")).not.toHaveProperty("logoUrl");
    });
});

describe("menu changes", () => {
    it("clear the pages that show amenities", () => {
        expect(changeOf(["amenity_menu"])).toEqual({
            kinds: [],
            facets: ["amenities"],
        });
    });
});

describe("menuPriceFormat", () => {
    const menu = (
        ...prices: number[]
    ): Pick<Menu, "currency" | "sections"> => ({
        currency: "USD",
        sections: [
            {
                id: "s",
                name: "",
                description: "",
                items: prices.map((price, index) => ({
                    id: String(index),
                    name: "",
                    description: "",
                    price,
                    variants: [],
                    dietary: [],
                    dietaryOptions: [],
                    allergens: [],
                    labels: [],
                    featured: false,
                    soldOut: false,
                })),
            },
        ],
    });

    it("leaves out cents when no price has any", () => {
        expect(menuPriceFormat(menu(14, 9), "en-US")(14)).toBe("$14");
    });

    it("shows every price's cents when one has them, so they line up", () => {
        const price = menuPriceFormat(menu(14, 18.5), "en-US");
        expect(price(14)).toBe("$14.00");
        expect(price(18.5)).toBe("$18.50");
    });
});

describe("AmenityMenus", () => {
    const context = {
        t: translator("en-US"),
        locale: "en-US",
        language: "en",
    };
    const render = (menus: Menu[]) =>
        renderToStaticMarkup(<AmenityMenus menus={menus} context={context} />);
    const [lunch, apres, , drinks, snacks] = showcaseMenus();

    it("shows nothing without menus", () => {
        expect(render([])).toBe("");
    });

    it("shows one menu without its name, and no buttons to switch", () => {
        const html = render([lunch]);
        expect(html).toContain('<h2 id="menus-heading">Menu</h2>');
        expect(html).not.toContain(">Lunch<");
        expect(html).not.toContain("aria-pressed");
        expect(html).toContain("Every day, 11:00 AM – 3:00 PM");
        // Three named sections: links to them.
        expect(html).toContain('class="mtn-menu__jump"');
    });

    it("details each item as a menu does", () => {
        const html = render([lunch]);
        expect(html).toContain("$18.50");
        // Every price has cents when one has.
        expect(html).toContain("$9.00");
        // A house special has a star, named for screen readers.
        expect(html).toMatch(
            /<h4><span class="mtn-menu__star" role="img" aria-label="House special"[^>]*><svg[^]*?<\/span>Bison burger<\/h4>/
        );
        expect(html).not.toContain("mtn-menu__featured");
        expect(html).toContain("Vegan on request");
        // Dietary tags have their icons; halal and kosher have none.
        expect(html).toMatch(
            /data-tag="vegan" data-option=""><svg[^]*?<\/svg>Vegan on request</
        );
        expect(html).toMatch(/data-tag="spicy"><svg[^]*?<\/svg>Spicy</);
        expect(html).toContain("Allergens: Gluten, Milk, Eggs");
        expect(html).toMatch(/data-sold-out="">.*Fish tacos.*Sold out/);
        expect(html).toContain("Pint");
    });

    it("switches between several menus, the first shown", () => {
        const html = render([lunch, apres, drinks]);
        // "Menu", however many.
        expect(html).toContain('<h2 id="menus-heading">Menu</h2>');
        expect(html).not.toContain("<hgroup>");
        const buttons = [
            ...html.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)</g),
        ];
        expect(buttons.map(([, pressed, name]) => [pressed, name])).toEqual([
            ["true", "Lunch"],
            ["false", "Après"],
            ["false", "Drinks"],
        ]);
        expect(html.match(/class="mtn-menus__panel" hidden=""/g)).toHaveLength(
            2
        );
    });

    it("shows PDF menus as cards, which open in a new tab, without switching", () => {
        const html = render([drinks, snacks]);
        expect(html).not.toContain("aria-pressed");
        expect(html).toContain('<h2 id="menus-heading">Menu</h2>');
        expect(html.match(/<li><div class="mtn-menu-file"/g)).toHaveLength(2);
        expect(html).toContain(
            'href="https://example.com/menus/apres-bar-drinks.pdf"'
        );
        expect(html).toContain('target="_blank"');
        // No file size or type.
        expect(html).not.toMatch(/kB|MB|>PDF/);
        // Nothing to say beside the name: no details line.
        expect(html).not.toContain("mtn-menu-file__details");
        expect(html).toMatch(/class="mtn-card-link"[^>]*>View menu<svg/);
    });

    it("names one PDF menu on its card alone", () => {
        const html = render([drinks]);
        expect(html).not.toContain("<hgroup>");
        expect(html).toContain('class="mtn-menu-file__name">Drinks</p>');
    });

    it("says what language a PDF is in when it isn't the page's", () => {
        const html = renderToStaticMarkup(
            <AmenityMenus
                menus={[{ ...drinks, pdf: { ...drinks.pdf!, language: "fr" } }]}
                context={context}
            />
        );
        expect(html).toContain('class="mtn-menu-file__details">In French</p>');
    });
});
