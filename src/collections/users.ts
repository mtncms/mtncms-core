import {
    APIError,
    ValidationError,
    type Access,
    type CollectionBeforeDeleteHook,
    type CollectionBeforeOperationHook,
    type CollectionConfig,
    type CollectionSlug,
    type EmailField,
    type FieldAccess,
    type FieldHook,
    type PayloadRequest,
    type SelectField,
    type TextField,
} from "payload";
import { email } from "payload/shared";

import {
    authenticated,
    hasRole,
    managers,
    scoped,
    type Role,
} from "../access.ts";
import { ADMIN_GROUPS } from "../admin/groups.ts";
import { SIGN_IN_CONTEXT } from "../auth/signIn.ts";
import { inResort, resortWhere, takenInResort } from "../fields/resort.ts";
import { adminText } from "../i18n/admin/index.ts";

export const USERS_COLLECTION = "users";

/** Managers change anyone's account; everyone else only their own. */
const managersOrSelf: Access = ({ req }) =>
    hasRole(req.user, "manage") ||
    (req.user ? { id: { equals: req.user.id } } : false);

/** Managers give roles, except to users whose role comes from sign-in. */
const managersOnly: FieldAccess = ({ req, doc }) =>
    hasRole(req.user, "manage") &&
    !(doc as { externalId?: string } | undefined)?.externalId;

/** Only managers change an account's email address. */
const managersChangeEmail: FieldAccess = ({ req }) =>
    hasRole(req.user, "manage");

/**
 * Payload's own email field, merged with this one, so only managers can
 * change it. Signing in with a provider links its user to the account with
 * their email: someone who set theirs to a colleague's would get the
 * colleague's role when the colleague first signed in.
 *
 * Unique among the resort's editors (each resort has its own), checked
 * when saving as well as by the index.
 */
export const emailField: EmailField = {
    name: "email",
    type: "email",
    access: { update: managersChangeEmail },
    validate: async (value, options) => {
        const valid = email(value, options);
        if (valid !== true || !value || !options.collectionSlug) return valid;
        const taken = await takenInResort(options.req, {
            collection: options.collectionSlug,
            field: "email",
            value: value.toLowerCase(),
            id: options.id,
        });
        return !taken || "Another user already has this email address.";
    },
};

/**
 * Gives the admin's user collection `emailField`. A site whose users
 * already have an `email` field keeps it, and its access rules.
 */
export function withManagedEmail(
    collection: CollectionConfig
): CollectionConfig {
    if (collection.fields.some((f) => "name" in f && f.name === "email")) {
        return collection;
    }
    return { ...collection, fields: [...collection.fields, emailField] };
}

/**
 * What the admin calls an account: its name, or its email without one.
 * Worked out on reading, so it's never stored.
 */
const displayNameField: TextField = {
    name: "displayName",
    type: "text",
    virtual: true,
    admin: { hidden: true },
    hooks: {
        afterRead: [
            ({ siblingData }) => {
                const { name, email } = siblingData as {
                    name?: string;
                    email?: string;
                };
                return name || email;
            },
        ],
    },
};

/** The editor accounts `defineMtnConfig` adds when a site has none. */
export const usersCollection: CollectionConfig = {
    slug: USERS_COLLECTION,
    auth: true,
    // The account menu shows the title, and the email under it.
    admin: {
        group: ADMIN_GROUPS.site,
        useAsTitle: displayNameField.name,
        // The title has no column to search.
        listSearchableFields: ["name", "email"],
        defaultColumns: ["name", "email", "role"],
    },
    access: {
        read: scoped(authenticated),
        create: scoped(managers),
        update: scoped(managersOrSelf),
        delete: scoped(managers),
    },
    fields: [{ name: "name", type: "text" }, displayNameField],
};

/** The resort's editors with the Manage role. */
async function managerCount(req: PayloadRequest, slug: string) {
    const { totalDocs } = await req.payload.count({
        overrideAccess: true,
        collection: slug as CollectionSlug,
        where: await inResort(req, { role: { equals: "manage" } }),
        req,
    });
    return totalDocs;
}

const lastManagerMessage = (req: PayloadRequest) =>
    adminText(
        req.i18n?.language,
        "The site needs someone with the Manage role. Give it to someone else first."
    );

/**
 * The first account, made on the admin's "Create first user" screen, manages
 * the site; and the last one with the Manage role keeps it, so nobody is
 * left able to change users and settings.
 */
const keepAManager: FieldHook = async ({
    value,
    operation,
    originalDoc,
    collection,
    req,
}) => {
    // The sign-in provider decides its users' roles.
    if (!collection || req.context[SIGN_IN_CONTEXT]) return value;
    if (operation === "create") {
        const { totalDocs } = await req.payload.count({
            overrideAccess: true,
            collection: collection.slug as CollectionSlug,
            where: await resortWhere(req),
            req,
        });
        return totalDocs === 0 ? "manage" : value;
    }
    if (
        (originalDoc as { role?: Role } | undefined)?.role === "manage" &&
        value !== "manage" &&
        (await managerCount(req, collection.slug)) <= 1
    ) {
        throw new ValidationError({
            collection: collection.slug,
            errors: [{ path: "role", message: lastManagerMessage(req) }],
            req,
        });
    }
    return value;
};

