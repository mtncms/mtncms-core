/** Theme colors: the defaults, and readable text on each. */

/** The dark mode's defaults (`darkModeCss()`), by the same field names. */
export const DEFAULT_DARK_COLORS = {
    darkBackgroundColor: "#131927",
    darkTextColor: "#e7ebf4",
    darkPrimaryColor: "#d0defd",
} as const;

/**
 * The default theme's colors, as tokens.css sets them, by Site settings'
 * theme field names, and the dark mode's. The admin shows them in place of
 * an empty field.
 */
export const DEFAULT_COLORS = {
    ...DEFAULT_DARK_COLORS,
    primaryColor: "#14244b",
    accentColor: "#2a51b8",
    inverseColor: "#060c1e",
    backgroundColor: "#f5f6fa",
    textColor: "#0d1a2d",
    palette1: "#7fcfa9",
    palette2: "#ffc15e",
    palette3: "#c2b2ee",
    palette4: "#b1caff",
} as const;

export type ThemeColor = keyof typeof DEFAULT_COLORS;

export const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** A hex color in six digits, for `<input type="color">`. */
export function fullHex(hex: string): string {
    const digits = hex.slice(1);
    return digits.length === 3
        ? `#${[...digits].map((digit) => digit + digit).join("")}`.toLowerCase()
        : hex.toLowerCase();
}

const LIGHT_TEXT = "#ffffff";
const DARK_TEXT = "#0d1a2d";

/**
 * Text color for a background: white wherever it's readable (WCAG AA),
 * otherwise whichever of white and near-black contrasts more.
 */
export function readableOn(background: string): string {
    if (holdsWhiteText(background)) return LIGHT_TEXT;
    return contrast(background, LIGHT_TEXT) >= contrast(background, DARK_TEXT)
        ? LIGHT_TEXT
        : DARK_TEXT;
}

/** Whether white text on a background meets WCAG AA (4.5:1). */
export function holdsWhiteText(background: string): boolean {
    return contrast(background, LIGHT_TEXT) >= 4.5;
}

