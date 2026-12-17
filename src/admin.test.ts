import type { CollectionConfig, Config, Field, GlobalConfig } from "payload";
import { describe, expect, it } from "vitest";

import { adminStrings } from "./admin/translate.ts";
import {
    ADMIN_STRINGS,
    adminLabel,
    adminText,
    KEPT,
    labelIn,
    type AdminString,
} from "./i18n/admin/index.ts";
import { de } from "./i18n/admin/de.ts";
import { LABELS } from "./i18n/admin/en.ts";
import { es } from "./i18n/admin/es.ts";
import { fr } from "./i18n/admin/fr.ts";
import { it as italian } from "./i18n/admin/it.ts";
import { mtnManagerSignIn } from "./mtnmanager/signIn.ts";
import { mtnCMS } from "./plugin.ts";
import { formatClock } from "./render/format.ts";
import { CLOCK_TIMES } from "./render/recurrence.ts";

/** The plugin's config, as `defineMtnConfig` builds it, for `locale`. */
function adminConfig(locale?: string, dataSource?: null) {
    return mtnCMS({
        resort: "demo",
        locale,
        dataSource,
        signIn: mtnManagerSignIn({ clientId: "site", clientSecret: "secret" }),
    })({
        collections: [
            {
                slug: "users",
                auth: true,
                admin: { group: "Site" },
                fields: [{ name: "name", type: "text" }],
            },
        ],
    } as unknown as Config) as Config & {
        collections: CollectionConfig[];
        globals: GlobalConfig[];
    };
}

function fieldNamed(fields: Field[], name: string): Field | undefined {
    for (const field of fields) {
        if ("name" in field && field.name === name) return field;
        const nested =
            "fields" in field && Array.isArray(field.fields)
                ? fieldNamed(field.fields, name)
                : field.type === "tabs"
                  ? fieldNamed(
                        field.tabs.flatMap((tab) => tab.fields),
                        name
                    )
                  : undefined;
        if (nested) return nested;
    }
    return undefined;
}

/** The English of every label in the config with translations. */
function translated(value: unknown, found = new Set<string>()): Set<string> {
    if (Array.isArray(value)) {
        for (const item of value) translated(item, found);
    } else if (value && typeof value === "object") {
        const record = value as Record<string, unknown>;
        if (typeof record.en === "string" && typeof record.fr === "string") {
            found.add(record.en);
        } else {
            for (const item of Object.values(record)) translated(item, found);
        }
    }
    return found;
}

const placeholders = (message: string) =>
    [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("the admin's dictionaries", () => {
    it.each([
        ["with MtnManager", undefined],
        ["without", null],
    ] as const)(
        "translate every label, description and option in the config %s",
        (_, dataSource) => {
            const english = [
                ...adminStrings(adminConfig(undefined, dataSource)),
            ].filter((string) => !KEPT.has(string));
            expect(english).toEqual([]);
        }
    );

    it("have no labels the configs don't use", () => {
        const used = translated([adminConfig(), adminConfig(undefined, null)]);
        // An event's times, which each language's clock writes, untranslated.
        for (const time of CLOCK_TIMES) {
            used.delete(formatClock(time, "en-US"));
        }
        expect([...used].sort()).toEqual([...LABELS].sort());
    });

    it.each([
        ["fr", fr],
        ["de", de],
        ["it", italian],
        ["es", es],
    ])("%s keeps every message's placeholders", (_, messages) => {
        for (const key of ADMIN_STRINGS) {
            expect([key, placeholders(messages[key])]).toEqual([
                key,
                placeholders(key),
            ]);
        }
    });

    it("gives a label in every language, or leaves it as it is", () => {
        expect(adminLabel("Background")).toEqual({
            en: "Background",
            fr: "Arrière-plan",
            de: "Hintergrund",
            it: "Sfondo",
            es: "Fondo",
        });
        expect(adminLabel("Facebook")).toBe("Facebook");
        expect(adminLabel("Trails")).toBe("Trails");
    });

    it("fills in a message's placeholders, in English for other languages", () => {
        const sync: AdminString = "Sync from {source}";
        expect(adminText("fr", sync, { source: "MtnManager" })).toBe(
            "Synchroniser depuis MtnManager"
        );
        expect(adminText("nl", sync, { source: "MtnManager" })).toBe(
            "Sync from MtnManager"
        );
        expect(adminText(undefined, "Not listed")).toBe("Not listed");
    });

    it("reads a label from the config in a language", () => {
        expect(labelIn({ en: "Primary", fr: "Principale" }, "fr")).toBe(
            "Principale"
        );
        expect(labelIn({ en: "Primary", fr: "Principale" }, "nl")).toBe(
            "Primary"
        );
        expect(labelIn("Primary", "fr")).toBe("Primary");
    });
});

describe("the admin", () => {
    it("is in Payload's languages that MtnCMS has, the site's by default", () => {
        expect(
            Object.keys(adminConfig().i18n?.supportedLanguages ?? {})
        ).toEqual(["en", "fr", "de", "it", "es"]);
        expect(adminConfig().i18n?.fallbackLanguage).toBe("en");
        expect(adminConfig("fr-CA").i18n?.fallbackLanguage).toBe("fr");
        expect(adminConfig("nl").i18n?.fallbackLanguage).toBe("en");
    });

    it("keeps the SEO and redirects plugins' translations", () => {
        const translations = adminConfig().i18n?.translations as
            Record<string, Record<string, unknown>> | undefined;
        expect(translations?.en?.["plugin-seo"]).toBeDefined();
        expect(translations?.fr?.["plugin-redirects"]).toBeDefined();
    });

    it("labels fields in every language, including those named only by their name", () => {
        const pages = adminConfig().collections.find(
            (collection) => collection.slug === "pages"
        )!;
        expect(fieldNamed(pages.fields, "layout")).toMatchObject({
            label: { en: "Layout", fr: "Mise en page" },
            labels: { singular: { en: "Layout" }, plural: { en: "Layouts" } },
        });
        expect(pages.labels).toMatchObject({
            singular: { de: "Seite" },
            plural: { de: "Seiten" },
        });
        expect(pages.admin?.group).toMatchObject({ it: "Contenuti" });
    });

    it("shows validation messages in the editor's language", async () => {
        const pages = adminConfig().collections.find(
            (collection) => collection.slug === "pages"
        )!;
        const slug = fieldNamed(pages.fields, "slug") as {
            validate: (value: unknown, options: unknown) => unknown;
        };
        const request = (language: string) => ({
            req: {
                i18n: { language },
                locale: "en",
                payload: { config: { localization: { defaultLocale: "en" } } },
            },
        });
        expect(await slug.validate("Trail Map", request("es"))).toBe(
            "Usa letras minúsculas, números y guiones, por ejemplo mapa-de-pistas."
        );
        expect(await slug.validate("Trail Map", request("en"))).toMatch(
            /^Use lowercase letters/
        );
        expect(await slug.validate("trail-map", request("es"))).toBe(true);
    });
});
