/**
 * An amenity's menus, on its page: each a printed menu's sections of
 * items, with their prices across from their names, or a PDF to open.
 * Several menus (lunch, après) are tabs, the first shown.
 */

import type { DietaryTag, Menu, MenuItem, MenuSection } from "../data/types.ts";
import type { RenderContext } from "./context.ts";
import { formatHours, formatMonthDay, formatWeekdays } from "./format.ts";
import { Icon, type IconName } from "./icons.tsx";
import { MenuSectionLink, MenuTabs } from "./MenuTabs.tsx";

/** What the menus read of the page. */
type MenuContext = Pick<RenderContext, "t" | "locale" | "language">;

/**
 * Each dietary tag's icon, beside its name so it's quicker to spot. Halal
 * and kosher have none that reads clearly.
 */
const DIETARY_ICONS: Partial<Record<DietaryTag, IconName>> = {
    vegetarian: "leaf",
    vegan: "vegan",
    gluten_free: "wheatOff",
    dairy_free: "milkOff",
    nut_free: "nutOff",
    spicy: "flame",
};

/** The anchor the menus' section has, for links to it. */
export const MENUS_ANCHOR = "menus";

/** The section of `menus` for an amenity's page, or nothing without any. */
export function AmenityMenus({
    menus,
    context,
}: {
    menus: Menu[];
    context: MenuContext;
}) {
    const shown = menus.filter(
        (menu) => menu.pdf || menu.sections.some((s) => s.items.length)
    );
    if (!shown.length) return null;
    const { t } = context;
    const heading = t("menus.heading");
    // PDFs alone are a short list of links: nothing to switch between.
    const tabbed = shown.length > 1 && shown.some((menu) => !menu.pdf);

    return (
        <section
            className="mtn-menus"
            data-block="amenity-menus"
            id={MENUS_ANCHOR}
            aria-labelledby={`${MENUS_ANCHOR}-heading`}
        >
            <h2 id={`${MENUS_ANCHOR}-heading`}>{heading}</h2>
            {tabbed ? (
                <MenuTabs
                    label={heading}
                    tabs={shown.map((menu) => ({
                        key: menu.id,
                        label: menu.name,
                    }))}
                >
                    {shown.map((menu) => (
                        <MenuPanel
                            key={menu.id}
                            menu={menu}
                            context={context}
                        />
                    ))}
                </MenuTabs>
            ) : shown.every((menu) => menu.pdf) ? (
                <ul className="mtn-menus__files">
                    {shown.map((menu) => (
                        <li key={menu.id}>
                            <MenuPanel menu={menu} context={context} />
                        </li>
                    ))}
                </ul>
            ) : (
                <MenuPanel menu={shown[0]} context={context} />
            )}
        </section>
    );
}

function MenuPanel({ menu, context }: { menu: Menu; context: MenuContext }) {
    if (menu.pdf)
        return <PdfMenu menu={menu} pdf={menu.pdf} context={context} />;
    const price = menuPriceFormat(menu, context.locale);
    const namedSections = menu.sections.filter(
        (section) => section.name && section.items.length
    );
    return (
        <div
            className="mtn-menu"
            data-menu={menu.id}
            lang={menuLanguage(menu, context)}
        >
            <MenuHead menu={menu} context={context} />
            {namedSections.length >= 3 ? (
                <nav
                    className="mtn-menu__jump"
                    aria-label={context.t("menus.sections")}
                >
                    {namedSections.map((section) => (
                        <MenuSectionLink
                            key={section.id}
                            href={`#${sectionAnchor(menu, section)}`}
                        >
                            {section.name}
                        </MenuSectionLink>
                    ))}
                </nav>
            ) : null}
            {menu.sections
                .filter((section) => section.items.length)
                .map((section) => (
                    <section
                        key={section.id}
                        className="mtn-menu__section"
                        id={sectionAnchor(menu, section)}
                    >
                        {section.name ? <h3>{section.name}</h3> : null}
                        {section.description ? (
                            <p className="mtn-menu__section-note">
                                {section.description}
                            </p>
                        ) : null}
                        <ul className="mtn-menu__items">
                            {section.items.map((item) => (
                                <MenuEntry
                                    key={item.id}
                                    item={item}
                                    price={price}
                                    context={context}
                                />
                            ))}
                        </ul>
                    </section>
                ))}
        </div>
    );
}