const keepAManagerOnDelete: CollectionBeforeDeleteHook = async ({
    collection,
    id,
    req,
}) => {
    // The sign-in provider deleted them (`removeSignInUsers()`): it decides
    // its users' roles, and the next of its managers to sign in is one here.
    if (req.context[SIGN_IN_CONTEXT]) return;
    const user = (await req.payload.findByID({
        overrideAccess: true,
        collection: collection.slug as CollectionSlug,
        id,
        depth: 0,
        req,
    })) as { role?: Role };
    if (
        user.role === "manage" &&
        (await managerCount(req, collection.slug)) <= 1
    ) {
        throw new APIError(lastManagerMessage(req), 400, null, true);
    }
};

export const roleField: SelectField = {
    name: "role",
    type: "select",
    required: true,
    defaultValue: "edit",
    options: [
        { label: "View", value: "view" },
        { label: "Edit", value: "edit" },
        { label: "Manage", value: "manage" },
    ],
    access: { create: managersOnly, update: managersOnly },
    hooks: { beforeChange: [keepAManager] },
    admin: {
        position: "sidebar",
        components: { Field: "@mtncms/core/client#RoleField" },
        description:
            "View: sees everything, drafts too, and changes nothing. Edit: also writes and publishes pages and content. Manage: also changes site settings, the header and footer, fonts, redirects and users.",
    },
};

/**
 * Gives the admin's user collection MtnCMS's roles, whether `defineMtnConfig`
 * added it or the site brought its own. A site whose users already have a
 * `role` field keeps it; its values must be MtnCMS's roles.
 */
export function withRoles(collection: CollectionConfig): CollectionConfig {
    if (collection.fields.some((f) => "name" in f && f.name === "role")) {
        return collection;
    }
    return {
        ...collection,
        fields: [...collection.fields, roleField],
        hooks: {
            ...collection.hooks,
            beforeDelete: [
                ...(collection.hooks?.beforeDelete ?? []),
                keepAManagerOnDelete,
            ],
        },
    };
}

/** What browsers require of a cookie named `__Host-…`. */
export const HOST_COOKIE_PREFIX = "__Host-";

/**
 * Payload's `cookiePrefix`, on a deployment serving several resorts: its
 * session cookie named `__Host-payload-token`, which browsers keep to the
 * address that set it. Resorts' sites can share a parent domain, and any
 * one of them runs its own scripts (a tag manager's), which could otherwise
 * set a session cookie for the whole domain that every other resort's site
 * receives.
 */
export function hostOnlyCookiePrefix(prefix = "payload"): string {
    return prefix.startsWith(HOST_COOKIE_PREFIX)
        ? prefix
        : `${HOST_COOKIE_PREFIX}${prefix}`;
}

/**
 * The admin's user collection with the session cookie `hostOnlyCookiePrefix()`
 * names: browsers only accept one that's Secure and has no Domain.
 */
export function withHostOnlySession(
    collection: CollectionConfig
): CollectionConfig {
    const auth = typeof collection.auth === "object" ? collection.auth : {};
    if (auth.cookies?.domain) {
        throw new Error(
            `MtnCMS: a deployment serving several resorts keeps each session cookie to its own site, so the "${collection.slug}" collection's auth.cookies.domain must be unset.`
        );
    }
    return {
        ...collection,
        auth: { ...auth, cookies: { ...auth.cookies, secure: true } },
    };
}

/**
 * Without an email adapter Payload only logs that it would have sent the
 * reset link, and tells the user it did. Say so instead; the login form
 * doesn't offer the reset then (`HideForgotPassword`).
 */
const noResetWithoutEmail: CollectionBeforeOperationHook = ({
    args,
    operation,
    req,
}) => {
    if (
        operation === "forgotPassword" &&
        !(args as { disableEmail?: boolean }).disableEmail &&
        req.payload.email?.name === "console"
    ) {
        throw new APIError(
            adminText(
                req.i18n?.language,
                "This site can't send email, so it can't reset passwords. Ask someone with the Manage role to set a new password for you."
            ),
            400,
            null,
            true
        );
    }
    return args;
};

/** Password reset, only when the site can send the email it takes. */
export function withPasswordReset(
    collection: CollectionConfig
): CollectionConfig {
    return {
        ...collection,
        hooks: {
            ...collection.hooks,
            beforeOperation: [
                ...(collection.hooks?.beforeOperation ?? []),
                noResetWithoutEmail,
            ],
        },
    };
}
