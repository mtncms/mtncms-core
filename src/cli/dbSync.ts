/**
 * Brings the local development database up to date with the config, as the
 * dev server's push does, but in a terminal and all at once:
 *
 *   mtncms db:sync
 *
 * Use it after a schema change, before starting the dev server, or when the
 * server hangs on push. When a change could be a rename, the question is
 * asked here, where it can be answered. Unlike the dev server's push, the
 * changes run in one transaction.
 *
 * Changes that would delete data stop here unless `--accept-data-loss` is
 * given. Never run it against a database built by migrations.
 *
 * A Payload command (`payload mtncms:db-sync`), which `mtncms db:sync` runs
 * with push off.
 */
import { strictObject, z } from "payload";
import { defineCLICommand } from "payload/cli";

import { commandPayload, MTNCMS_COMMANDS } from "./config.ts";
import {
    findRowIDConversion,
    rowIDConversionSQL,
    rowTables,
} from "./rowIDs.ts";

type Adapter = {
    schema: unknown;
    schemaName?: string;
    rawTables: Parameters<typeof rowTables>[0];
    drizzle: {
        transaction: (run: (tx: unknown) => Promise<void>) => Promise<void>;
    };
    tablesFilter?: string[];
    execute: (args: { drizzle: unknown; raw: string }) => Promise<unknown>;
    requireDrizzleKit: () => Promise<{
        pushSchema: (
            schema: unknown,
            drizzle: unknown,
            schemas?: string[],
            tablesFilter?: string[]
        ) => Promise<{
            hasDataLoss: boolean;
            warnings: string[];
            statementsToExecute: string[];
        }>;
    }>;
};

export const dbSyncCommand = defineCLICommand({
    description:
        "Bring the development database up to date with the config, as the dev server's push does.",
    helpGroup: MTNCMS_COMMANDS,
    input: strictObject({
        acceptDataLoss: z
            .optional(z.boolean())
            .check(z.describe("Apply changes that would delete data.")),
    }),
    handler: async ({ args, getPayload }) => {
        // The startup hooks (the starter site's seed) are left out, and
        // push is off: this is the push.
        const payload = await commandPayload(getPayload);
        return await dbSync(payload.db as unknown as Adapter, {
            acceptDataLoss: Boolean(args.acceptDataLoss),
        });
    },
});

async function dbSync(
    adapter: Adapter,
    { acceptDataLoss }: { acceptDataLoss: boolean }
): Promise<number> {
    if (!(await convertRowIDs(adapter))) return 1;

    const { pushSchema } = await adapter.requireDrizzleKit();
    const plan = await pushSchema(
        adapter.schema,
        adapter.drizzle,
        undefined,
        adapter.tablesFilter
    );
    const statements = plan.statementsToExecute.map(tolerateCascade);

    if (!statements.length) {
        console.log("The database is up to date.");
        return 0;
    }
    if (plan.warnings.length) {
        console.log(`Warnings:\n\n${plan.warnings.join("\n")}\n`);
    }
    if (plan.hasDataLoss && !acceptDataLoss) {
        console.log(
            "These changes would delete data. Run again with --accept-data-loss to apply them anyway."
        );
        return 1;
    }

    console.log(`Applying ${statements.length} statements…`);
    try {
        await adapter.drizzle.transaction(async (tx) => {
            for (const statement of statements) {
                await adapter.execute({ drizzle: tx, raw: statement });
            }
        });
    } catch (error) {
        console.error("Nothing was changed:", error);
        return 1;
    }
    console.log("Done. The database matches the config.");
    return 0;
}

/**
 * Moves a database push built before Payload 4.0.0-beta.14 to its layout
 * for array and block rows (see `rowIDs.ts`), which push can't do. Whether
 * the database is ready for push.
 */
async function convertRowIDs(adapter: Adapter): Promise<boolean> {
    const schema = adapter.schemaName || "public";
    const query = async (raw: string) =>
        (
            (await adapter.execute({ drizzle: adapter.drizzle, raw })) as {
                rows: Record<string, unknown>[];
            }
        ).rows;
    const conversion = await findRowIDConversion(
        query,
        schema,
        rowTables(adapter.rawTables)
    );
    if (!conversion) return true;

    console.log(
        `Moving ${conversion.tables.length} tables of array and block rows to Payload 4's layout, keeping their rows…`
    );
    try {
        await adapter.drizzle.transaction(async (tx) => {
            for (const statement of rowIDConversionSQL(schema, conversion)) {
                await adapter.execute({ drizzle: tx, raw: statement });
            }
        });
    } catch (error) {
        console.error("Nothing was changed:", error);
        return false;
    }
    return true;
}

/**
 * drizzle-kit drops a table with `CASCADE` before it drops the foreign keys
 * that point at it, which the cascade has already removed, so dropping a
 * collection fails on its first relationship. A constraint or index that's
 * already gone is what the statement wanted.
 */
export function tolerateCascade(statement: string): string {
    return statement
        .replace(
            /\bDROP CONSTRAINT (?!IF EXISTS\b)/gi,
            "DROP CONSTRAINT IF EXISTS "
        )
        .replace(/\bDROP INDEX (?!IF EXISTS\b)/gi, "DROP INDEX IF EXISTS ");
}