/** The menu's description, and when it's served. */
function MenuHead({ menu, context }: { menu: Menu; context: MenuContext }) {
    const served = servingTimes(menu, context);
    const season = seasonText(menu, context);
    if (!menu.description && !served.length && !season) return null;
    return (
        <div className="mtn-menu__head">
            {menu.description ? (
                <p className="mtn-menu__description">{menu.description}</p>
            ) : null}
            {served.length || season ? (
                <ul className="mtn-menu__when">
                    {served.map((text, index) => (
                        <li key={index}>
                            <Icon name="clock" />
                            <span>{text}</span>
                        </li>
                    ))}
                    {season ? (
                        <li>
                            <Icon name="calendar" />
                            <span>{season}</span>
                        </li>
                    ) : null}
                </ul>
            ) : null}
        </div>
    );
}

function MenuEntry({
    item,
    price,
    context,
}: {
    item: MenuItem;
    price: (amount: number) => string;
    context: MenuContext;
}) {
    const { t } = context;
    const tags: { tag: DietaryTag; text: string; option?: boolean }[] = [
        ...item.dietary.map((tag) => ({
            tag,
            text: dietaryLabel(tag, context),
        })),
        ...item.dietaryOptions.map((tag) => ({
            tag,
            text: t("menus.onRequest", { tag: dietaryLabel(tag, context) }),
            option: true,
        })),
    ];
    const allergens = item.allergens.map((allergen) =>
        t(`allergen.${allergen}`)
    );
    return (
        <li
            className="mtn-menu__item"
            data-featured={item.featured ? "" : undefined}
            data-sold-out={item.soldOut ? "" : undefined}
        >
            <div className="mtn-menu__item-body">
                <div className="mtn-menu__item-head">
                    <h4>
                        {item.featured ? (
                            // A star, which says what it means to screen
                            // readers and on hover.
                            <span
                                className="mtn-menu__star"
                                role="img"
                                aria-label={t("menus.featured")}
                                title={t("menus.featured")}
                            >
                                <Icon name="star" />
                            </span>
                        ) : null}
                        {item.name}
                    </h4>
                    {item.price != null ? (
                        <>
                            <span
                                className="mtn-menu__leader"
                                aria-hidden="true"
                            />
                            <span className="mtn-menu__price">
                                {price(item.price)}
                            </span>
                        </>
                    ) : null}
                </div>
                {item.description ? (
                    <p className="mtn-menu__item-description">
                        {item.description}
                    </p>
                ) : null}
                {item.variants.length ? (
                    <ul className="mtn-menu__variants">
                        {item.variants.map((variant, index) => (
                            <li key={index}>
                                <span>{variant.label}</span>{" "}
                                <span className="mtn-menu__price">
                                    {price(variant.price)}
                                </span>
                            </li>
                        ))}
                    </ul>
                ) : null}
                {item.soldOut || tags.length || item.labels.length ? (
                    <ul className="mtn-menu__tags">
                        {item.soldOut ? (
                            <li data-tag="sold-out">{t("menus.soldOut")}</li>
                        ) : null}
                        {tags.map(({ tag, text, option }) => (
                            <li
                                key={`${tag}${option ? "-option" : ""}`}
                                data-tag={tag}
                                data-option={option ? "" : undefined}
                            >
                                {DIETARY_ICONS[tag] ? (
                                    <Icon name={DIETARY_ICONS[tag]} />
                                ) : null}
                                {text}
                            </li>
                        ))}
                        {item.labels.map((label, index) => (
                            <li key={`label-${index}`} data-tag="label">
                                {label}
                            </li>
                        ))}
                    </ul>
                ) : null}
                {allergens.length ? (
                    <p className="mtn-menu__allergens">
                        {t("menus.allergens", {
                            list: listFormat(allergens, context.locale),
                        })}
                    </p>
                ) : null}
            </div>
            {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- the source's own image host
                <img
                    className="mtn-menu__photo"
                    src={item.imageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={96}
                    height={96}
                />
            ) : null}
        </li>
    );
}

/**
 * A PDF menu: a card with its name, when it's served and its language,
 * which opens the PDF in a new tab, like the site's other linked cards.
 */
