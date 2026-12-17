import path from "node:path";

import type {
    CollectionConfig,
    CollectionSlug,
    Config,
    GlobalConfig,
    Payload,
    PayloadEmailAdapter,
    Plugin,
} from "payload";
import { de } from "payload/i18n/de";
import { en } from "payload/i18n/en";
import { es } from "payload/i18n/es";
import { fr } from "payload/i18n/fr";
import { it } from "payload/i18n/it";

import { ADMIN_GROUPS, sortByGroup } from "./admin/groups.ts";
import {
    signInCallbackEndpoint,
    signInEndpoint,
    signInInitiateEndpoint,
    withSignIn,
} from "./auth/signIn.ts";
import { translateAdmin } from "./admin/translate.ts";
import { createContentCollections } from "./collections/content.ts";
import {
    createDocuments,
    DOCUMENTS_COLLECTION,
} from "./collections/documents.ts";
import {
    createFolders,
    folderField,
    FOLDERS_COLLECTION,
} from "./collections/folders.ts";
import { createFonts, FONTS_COLLECTION } from "./collections/fonts.ts";
import {
    createMedia,
    mediaTransformer,
    UPLOAD_LIMIT_BYTES,
} from "./collections/media.ts";
import { createPageBlocks, createPages } from "./collections/pages.ts";
import {
    hostOnlyCookiePrefix,
    withHostOnlySession,
    withManagedEmail,
    withPasswordReset,
    withRoles,
} from "./collections/users.ts";
import { ensureDemoAccount, withDemoGuard, withDemoUsers } from "./demo.ts";
import { appFeedEndpoint } from "./endpoints/appFeed.ts";
import { changesEndpoint } from "./endpoints/changes.ts";
import { entitiesEndpoint } from "./endpoints/entities.ts";
import { syncAmenitiesEndpoint } from "./endpoints/syncAmenities.ts";
import { supportsAmenities } from "./data/entities.ts";
import { withAuthorship } from "./fields/authorship.ts";
import { linkableCollections } from "./fields/links.ts";
import {
    resortUploadFolders,
    withOwnReferences,
    withResort,
} from "./fields/resort.ts";
import { createRichTextBlocks, richTextEditor } from "./fields/richText.ts";
import { checkCoreMigrations, coreMigrationsGlobal } from "./coreMigrations.ts";
import { mtncmsCommands } from "./cli/commands.ts";
import { createSettings } from "./collections/settings.ts";
import { LANGUAGES } from "./i18n/index.ts";
import { withPublicLimits } from "./limits.ts";
import { localization } from "./localization.ts";
import { scopeLockedDocuments } from "./lockedDocuments.ts";
import { contentLanguages, languageOf } from "./routing.ts";
import {
    getOptions,
    resolveOptions,
    type MtnCMSOptions,
    type Resort,
} from "./options.ts";
import { syncAmenities } from "./amenities.ts";
import {
    REDIRECTS_COLLECTION,
    redirects,
    withOldAddressRedirects,
} from "./redirects.ts";
import { seedSite } from "./seed.ts";
import { seo } from "./seo.ts";
import { routeReadsToReplicas } from "./readReplicas.ts";
import { traceDatabase } from "./telemetry.ts";
import { uploadSessionsStorage } from "./uploadSessions.ts";

/**
 * Adds MtnCMS to a Payload config: pages built from resort blocks, site
 * settings and navigation, and the connection to the resort's MtnManager.
 */
