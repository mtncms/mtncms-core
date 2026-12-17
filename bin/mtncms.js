#!/usr/bin/env node
/**
 * MtnCMS's commands for a site's database and migrations, run in the
 * site's folder (where its package.json is):
 *
 *   mtncms db:sync [--accept-data-loss]    bring the development database up to date
 *   mtncms db:reset                        start the local database over, keeping a backup
 *   mtncms migrate:create <name> [--file <predefined>]
 *                                          a migration for the schema's changes, or
 *                                          a predefined one (@payloadcms/db-postgres/row-ids)
 *   mtncms migrate:check                   fail when a schema change has no migration
 *   mtncms migrate:test [--before|--continue]
 *                                          the newest migration up, down and up again
 *
 * The migration commands use the local Postgres at POSTGRES_URL (by
 * default postgres://mtncms:mtncms@127.0.0.1:5433/mtncms), and fail when
 * it isn't running.
 *
 * Plain JavaScript, so it runs on any Node the site supports. The work
 * that needs the site's config is MtnCMS's Payload commands
 * (`payload mtncms:db-sync` and so on, from src/cli).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";

const site = process.cwd();
const POSTGRES_URL =
    process.env.POSTGRES_URL ||
    "postgres://mtncms:mtncms@127.0.0.1:5433/mtncms";

const [command, ...args] = process.argv.slice(2);
const commands = {
    "db:sync": dbSync,
    "db:reset": dbReset,
    "migrate:create": migrateCreate,
    "migrate:check": migrateCheck,
    "migrate:test": migrateTest,
};

if (!commands[command]) {
    console.error(
        `Usage: mtncms <${Object.keys(commands).join("|")}> [options]`
    );
    process.exit(1);
}
process.exit(await commands[command](args));

function dbSync(args) {
    return payload(["mtncms:db-sync", ...args], {
        DATABASE_PUSH: "false",
    });
}

function dbReset() {
    return payload(["mtncms:db-reset"], { DATABASE_PUSH: "false" });
}

function migrateCreate([name, ...rest]) {
    if (!name || name.startsWith("-")) {
        console.error(
            "Usage: mtncms migrate:create <name> [--file <predefined migration>]"
        );
        return 1;
    }
    // A predefined migration (`--file @payloadcms/db-postgres/row-ids`)
    // writes what its package says, without comparing the schema, so it
    // asks nothing.
    const predefined = rest.includes("--file");
    // When a change could be a rename, Payload asks in the terminal
    // ("created or renamed from another column?"). With no terminal it
    // would wait forever.
    if (!predefined && (!process.stdin.isTTY || !process.stdout.isTTY)) {
        console.error(
            "migrate:create needs a terminal: it may ask whether a changed field was\n" +
                "renamed, and nothing could answer here.\n\n" +
                'Run it in a terminal and answer each question: "create" for a new field,\n' +
                '"rename" when the old field\'s data should carry over.'
        );
        return 1;
    }
    return withPostgres(() =>
        payload(["migrate:create", name, "--skip-empty", ...rest], {
            DATABASE_URL: POSTGRES_URL,
        })
    );
}

function migrateCheck() {
    return withPostgres(() =>
        payload(["mtncms:migrate-check"], {
            DATABASE_PUSH: "false",
            DATABASE_URL: POSTGRES_URL,
        })
    );
}

function migrateTest(args) {
    const url = new URL(POSTGRES_URL);
    url.pathname = "/mtncms_migrate_test";
    return withPostgres(() => {
        console.log(`Postgres: ${url}`);
        return payload(["mtncms:migrate-test", ...args], {
            DATABASE_PUSH: "false",
            DATABASE_URL: url.toString(),
        });
    });
}

/** Runs the site's `payload` with more environment; its exit status. */
function payload(args, env = {}) {
    const require = createRequire(path.join(site, "package.json"));
    let dir = path.dirname(require.resolve("payload"));
    while (!fs.existsSync(path.join(dir, "bin.js"))) dir = path.dirname(dir);
    const result = spawnSync(
        process.execPath,
        [path.join(dir, "bin.js"), ...args],
        {
            cwd: site,
            stdio: "inherit",
            env: {
                ...process.env,
                NODE_OPTIONS: [process.env.NODE_OPTIONS, "--no-deprecation"]
                    .filter(Boolean)
                    .join(" "),
                ...env,
            },
        }
    );
    return result.status ?? 1;
}

/** Runs against the local Postgres, or fails when it isn't running. */
async function withPostgres(run) {
    const { hostname, port } = new URL(POSTGRES_URL);
    if (await listening(hostname, Number(port) || 5432)) return run();
    console.error(
        `Postgres isn't running on ${hostname}:${port} (see POSTGRES_URL).`
    );
    return 1;
}

function listening(host, port) {
    return new Promise((resolve) => {
        const socket = net.connect({ host, port });
        socket.setTimeout(1000);
        socket.once("connect", () => {
            socket.destroy();
            resolve(true);
        });
        socket.once("timeout", () => {
            socket.destroy();
            resolve(false);
        });
        socket.once("error", () => resolve(false));
    });
}