function PdfMenu({
    menu,
    pdf,
    context,
}: {
    menu: Menu;
    pdf: NonNullable<Menu["pdf"]>;
    context: MenuContext;
}) {
    const { t } = context;
    const details = [
        ...servingTimes(menu, context),
        otherLanguage(pdf.language, context),
    ].filter(Boolean);
    return (
        <div className="mtn-menu-file" data-menu={menu.id}>
            <span className="mtn-menu-file__icon">
                <Icon name="fileText" />
            </span>
            <p className="mtn-menu-file__name">{menu.name}</p>
            {details.length ? (
                <p className="mtn-menu-file__details">{details.join(" · ")}</p>
            ) : null}
            {menu.description ? (
                <p className="mtn-menu-file__description">{menu.description}</p>
            ) : null}
            <a
                className="mtn-card-link"
                href={pdf.url}
                target="_blank"
                rel="noopener noreferrer"
                type="application/pdf"
                hrefLang={pdf.language}
            >
                {t("menus.viewPdf")}
                <Icon name="chevron" />
            </a>
        </div>
    );
}

/**
 * The menu's prices, as locals write them: "$18.50" and "$14.00" when any
 * has cents, so they line up, else "$18" and "$14".
 */
export function menuPriceFormat(
    menu: Pick<Menu, "currency" | "sections">,
    locale: string
): (amount: number) => string {
    const amounts = menu.sections.flatMap((section) =>
        section.items.flatMap((item) => [
            ...(item.price != null ? [item.price] : []),
            ...item.variants.map((variant) => variant.price),
        ])
    );
    const whole = amounts.every((amount) => Number.isInteger(amount));
    let format: Intl.NumberFormat;
    try {
        format = new Intl.NumberFormat(locale, {
            style: "currency",
            currency: menu.currency || "USD",
            currencyDisplay: "narrowSymbol",
            ...(whole && {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
            }),
        });
    } catch {
        return (amount) => `${menu.currency} ${amount}`.trim();
    }
    return (amount) => format.format(amount);
}

/** When it's served: "Every day, 11:00 AM – 3:00 PM", one per window. */
function servingTimes(menu: Menu, context: MenuContext): string[] {
    return menu.servedAt.map((window) =>
        [
            formatWeekdays(window.days, context.t),
            formatHours(
                { opens: window.opens, closes: window.closes },
                context.locale
            ),
        ]
            .filter(Boolean)
            .join(", ")
    );
}

/** "Until Mar 31", "From Dec 1", or both. */
function seasonText(menu: Menu, context: MenuContext): string | undefined {
    const { t, locale } = context;
    // Dates at noon UTC, so every time zone has the same day.
    const date = (value: string) =>
        formatMonthDay(`${value}T12:00:00Z`, "UTC", locale);
    const { validFrom, validUntil } = menu;
    if (validFrom && validUntil) {
        return t("menus.dates", {
            from: date(validFrom),
            until: date(validUntil),
        });
    }
    if (validUntil) return t("menus.until", { date: date(validUntil) });
    if (validFrom) return t("menus.from", { date: date(validFrom) });
    return undefined;
}

function dietaryLabel(tag: DietaryTag, context: MenuContext): string {
    return context.t(`dietary.${tag}`);
}

/** The menu's language, when it isn't the page's (not translated yet). */
function menuLanguage(menu: Menu, context: MenuContext): string | undefined {
    return menu.language && !sameLanguage(menu.language, context.language)
        ? menu.language
        : undefined;
}

/** "In French", for a PDF that isn't in the page's language. */
function otherLanguage(
    language: string | undefined,
    context: MenuContext
): string | undefined {
    if (!language || sameLanguage(language, context.language)) return undefined;
    try {
        const name = new Intl.DisplayNames(context.locale, {
            type: "language",
        }).of(language);
        return name
            ? context.t("menus.inLanguage", { language: name })
            : undefined;
    } catch {
        return undefined;
    }
}

function sameLanguage(a: string, b: string): boolean {
    return a.slice(0, 2).toLowerCase() === b.slice(0, 2).toLowerCase();
}

function listFormat(items: string[], locale: string): string {
    try {
        return new Intl.ListFormat(locale, {
            type: "unit",
            style: "short",
        }).format(items);
    } catch {
        return items.join(", ");
    }
}

function sectionAnchor(menu: Menu, section: MenuSection): string {
    return `menu-${menu.id}-${section.id}`;
}