/** The WCAG contrast ratio of two hex colors, from 1 to 21. */
export function contrast(a: string, b: string): number {
    const [lighter, darker] = [luminance(a), luminance(b)].sort(
        (x, y) => y - x
    );
    return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
    const [r, g, b] = linearRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function linearRgb(hex: string): [number, number, number] {
    const full = fullHex(hex).slice(1);
    const [r, g, b] = [0, 2, 4].map((start) => {
        const channel = parseInt(full.slice(start, start + 2), 16) / 255;
        return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return [r, g, b];
}

/** A hex color in OKLab: lightness, a and b. */
function oklab(hex: string): [number, number, number] {
    const [r, g, b] = linearRgb(hex);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

/** A hex color's OKLCH chroma and hue (in radians). */
function chromaAndHue(hex: string): { chroma: number; hue: number } {
    const [, a, b] = oklab(hex);
    return { chroma: Math.hypot(a, b), hue: Math.atan2(b, a) };
}

/** An OKLCH color as hex, its channels clamped to what sRGB can show. */
function oklchHex(lightness: number, chroma: number, hue: number): string {
    return oklabHex(lightness, chroma * Math.cos(hue), chroma * Math.sin(hue));
}

/** An OKLab color as hex, its channels clamped to what sRGB can show. */
function oklabHex(lightness: number, a: number, b: number): string {
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const channels = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((linear) => {
        const value = Math.min(1, Math.max(0, linear));
        const encoded =
            value <= 0.0031308
                ? 12.92 * value
                : 1.055 * value ** (1 / 2.4) - 0.055;
        return Math.round(encoded * 255)
            .toString(16)
            .padStart(2, "0");
    });
    return `#${channels.join("")}`;
}

/**
 * The accent as drawn on a surface: itself where it reads, otherwise a light
 * shade of it on a dark surface or a deep one on a light surface. A deep
 * accent on the dark header, footer or page takes the light shade.
 */
export function accentOn(accent: string, surface: string): string {
    if (contrast(accent, surface) >= TEXT_CONTRAST) return accent;
    const { chroma, hue } = chromaAndHue(accent);
    return readableOn(surface) === LIGHT_TEXT
        ? oklchHex(0.84, Math.min(chroma, 0.08), hue)
        : oklchHex(0.45, Math.min(chroma, 0.17), hue);
}

/**
 * The accent as a filled button on a surface: itself wherever its own label
 * reads on it, since the label, not the fill's edge, is what makes it a
 * button, as long as it still stands apart from the surface (a navy accent
 * on a navy footer would vanish into it); otherwise the accent as drawn on
 * the surface (`accentOn()`).
 */
export function accentFillOn(accent: string, surface: string): string {
    return contrast(accent, readableOn(accent)) >= TEXT_CONTRAST &&
        contrast(accent, surface) >= FILL_CONTRAST
        ? accent
        : accentOn(accent, surface);
}

/** The contrast text needs (WCAG AA). */
export const TEXT_CONTRAST = 4.5;

/**
 * The contrast a filled button or badge needs against the surface it's on to
 * read as a shape. The default accent on the dark header is just over it.
 */
const FILL_CONTRAST = 2;

/** A theme color field: one of the colors, or the nav color. */
export type ThemeColorField = ThemeColor | "navColor";

/**
 * Where the theme puts text against each color, for the admin to warn about
 * pairs that don't read: text on the color (white or dark, whichever
 * `readableOn()` picks), or the color against another as text and its
 * background. Each pair is checked on one field only.
 */
const TEXT_PAIRS: Partial<
    Record<
        ThemeColorField,
        {
            /** Text goes on it. */
            holdsText?: boolean;
            against?: { name: ThemeColorField; use: ContrastUse }[];
        }
    >
> = {
    primaryColor: {
        holdsText: true,
        against: [
            {
                name: "backgroundColor",
                use: "Headings and links on the background",
            },
        ],
    },
    navColor: { holdsText: true },
    accentColor: { holdsText: true },
    textColor: {
        against: [
            { name: "backgroundColor", use: "Body text on the background" },
        ],
    },
    palette1: { holdsText: true },
    palette2: { holdsText: true },
    palette3: { holdsText: true },
    palette4: { holdsText: true },
    darkPrimaryColor: {
        holdsText: true,
        against: [
            {
                name: "darkBackgroundColor",
                use: "Headings and links on the background",
            },
        ],
    },
    darkTextColor: {
        against: [
            { name: "darkBackgroundColor", use: "Body text on the background" },
        ],
    },
};

/** What a pair of colors is used for, in the admin's warnings. */
export type ContrastUse =
    | "Text on this color"
    | "Headings and links on the background"
    | "Body text on the background"
    | "Muted text on the background"
    | "Body text on cards"
    | "Muted text on cards"
    | "Headings and links on cards"
    | "Muted text and cards on this color";

export interface ContrastWarning {
    use: ContrastUse;
    /** The pair's contrast, as `x:1`. */
    ratio: number;
    /** For text on the color: the shade that would help it. */
    shade?: "darker" | "lighter";
}

/**
 * The color a theme field gives the site: its own, or while it's empty the
 * one it follows (the nav color follows the primary) or the default.
 */
export function themeColorOf(
    values: Partial<Record<ThemeColorField, unknown>>,
    name: ThemeColorField
): string {
    const value = values[name];
    if (typeof value === "string" && HEX_COLOR.test(value)) return value;
    return name === "navColor"
        ? themeColorOf(values, "primaryColor")
        : DEFAULT_COLORS[name];
}

/**
 * The pairs a theme field is part of whose text wouldn't read, given the
 * theme's colors as Site settings has them. Empty when they all do.
 */
export function contrastWarnings(
    name: ThemeColorField,
    values: Partial<Record<ThemeColorField, unknown>>
): ContrastWarning[] {
    const pairs = TEXT_PAIRS[name];
    if (!pairs) return [];
    const color = themeColorOf(values, name);
    const warnings: ContrastWarning[] = [];
    // An empty nav color is the primary's, which is checked there.
    const own =
        name !== "navColor" || color !== themeColorOf(values, "primaryColor");
    if (pairs.holdsText && own) {
        const text = readableOn(color);
        const ratio = contrast(color, text);
        if (ratio < TEXT_CONTRAST) {
            warnings.push({
                use: "Text on this color",
                ratio,
                shade: text === LIGHT_TEXT ? "darker" : "lighter",
            });
        }
    }
    for (const other of pairs.against ?? []) {
        const ratio = contrast(color, themeColorOf(values, other.name));
        if (ratio < TEXT_CONTRAST) warnings.push({ use: other.use, ratio });
    }
    // What tokens.css mixes from the colors, while the pairs above read:
    // where they don't, these fail with them and fixing them fixes these.
    if (warnings.length) return warnings;
    if (pairs.holdsText && own) {
        // A section in the color: what tokens.css mixes from it
        const section = colorSection(color, name === "accentColor");
        const ratio = Math.min(
            section.mutedOnBackground,
            section.textOnCards,
            section.mutedOnCards
        );
        if (ratio < TEXT_CONTRAST) {
            warnings.push({ use: "Muted text and cards on this color", ratio });
        }
    }
    for (const check of CARD_CHECKS[name] ?? []) {
        const ratio = Math.min(
            ...pageSections(values, check.dark).map(
                (section) => section[check.pair]
            )
        );
        if (ratio < TEXT_CONTRAST) warnings.push({ use: check.use, ratio });
    }
    return warnings;
}

/**
 * `amount` (0 to 1) of one color in another, as tokens.css's
 * `color-mix(in oklab, color amount, base)`.
 */
function mix(color: string, amount: number, base: string): string {
    const from = oklab(base);
    const to = oklab(color);
    const [lightness, a, b] = from.map(
        (channel, i) => channel + (to[i] - channel) * amount
    );
    return oklabHex(lightness, a, b);
}

/**
 * A card in a colored section (tokens.css's `--mtn-color-raised` on a
 * tone): its color a little lighter, `oklch(from … l + 0.07 c h)`.
 */
function lighter(color: string): string {
    const [lightness, a, b] = oklab(color);
    return oklabHex(Math.min(1, lightness + 0.07), a, b);
}

/** The worst contrast of a section's text, as tokens.css derives it. */
interface SectionContrast {
    /** Muted text on the section's own background. */
    mutedOnBackground: number;
    /** Text on its cards: the surface and raised ones. */
    textOnCards: number;
    /** Muted text on its cards. */
    mutedOnCards: number;
    /** Headings and links on its cards. */
    linksOnCards: number;
}

/**
 * A section's contrasts from its background, text, links and raised card
 * color, mixed as tokens.css's derived colors are: muted text 72% of the
 * text (or all of it), the surface 5%.
 */
function section(
    background: string,
    text: string,
    link: string,
    raised: string,
    muted = mix(text, 0.72, background)
): SectionContrast {
    const cards = [mix(text, 0.05, background), raised];
    const worst = (color: string) =>
        Math.min(...cards.map((card) => contrast(color, card)));
    return {
        mutedOnBackground: contrast(muted, background),
        textOnCards: worst(text),
        mutedOnCards: worst(muted),
        linksOnCards: worst(link),
    };
}

/**
 * A section in a theme color, its text and links whichever of white and
 * dark reads on it. The accent's muted text is its text (tokens.css).
 */
function colorSection(color: string, accent: boolean): SectionContrast {
    const text = readableOn(color);
    return section(
        color,
        text,
        text,
        lighter(color),
        accent ? text : undefined
    );
}

/**
 * The page's sections in light or dark mode: the page, its cards a mix
 * toward white (light) or the text (dark), and a Light section in it
 * (`--mtn-color-surface-base`, 9% of the brand color), counted as a card
 * of the page's.
 */
function pageSections(
    values: Partial<Record<ThemeColorField, unknown>>,
    dark: boolean
): SectionContrast[] {
    const color = (name: ThemeColorField) => themeColorOf(values, name);
    const background = color(dark ? "darkBackgroundColor" : "backgroundColor");
    const text = color(dark ? "darkTextColor" : "textColor");
    const link = color(dark ? "darkPrimaryColor" : "primaryColor");
    const raised = dark
        ? mix(text, 0.07, background)
        : mix(background, 0.3, "#ffffff");
    const light = mix(link, 0.09, background);
    const page = section(background, text, link, raised);
    const inLight = section(light, text, link, lighter(light));
    return [
        page,
        {
            mutedOnBackground: page.mutedOnBackground,
            textOnCards: Math.min(contrast(text, light), inLight.textOnCards),
            mutedOnCards: Math.min(
                inLight.mutedOnBackground,
                inLight.mutedOnCards
            ),
            linksOnCards: Math.min(contrast(link, light), inLight.linksOnCards),
        },
    ];
}

/**
 * The page's text on what tokens.css mixes for it, by the field each pair
 * is checked on: the text color's own and the brand color's, in light and
 * dark mode.
 */
const CARD_CHECKS: Partial<
    Record<
        ThemeColorField,
        { pair: keyof SectionContrast; use: ContrastUse; dark: boolean }[]
    >
> = Object.fromEntries(
    [false, true].flatMap((dark) => [
        [
            dark ? "darkTextColor" : "textColor",
            [
                {
                    pair: "mutedOnBackground",
                    use: "Muted text on the background",
                    dark,
                },
                { pair: "textOnCards", use: "Body text on cards", dark },
                { pair: "mutedOnCards", use: "Muted text on cards", dark },
            ],
        ],
        [
            dark ? "darkPrimaryColor" : "primaryColor",
            [
                {
                    pair: "linksOnCards",
                    use: "Headings and links on cards",
                    dark,
                },
            ],
        ],
    ])
);
