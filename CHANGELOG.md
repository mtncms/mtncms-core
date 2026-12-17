# Changelog

Each release lists what a site needs to do when it upgrades. Most releases only need a new migration: after bumping `@mtncms/core`, run `migrate:create`, then `migrate:test` and `migrate:check`, and commit what it writes.

When a release moves or reshapes data, it lists a **data move**: a helper exported from `@mtncms/core/migrations`. The generated migration drops the old data, so call the helper in it, between the generated create and drop statements (`hoursSchedules` stands for the release's helper):

```ts
import { runCoreMigration, hoursSchedules } from "@mtncms/core/migrations";

export async function up(args: MigrateUpArgs) {
    // …the generated statements that create the new tables and columns
    await runCoreMigration(hoursSchedules, "up", args);
    // …the generated statements that drop the old ones
}

export async function down(args: MigrateDownArgs) {
    // …the generated statements that bring back the old tables and columns
    await runCoreMigration(hoursSchedules, "down", args);
    // …the generated statements that drop the new ones
}
```

A site built by migrations won't start until its database has run every data move its version needs, so data is never dropped without warning.

## 0.2.0

### What's new

- **Repeating events.** Tick Repeats to make an event happen weekly on chosen days, or monthly on one week's day (e.g. the first Saturday).
- **Promotion event type**, e.g. for a buddy lift ticket day.
- **Events lists can show several event types.**
- **Menus on amenities' pages.** A restaurant's, café's or bar's menus from MtnManager show under its story, with prices, dietary tags, allergens and photos, or as a PDF.
- **Lifts' hours in the Hours block.** Tick Show Lift Hours to list each lift's hours from MtnManager under the regular hours; lifts with the same hours share a card.
- **Booking links come from MtnManager.** Set an amenity's booking link in MtnManager. A Google Hotel Ads link shows the booking form, as before; any other link becomes the amenity's Book now button.
- **Detail pages' cards stay in view.** On wide screens, the card beside an amenity, event, program or job stays visible while the page scrolls.
- **Users deleted in MtnManager are deleted from MtnCMS.**
- **Payload 4.0.0-beta.15 and Next.js 16.5.1.** Next.js 16.5 includes a fix for cached redirects that browsers could follow to the wrong address.

### Upgrading

**Payload 4.0.0-beta.14 and later store array and block rows differently**, and a site's database needs Payload's conversion before anything else in this release. Each such row gets a database ID (`id`, a number) and keeps its public ID, the one the API and admin show, in a new `_uuid` column. The rows and their public IDs stay as they are. Only SQL a site writes against these tables itself needs changing: join rows on `id`, and look a row up by its public ID in `_uuid`.

**1. Update dependencies.** In the site's `package.json`, set `@mtncms/core` to `^0.2.0`, every `payload` and `@payloadcms/*` package to `4.0.0-beta.15`, and `next` to `16.5.1`. In `pnpm-workspace.yaml`, add this to `overrides`, so the site keeps one copy of Sharp:

```yaml
overrides:
    "@payloadcms/transformer-sharp>sharp": "0.35.6"
```

Then run `pnpm install`, `generate:importmap` and `generate:types`. Payload now stops `generate:types` when two of a site's own blocks or fields share an `interfaceName` with different fields: give each its own.

**2. Update the local database** with `pnpm db:sync`. It moves a development database's array and block rows to the new layout, keeping them, before it does the rest. Payload's dev server won't push to a database in the old layout.

**3. Create the row conversion first**, as its own migration, before the release's. Payload builds it from your newest migration's snapshot, the schema of a database that has run all your migrations so far:

```bash
pnpm migrate:create payload-row-ids --file @payloadcms/db-postgres/row-ids
```

It copies every array and block table into the new layout in one transaction, and has no `down`: to go back, restore a backup, so take one before deploying. It refuses tables with triggers, grants or indexes that the migrations didn't make, and foreign keys into them from tables outside Payload's.

**4. Create the release's migration** with `migrate:create`. It adds the events' new fields, the Hours block's Show Lift Hours, and two columns to Payload's upload sessions table. It drops amenities' booking engine and URL fields, so copy any booking links into MtnManager before deploying.

**5. Add the data move.** An events list's Category (`category`) becomes Event types (`categories`), and the generated migration would drop each list's choice. Call `eventsListCategories` to copy it across:

- In `up`, after the statements that create the events lists' `categories` tables and before those that drop their `category` columns.
- In `down`, first move the statements that create the old `enum_…events_list_category` types and add the `category` columns back to the top, then call it after them, before the `categories` tables are dropped and the events' type is changed back. Going down keeps each list's first type and makes promotions Other.

```ts
import {
    eventsListCategories,
    runCoreMigration,
} from "@mtncms/core/migrations";

// up, before `ALTER TABLE "pages_blocks_events_list" DROP COLUMN "category"`:
await runCoreMigration(eventsListCategories, "up", { db, payload, req });

// down, after adding the `category` columns back:
await runCoreMigration(eventsListCategories, "down", { db, payload, req });
```

**6. Check them** with `migrate:test` and `migrate:check`, and commit what `migrate:create` wrote.

## 0.1.1

- **Vercel Blob works by connecting a public store to the project**, with no read-write token, and no longer leaves the admin blank. The site now uses `BLOB_STORE_ID`, which Vercel sets, instead of `BLOB_READ_WRITE_TOKEN`, and a Vercel build stops with an explanation when uploads have nowhere to go. To upgrade, replace `@payloadcms/storage-vercel-blob` with `@payloadcms/plugin-cloud-storage` (same version) in the site's `package.json`, and in `src/storage.ts` pass `uploadStorage()` `blob: { storeId }` instead of `blob: { token }`. No migration is needed.

## 0.1.0

Initial release
