import { describe, expect, it } from "vitest";

import { tolerateCascade } from "./cli/dbSync.ts";
import { rowIDConversionSQL, rowTables } from "./cli/rowIDs.ts";

describe("db:sync", () => {
    it("drops constraints and indexes a dropped table's cascade may have removed", () => {
        expect(
            tolerateCascade(
                'ALTER TABLE "pages_rels" DROP CONSTRAINT "pages_rels_articles_fk";'
            )
        ).toBe(
            'ALTER TABLE "pages_rels" DROP CONSTRAINT IF EXISTS "pages_rels_articles_fk";'
        );
        expect(
            tolerateCascade('DROP INDEX "pages_rels_articles_id_idx";')
        ).toBe('DROP INDEX IF EXISTS "pages_rels_articles_id_idx";');
        expect(tolerateCascade('DROP INDEX IF EXISTS "a";')).toBe(
            'DROP INDEX IF EXISTS "a";'
        );
        expect(tolerateCascade('DROP TABLE "articles" CASCADE;')).toBe(
            'DROP TABLE "articles" CASCADE;'
        );
    });
});

describe("db:sync's row ID conversion", () => {
    it("finds the tables whose rows Payload 4 keys by id and _uuid", () => {
        expect(
            rowTables({
                pages: { name: "pages", columns: { id: { primaryKey: true } } },
                block: {
                    name: "pages_blocks_cards",
                    columns: {
                        id: { primaryKey: true },
                        _uuid: {},
                        _order: {},
                        _parentID: {},
                    },
                },
                locales: {
                    name: "pages_blocks_cards_locales",
                    columns: { id: { primaryKey: true }, _parentID: {} },
                },
            })
        ).toEqual(["pages_blocks_cards"]);
    });

    it("moves public IDs to _uuid and references to the new id", () => {
        expect(
            rowIDConversionSQL("public", {
                tables: [{ name: "cards", primaryKey: "cards_pkey" }],
                references: [
                    {
                        target: "cards",
                        table: "cards_locales",
                        column: "_parent_id",
                        constraint: "cards_locales_parent_id_fk",
                        notNull: true,
                    },
                ],
            })
        ).toEqual([
            'ALTER TABLE "public"."cards" RENAME COLUMN "id" TO "_uuid"',
            'ALTER TABLE "public"."cards" ADD COLUMN "id" serial',
            'ALTER TABLE "public"."cards_locales" DROP CONSTRAINT "cards_locales_parent_id_fk"',
            'ALTER TABLE "public"."cards_locales" ADD COLUMN "__mtncms__parent_id" integer',
            'UPDATE "public"."cards_locales" AS source SET "__mtncms__parent_id" = target."id" FROM "public"."cards" AS target WHERE target."_uuid" = source."_parent_id"',
            'ALTER TABLE "public"."cards_locales" DROP COLUMN "_parent_id"',
            'ALTER TABLE "public"."cards_locales" RENAME COLUMN "__mtncms__parent_id" TO "_parent_id"',
            'ALTER TABLE "public"."cards_locales" ALTER COLUMN "_parent_id" SET NOT NULL',
            'ALTER TABLE "public"."cards" DROP CONSTRAINT "cards_pkey"',
            'ALTER TABLE "public"."cards" ALTER COLUMN "_uuid" DROP NOT NULL',
            'ALTER TABLE "public"."cards" ADD PRIMARY KEY ("id")',
        ]);
    });
});