export const mtnCMS =
    (pluginOptions: MtnCMSOptions): Plugin =>
    (config: Config): Config => {
        const options = resolveOptions(pluginOptions);
        // The admin's accounts, which Payload takes to be the first with
        // auth unless the config names them.
        const userSlug =
            config.admin?.user ?? config.collections?.find((c) => c.auth)?.slug;
        const collections = (config.collections ?? []).map((collection) => {
            if (collection.slug !== userSlug) return collection;
            const users = withSignIn(
                withPasswordReset(withManagedEmail(withRoles(collection))),
                options.signIn,
                options
            );
            if (options.demo) return withDemoUsers(users);
            // Each resort's site keeps its own session (`hostOnlyCookiePrefix()`).
            return options.resorts ? withHostOnlySession(users) : users;
        });

        // A site that brings its own media collection resizes it itself.
        const coreMedia = !collections.some(
            (c) => c.slug === options.imageCollection
        );
        if (coreMedia) {
            collections.push(
                createMedia(options.imageCollection, options.mediaDir)
            );
        }
        const linkTo = linkableCollections();
        const pages = createPages(options);
        const content = createContentCollections(options);
        // A resort's settings, header and footer, after its content.
        const settings = createSettings(
            options.imageCollection,
            linkTo,
            options.dataSource,
            {
                own: languageOf(options.locale),
                others: contentLanguages(options.locale).filter(
                    (code) => code !== languageOf(options.locale)
                ),
            }
        );
        // Beside the images, when they have a directory of their own.
        collections.push(
            createDocuments(
                options.mediaDir && path.join(options.mediaDir, "documents")
            ),
            createFonts(
                options.mediaDir && path.join(options.mediaDir, "fonts")
            ),
            createFolders(),
            pages,
            ...content,
            ...settings
        );
        // What editors sort into folders: a site's own media collection too.
        const inFolders = [options.imageCollection, DOCUMENTS_COLLECTION];
        // What belongs to a resort, and what's unique within one.
        const ownedByResort = new Map<string, string[]>([
            [options.imageCollection, []],
            [DOCUMENTS_COLLECTION, []],
            [FONTS_COLLECTION, []],
            [FOLDERS_COLLECTION, []],
            [pages.slug, []],
            ...content.map(({ slug }): [string, string[]] => [
                slug,
                slug === "amenities" ? ["amenity"] : [],
            ]),
            [REDIRECTS_COLLECTION, ["from"]],
            ...settings.map(({ slug }): [string, string[]] => [slug, []]),
            // Editors are each resort's own.
            ...(userSlug
                ? [[userSlug, ["email", "externalId"]] as [string, string[]]]
                : []),
        ]);

        // What a relationship can only point at the resort's own of.
        const owned = new Set(ownedByResort.keys());
        // What editors write, with who made it and who last changed it.
        const authored = new Set<string>([
            ...(coreMedia ? [options.imageCollection] : []),
            DOCUMENTS_COLLECTION,
            pages.slug,
            ...content.map(({ slug }) => slug),
            ...settings.map(({ slug }) => slug),
        ]);

        // Search and sharing fields on everything with a page (the same
        // collections links can point at), and redirects to them and to
        // documents, so an old site's PDF addresses keep working.
        const withPlugins = [
            redirects([...linkTo, DOCUMENTS_COLLECTION as CollectionSlug]),
            seo(linkTo, options.imageCollection),
        ].reduce<Config>((result, plugin) => plugin(result) as Config, {
            ...config,
            collections,
        });

        // Rich text links and relationship cards can point at documents
        // with pages on the site; the rest (users, products, redirects) are
        // left out of the pickers, unless a collection says otherwise.
        // Media stays in: Lexical's image picker reads the same flag. A
        // page's old address can redirect to it when its slug changes.
        // Visitors' API requests get a page of documents at a time.
        const withLinks = (withPlugins.collections ?? [])
            .map((collection) => withFolders(collection, inFolders))
            .map((collection) => ({
                ...collection,
                fields: withOwnReferences(collection.fields, owned),
            }))
            .map((collection) => {
                const unique = ownedByResort.get(collection.slug);
                if (!unique) return collection;
                const own = authored.has(collection.slug)
                    ? withAuthorship(collection)
                    : collection;
                return withResort(withoutHistory(own), unique);
            })
            .map((collection) =>
                withPublicLimits(
                    linkTo.includes(collection.slug as CollectionSlug)
                        ? withOldAddressRedirects(collection)
                        : {
                              ...collection,
                              admin: {
                                  ...collection.admin,
                                  enableRichTextLink:
                                      collection.admin?.enableRichTextLink ??
                                      false,
                                  enableRichTextRelationship:
                                      collection.admin
                                          ?.enableRichTextRelationship ??
                                      collection.slug ===
                                          options.imageCollection,
                              },
                          }
                )
            )
            .map((collection) =>
                options.demo ? withDemoGuard(collection) : collection
            );

        const incomingOnInit = config.onInit;

        // The sidebar's groups in order, whichever comes first in the config
        // (the users collection does). The admin is in the editor's
        // language, or the site's.
        return translateAdmin({
            ...withPlugins,
            ...(options.resorts && {
                cookiePrefix: hostOnlyCookiePrefix(withPlugins.cookiePrefix),
            }),
            // Always there, so the import map has it whether or not the
            // site signs in with a provider; it shows nothing without one.
            admin: {
                ...withPlugins.admin,
                // The sign-in provider's picture of the user, rather than
                // Payload's default of asking Gravatar for every editor.
                avatar: withPlugins.admin?.avatar ?? {
                    Component: "@mtncms/core/client#UserAvatar",
                },
                // The demo's login form, filled in for whoever opens it.
                ...(options.demo && {
                    autoLogin: {
                        email: options.demo.email,
                        password: options.demo.password,
                        prefillOnly: true,
                    },
                }),
                components: {
                    ...withPlugins.admin?.components,
                    // A link to connect the site to its data source, until
                    // it signs in with one; it shows nothing after that.
                    beforeDashboard: [
                        "@mtncms/core/admin#ConnectSource",
                        ...(withPlugins.admin?.components?.beforeDashboard ??
                            []),
                    ],
                    afterLogin: [
                        ...(withPlugins.admin?.components?.afterLogin ?? []),
                        {
                            path: "@mtncms/core/client#SignInButton",
                            clientProps: {
                                name: options.signIn?.name ?? null,
                                // Payload leaves the form out without it.
                                passwordSignIn: options.passwordSignIn,
                            },
                        },
                        // Payload's console adapter, when none is set, only
                        // logs the reset email.
                        {
                            path: "@mtncms/core/client#HideForgotPassword",
                            clientProps: { hidden: !config.email },
                        },
                    ],
                },
            },
            collections: sortByGroup(withLinks, ADMIN_GROUPS),
            globals: sortByGroup(
                [
                    ...(withPlugins.globals ?? []),
                    withoutHistory(coreMigrationsGlobal),
                ]
                    .map((global) => ({
                        ...global,
                        fields: withOwnReferences(global.fields, owned),
                    }))
                    .map((global) =>
                        options.demo ? withDemoGuard(global) : global
                    ),
                ADMIN_GROUPS
            ),
            // Rich text can have buttons, unless the site brings its own
            // editor. The page blocks are here too: the layouts and the
            // footer's logos refer to them by slug.
            blocks: [
                ...(withPlugins.blocks ?? []),
                ...createRichTextBlocks(linkTo),
                ...createPageBlocks(options),
            ].map((block) => ({
                ...block,
                fields: withOwnReferences(block.fields, owned),
            })),
            editor: config.editor ?? richTextEditor(),
            // Payload runs these after the plugins: files an editor's
            // browser uploads to them go in its resort's folder too. The
            // last one keeps the schema the same whatever the storage.
            storage: [
                ...(withPlugins.storage ?? []).map((adapter) => ({
                    ...adapter,
                    init: async (incoming: Config) =>
                        resortUploadFolders(await adapter.init(incoming)),
                })),
                uploadSessionsStorage(),
            ],
            upload: {
                ...withPlugins.upload,
                // A photo straight from a camera fits; more is refused, sent
                // through Payload or straight to the storage, which then
                // checks the size it was signed for. Payload's own default
                // (20 MB) covers only the first.
                limits: {
                    fileSize: UPLOAD_LIMIT_BYTES,
                    ...withPlugins.upload?.limits,
                },
                transformers: [
                    ...(withPlugins.upload?.transformers ?? []),
                    ...(coreMedia
                        ? [mediaTransformer(options.imageCollection)]
                        : []),
                ],
            },
            endpoints: [
                ...(withPlugins.endpoints ?? []),
                entitiesEndpoint,
                syncAmenitiesEndpoint,
                appFeedEndpoint,
                ...(options.dataSource.changes
                    ? [changesEndpoint(options.dataSource.changes)]
                    : []),
                ...(options.signIn
                    ? [
                          signInEndpoint,
                          signInInitiateEndpoint,
                          signInCallbackEndpoint,
                      ]
                    : []),
            ],
            email: config.email ?? consoleEmail,
            // Payload's instructions for AI clients are one document per
            // collection for the whole deployment, which any editor could
            // change for every resort; off unless a site turns them on.
            llmInstructions: config.llmInstructions ?? false,
            localization: config.localization ?? localization(options),
            i18n: {
                ...withPlugins.i18n,
                supportedLanguages: config.i18n?.supportedLanguages ?? {
                    en,
                    fr,
                    de,
                    it,
                    es,
                },
                fallbackLanguage:
                    config.i18n?.fallbackLanguage ??
                    adminLanguage(options.locale),
            },
            // MtnCMS's commands beside Payload's, unless the site turns the
            // CLI off; a site's own command of the same name wins.
            cli:
                config.cli === false
                    ? false
                    : {
                          ...config.cli,
                          commands: {
                              ...mtncmsCommands(),
                              ...config.cli?.commands,
                          },
                      },
            custom: { ...config.custom, mtncms: options },
            onInit: async (payload) => {
                traceDatabase(payload);
                routeReadsToReplicas(payload, options.readReplicas);
                scopeLockedDocuments(payload);
                await incomingOnInit?.(payload);
                await prepareSite(payload, {
                    seed: options.seed,
                    syncAmenities: options.syncAmenities,
                });
            },
        });
    };

