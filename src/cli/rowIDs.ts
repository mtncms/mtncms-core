/**
 * Payload 4.0.0-beta.14 stores array and block rows under a database ID
 * (`id`, a serial) and keeps their public ID in `_uuid`, where `id` was the
 * public ID. Migrations convert a site's tables with Payload's predefined
 * migration (`migrate:create --file @payloadcms/db-postgres/row-ids`); a
 * development database, which push built, has no migration snapshot to
 * build one from, and Payload's push refuses it. `db:sync` converts it here
 * first, keeping every row, then pushes what's left (indexes, foreign
 * keys) as usual.
 */

/** A table in the config whose rows have a separate public ID. */
interface RawTable {
    name: string;
    columns: Record<string, { primaryKey?: boolean } | undefined>;
}

/** A foreign key to a converted table's `id`. */
export interface RowReference {
    /** The converted table. */
    target: string;
    table: string;
    column: string;
    constraint: string;
    notNull: boolean;
}

export interface RowIDConversion {
    /** Tables still in the old layout: `id` is the public ID. */
    tables: { name: string; primaryKey: string }[];
    /** Every foreign key to one of those tables' `id`. */
    references: RowReference[];
}

type Query = (raw: string) => Promise<Record<string, unknown>[]>;

/** The config's tables whose rows Payload 4 keys by `id` and `_uuid`. */
export function rowTables(rawTables: Record<string, RawTable>): string[] {
    return Object.values(rawTables)
        .filter(
            ({ columns }) =>
                columns._uuid &&
                columns._order &&
                columns._parentID &&
                columns.id?.primaryKey
        )
        .map(({ name }) => name);
}

/** What this database needs converted, or nothing. */
export async function findRowIDConversion(
    query: Query,
    schema: string,
    tables: string[]
): Promise<RowIDConversion | undefined> {
    if (!tables.length) return;
    const list = tables.map(literal).join(", ");
    const columns = await query(
        `SELECT table_name, column_name FROM information_schema.columns
        WHERE table_schema = ${literal(schema)} AND table_name IN (${list})
        AND column_name IN ('id', '_uuid')`
    );
    const found = new Map<string, Set<string>>();
    for (const row of columns) {
        const table = String(row.table_name);
        if (!found.has(table)) found.set(table, new Set());
        found.get(table)!.add(String(row.column_name));
    }
    const old = tables.filter(
        (table) =>
            found.get(table)?.has("id") && !found.get(table)?.has("_uuid")
    );
    if (!old.length) return;

    const oldList = old.map(literal).join(", ");
    const keys = await query(
        `SELECT target.relname AS target, source.relname AS source,
            constraint_definition.conname AS name,
            constraint_definition.contype AS type,
            attribute.attname AS column, attribute.attnotnull AS not_null
        FROM pg_constraint constraint_definition
        JOIN pg_namespace namespace ON namespace.oid = constraint_definition.connamespace
        JOIN pg_class source ON source.oid = constraint_definition.conrelid
        JOIN pg_class target ON target.oid = CASE constraint_definition.contype
            WHEN 'p' THEN constraint_definition.conrelid
            ELSE constraint_definition.confrelid END
        JOIN pg_attribute attribute ON attribute.attrelid = constraint_definition.conrelid
            AND attribute.attnum = constraint_definition.conkey[1]
        WHERE namespace.nspname = ${literal(schema)}
        AND constraint_definition.contype IN ('p', 'f')
        AND target.relname IN (${oldList})`
    );
    const primaryKeys = new Map<string, string>();
    const references: RowReference[] = [];
    for (const key of keys) {
        if (key.type === "p") {
            primaryKeys.set(String(key.target), String(key.name));
        } else {
            references.push({
                target: String(key.target),
                table: String(key.source),
                column: String(key.column),
                constraint: String(key.name),
                notNull: Boolean(key.not_null),
            });
        }
    }
    return {
        tables: old.map((name) => {
            const primaryKey = primaryKeys.get(name);
            if (!primaryKey) {
                throw new Error(`Table "${name}" has no primary key.`);
            }
            return { name, primaryKey };
        }),
        references,
    };
}

/**
 * The statements that convert the tables in place, to run in one
 * transaction. Each table's public ID moves to `_uuid` and it gets a
 * serial `id`; each reference to a row moves to that new `id`. The
 * constraints and indexes they drop are left for push to make again, as
 * the config has them.
 */
export function rowIDConversionSQL(
    schema: string,
    { tables, references }: RowIDConversion
): string[] {
    const table = (name: string) => `${ident(schema)}.${ident(name)}`;
    const statements: string[] = [];
    for (const { name } of tables) {
        statements.push(
            `ALTER TABLE ${table(name)} RENAME COLUMN "id" TO "_uuid"`,
            `ALTER TABLE ${table(name)} ADD COLUMN "id" serial`
        );
    }
    // Each reference holds its target's old ID, now its `_uuid`: look the
    // new `id` up by it.
    for (const { target, ...reference } of references) {
        const temporary = ident(`__mtncms_${reference.column}`);
        const column = ident(reference.column);
        statements.push(
            `ALTER TABLE ${table(reference.table)} DROP CONSTRAINT ${ident(reference.constraint)}`,
            `ALTER TABLE ${table(reference.table)} ADD COLUMN ${temporary} integer`,
            `UPDATE ${table(reference.table)} AS source SET ${temporary} = target."id" FROM ${table(target)} AS target WHERE target."_uuid" = source.${column}`,
            `ALTER TABLE ${table(reference.table)} DROP COLUMN ${column}`,
            `ALTER TABLE ${table(reference.table)} RENAME COLUMN ${temporary} TO ${column}`
        );
        if (reference.notNull) {
            statements.push(
                `ALTER TABLE ${table(reference.table)} ALTER COLUMN ${column} SET NOT NULL`
            );
        }
    }
    for (const { name, primaryKey } of tables) {
        statements.push(
            `ALTER TABLE ${table(name)} DROP CONSTRAINT ${ident(primaryKey)}`,
            `ALTER TABLE ${table(name)} ALTER COLUMN "_uuid" DROP NOT NULL`,
            `ALTER TABLE ${table(name)} ADD PRIMARY KEY ("id")`
        );
    }
    return statements;
}

function ident(name: string): string {
    return `"${name.replaceAll('"', '""')}"`;
}

function literal(value: string): string {
    return `'${value.replaceAll("'", "''")}'`;
}
