import {
    accentFillOn,
    accentOn,
    holdsWhiteText,
    readableOn,
    themeColorOf,
} from "./color.ts";
import type { SiteTheme } from "./context.ts";

/**
 * Fixed colors chosen for a light page, as custom properties: what reads on
 * a dark page instead, and the light one back, for sections that stay light
 * in dark mode (the accent and the palette).
 */
const FIXED_COLORS = [
    ["--mtn-color-precipitation", "#6cb0f5", "#1460d2"],
    ["--mtn-weather-wet", "#6cb0f5", "#1460d2"],
    ["--mtn-weather-storm", "#9d96f5", "#4338ca"],
    // The calendar's text; the closed badges are filled, and read as they are.
    ["--mtn-calendar-closed", "#ff8a80", "#b42318"],
] as const;

/**
 * The page's `<meta name="color-scheme">`: both schemes with the theme's dark
 * mode on; otherwise the theme's one scheme, as `only`, so a browser that
 * darkens light pages itself (Safari's Adaptive Dark Mode) leaves it as
 * designed. A dark background makes it dark, for the browser's own controls
 * and scrollbars.
 */
export function colorScheme(theme: SiteTheme): string {
    if (theme.darkMode === "device") return "light dark";
    return holdsWhiteText(themeColorOf(theme, "backgroundColor"))
        ? "dark only"
        : "light only";
}

/**
 * The theme's dark mode, for visitors whose device is set to dark: nothing
 * unless the site turned it on. Unlayered like the rest of the theme, and
 * after it, so it replaces the light colors; a site's custom CSS still comes
 * last.
 *
 * The page's own colors change, with the primary and the accent drawn on it
 * (the accent in a shade that reads there, and accent buttons in the accent
 * itself wherever their label reads on it). The header, the hero, Brand
 * color sections and the weather card are the brand on purpose, so they keep
 * the light primary, and Accent sections and the palette's colors the light
 * accent; Dark sections and the footer are already dark, so they keep their
 * color.
 */
export function darkModeCss(theme: SiteTheme): string {
    if (theme.darkMode !== "device") return "";
    const background = themeColorOf(theme, "darkBackgroundColor");
    const text = themeColorOf(theme, "darkTextColor");
    const primary = themeColorOf(theme, "darkPrimaryColor");
    const brand = themeColorOf(theme, "primaryColor");
    const nav = themeColorOf(theme, "navColor");
    const lightAccent = themeColorOf(theme, "accentColor");
    const accent = accentOn(lightAccent, background);
    const fill = accentFillOn(lightAccent, background);
    const brandTokens = (color: string) =>
        `--mtn-color-primary-base:${color};--mtn-color-on-primary-base:${readableOn(color)};`;
    // The accent, for the tones that take the page's: its color and its
    // buttons' fill.
    const accentTokens = (color: string, fillColor: string) =>
        `--mtn-color-accent-base:${color};--mtn-color-on-accent-base:${readableOn(color)};` +
        `--mtn-color-accent-fill-base:${fillColor};--mtn-color-on-accent-fill-base:${readableOn(fillColor)};`;

    const accentOnly = theme.colorStyle === "accent";
    const paletteTokens = (color: string) =>
        ([1, 2, 3, 4] as const)
            .map(
                (n) =>
                    `--mtn-palette-${n}:${color};--mtn-color-on-palette-${n}:${readableOn(color)};`
            )
            .join("");

    const logoBacking =
        "--mtn-logo-backing:#ffffff;--mtn-logo-backing-padding:6px 10px;";

    const root = [
        "color-scheme:dark;",
        `--mtn-color-background:${background};`,
        `--mtn-color-text:${text};`,
        `--mtn-color-primary:${primary};`,
        `--mtn-color-on-primary:${readableOn(primary)};`,
        `--mtn-color-accent:${accent};`,
        `--mtn-color-on-accent:${readableOn(accent)};`,
        `--mtn-color-accent-fill:${fill};`,
        `--mtn-color-on-accent-fill:${readableOn(fill)};`,
        `--mtn-color-accent-tint:color-mix(in oklab,${accent} 18%,${background});`,
        `--mtn-color-raised:color-mix(in oklab,${text} 7%,${background});`,
        // Cards set into a colored card: black, which goes with any color
        // (the accent and palette stay light), as the page's dark may not.
        "--mtn-color-inset:#000000;",
        `--mtn-header-background:${nav};`,
        `--mtn-header-text:${readableOn(nav)};`,
        `--mtn-report-weather:linear-gradient(150deg,${brand},color-mix(in oklab,${brand} 75%,var(--mtn-palette-4)));`,
        `--mtn-report-weather-text:${readableOn(brand)};`,
        // Trail signs keep their colors, with a white outline to read.
        "--mtn-sign-stroke:#ffffff;",
        "--mtn-sign-stroke-width:1.25;",
        // On a card set into a colored one, too (`--mtn-color-inset`).
        "--mtn-sign-stroke-inset:#ffffff;",
        "--mtn-sign-stroke-width-inset:1.25;",
        // Accent only's palette is the accent as drawn on the dark page, as
        // the four colors are light enough to draw with there: a deep
        // accent's card placeholders and gauges would vanish into it.
        ...(accentOnly ? [paletteTokens(accent)] : []),
        ...FIXED_COLORS.map(([name, dark]) => `${name}:${dark};`),
        // Logos are mostly made for a light background.
        logoBacking,
        // An amenity's logo, straight on the light page, is on a tile of
        // that page's background here: it's made for it.
        `--mtn-amenity-logo-background:${themeColorOf(theme, "backgroundColor")};`,
        "--mtn-amenity-logo-padding:var(--mtn-space-3);",
    ].join("");

    const restored = FIXED_COLORS.map(
        ([name, , light]) => `${name}:${light};`
    ).join("");

    return (
        "@media (prefers-color-scheme:dark){" +
        `:root{${root}}` +
        `[data-tone="primary"],[data-tone="accent"],[data-tone^="palette-"]{${brandTokens(brand)}}` +
        // The accent tone and the palette stay light, in the light accent.
        `[data-tone="accent"],[data-tone^="palette-"]{${restored}${accentTokens(lightAccent, lightAccent)}--mtn-sign-stroke:initial;--mtn-sign-stroke-width:initial;}` +
        // Accent only's palette is the dark page's only on the page: colored
        // sections and the header look the same in both modes, so theirs is
        // the light accent (quick links on a Brand color section, say), and
        // a Light card in one takes the page's back. Without specificity, so
        // what's on the accent still takes its text color (`themeCss()`).
        (accentOnly
            ? `:where([data-tone]:not([data-tone="surface"]),.mtn-header){${paletteTokens(lightAccent)}}` +
              `[data-tone="surface"]{${paletteTokens(accent)}}`
            : "") +
        // Colored sections look the same in both modes, so a logo there
        // already suits them (a white one on Dark, say).
        '[data-tone]:not([data-tone="surface"]){--mtn-logo-backing:initial;--mtn-logo-backing-padding:initial;}' +
        // A Light card takes the page's colors, even in a colored section.
        `[data-tone="surface"]{${brandTokens(primary)}${accentTokens(accent, fill)}${logoBacking}}` +
        "}"
    );
}