/**
 * Versions only where a collection asks for them (drafts, for what's
 * published), and a record of who created or last changed a document only
 * where it has one (`withAuthorship()`): Payload keeps both by default.
 */
function withoutHistory<T extends CollectionConfig | GlobalConfig>(
    config: T
): T {
    return {
        ...config,
        versions: config.versions ?? false,
        authorship: config.authorship ?? false,
    };
}

/** A folder field on the collections in `slugs`, unless one has it already. */
function withFolders(
    collection: CollectionConfig,
    slugs: readonly string[]
): CollectionConfig {
    if (!slugs.includes(collection.slug)) return collection;
    const field = folderField();
    const name = "name" in field ? field.name : undefined;
    if (collection.fields.some((f) => "name" in f && f.name === name)) {
        return collection;
    }
    return { ...collection, fields: [...collection.fields, field] };
}

/**
 * Payload's own fallback when a site sets no email adapter, without the
 * warning it logs on every start: a site without email is expected, and
 * the admin hides the reset link for it.
 */
const consoleEmail: PayloadEmailAdapter = ({ payload }) => ({
    name: "console",
    defaultFromAddress: "noreply@mtncms.com",
    defaultFromName: "MtnCMS",
    sendEmail: async (message) => {
        payload.logger.info({
            msg: `Email attempted without being configured. To: '${String(message.to)}', Subject: '${message.subject}'`,
        });
    },
});

/**
 * What the site does when it starts (the `seed` and `syncAmenities` options):
 * checks that a database built by migrations has run MtnCMS's data moves
 * (`checkCoreMigrations()`, which stops the site if not), creates the
 * starter site when there are no pages, then adds draft pages for the
 * data source's new amenities. A host that runs several servers of the
 * site turns seeding and syncing off and runs this once when deploying.
 *
 * Seeding and syncing are for `resort`, or the site's one resort. A
 * deployment serving several (the `resorts` option) does them for each
 * resort when it's set up, so without `resort` it only checks the data
 * moves.
 */
export async function prepareSite(
    payload: Payload,
    {
        seed,
        syncAmenities: sync,
        resort: given,
    }: { seed?: boolean; syncAmenities?: boolean; resort?: Resort }
) {
    await checkCoreMigrations(payload);
    const options = getOptions(payload.config);
    const resort =
        given ?? (options.resorts ? undefined : { slug: options.resort });
    if (!resort) return;
    try {
        await ensureDemoAccount(payload, resort);
    } catch (error) {
        // Two servers starting at once: one of them makes it.
        payload.logger.warn({
            err: error,
            msg: "MtnCMS: couldn't create the demo account",
        });
    }
    if (seed) {
        try {
            await seedSite(payload, { resort });
        } catch (error) {
            payload.logger.error({
                err: error,
                msg: `MtnCMS: couldn't create the starter site for "${resort.slug}". Check that the resort slug is right.`,
            });
        }
    }
    // After seeding, so a new site's amenities are published, not drafts.
    if (sync && supportsAmenities(options.dataSource)) {
        try {
            await syncAmenities(payload, { resort });
        } catch (error) {
            payload.logger.warn({
                err: error,
                msg: `MtnCMS: couldn't sync amenities from ${options.dataSource.name} on startup`,
            });
        }
    }
}

/** The admin's language when the editor's browser asks for none it has. */
function adminLanguage(locale: string): AdminLanguage {
    const language = languageOf(locale);
    return (
        (LANGUAGES as readonly string[]).includes(language) ? language : "en"
    ) as AdminLanguage;
}

type AdminLanguage = NonNullable<
    NonNullable<Config["i18n"]>["fallbackLanguage"]
>;
