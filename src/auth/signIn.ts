import { randomBytes } from "node:crypto";

import { jwtVerify } from "jose";
import {
    APIError,
    getFieldsToSign,
    jwtSign,
    JWT_AUTH_VERSION,
    JWTAuthentication,
    type AuthStrategy,
    type AuthStrategyFunctionArgs,
    type AuthStrategyResult,
    type CollectionAfterLogoutHook,
    type CollectionBeforeLoginHook,
    type CollectionBeforeOperationHook,
    type CollectionConfig,
    type CollectionSlug,
    type Endpoint,
    type Field,
    type Payload,
    type PayloadRequest,
    type Where,
} from "payload";
import {
    addSessionToUser,
    fieldAffectsData,
    generatePayloadCookie,
    parseCookies,
} from "payload/shared";

import { scoped, type Role } from "../access.ts";
import { adminText } from "../i18n/admin/index.ts";
import { inResort, resortWhere } from "../fields/resort.ts";
import {
    getOptions,
    resolveResort,
    resortOptions,
    type Resort,
    type ResortContext,
} from "../options.ts";
import { siteOrigin } from "../siteOrigin.ts";
import {
    authorizationUrl,
    exchangeCode,
    refresh,
    SignInRefused,
    startFlow,
} from "./oidc.ts";
import { seal, unseal } from "./seal.ts";
import type { IdTokenClaims, SignInProvider } from "./types.ts";

export const SIGN_IN_PATH = "/mtncms/sign-in";
export const CALLBACK_PATH = `${SIGN_IN_PATH}/callback`;
/** Where the provider starts a sign-in from its side (OIDC Core §4). */
export const INITIATE_PATH = `${SIGN_IN_PATH}/initiate`;

/** Tells the users' hooks a change comes from the provider, not an editor. */
export const SIGN_IN_CONTEXT = "mtncmsSignIn";

/**
 * How often a signed-in user's access is checked with the provider again:
 * as long as a Payload session lasts without being refreshed.
 */
export const RECHECK_MS = 2 * 60 * 60 * 1000;

const FLOW_COOKIE = "mtncms-sign-in";
const FLOW_TTL_SECONDS = 10 * 60;

/** Why a sign-in didn't work, as the login screen explains it. */
export type SignInError = "denied" | "failed";

interface Flow {
    state: string;
    nonce: string;
    verifier: string;
    /** Where to land once signed in, on this site; the admin otherwise. */
    returnTo?: string;
}

/** A user as the database has it, hidden fields included. */
interface StoredUser {
    id: number | string;
    email: string;
    role?: Role;
    resort?: string | null;
    externalId?: string | null;
    signInRefreshToken?: string | null;
    signInCheckedAt?: number | null;
    [key: string]: unknown;
}

/**
 * At the top of the provider's users: to manage them there. Always there,
 * so the import map has it whether or not the site signs in with a
 * provider; it shows nothing without one.
 */
const managedBySignIn: Field = {
    name: "managedBySignIn",
    type: "ui",
    admin: {
        condition: (data) => Boolean(data?.externalId),
        components: { Field: "@mtncms/core/admin#ManagedBySignIn" },
        // First of the fields, so the users list would show it otherwise.
        disabled: { column: true },
    },
};

const signInFields: Field[] = [
    {
        name: "externalId",
        label: "Single sign-on ID",
        type: "text",
        unique: true,
        index: true,
        access: { create: () => false, update: () => false },
        admin: {
            position: "sidebar",
            readOnly: true,
            condition: (data) => Boolean(data?.externalId),
            description:
                "Set when this user signs in with single sign-on. Their email, name, password and role come from there and can't be changed here.",
        },
    },
    // Only the sign-in writes it: a user who could clear their own would never
    // be checked with the provider again.
    {
        name: "signInRefreshToken",
        type: "text",
        hidden: true,
        access: { create: () => false, update: () => false },
    },
    // Not hidden, so the session's own read of the user has it; nobody else
    // can read it.
    {
        name: "signInCheckedAt",
        label: false,
        type: "number",
        access: {
            read: () => false,
            create: () => false,
            update: () => false,
        },
        admin: { hidden: true },
    },
    // The provider's picture of the user, for the account menu (`UserAvatar`).
    // Not hidden, so the session's own read of the user has it.
    {
        name: "avatarUrl",
        label: false,
        type: "text",
        access: { create: () => false, update: () => false },
        admin: { hidden: true },
    },
];

/**
 * The ID token's `picture`, when it's an https address: it goes into the
 * admin as an image's `src`.
 */
export function pictureOf(claims: IdTokenClaims): string | null {
    const picture = claims.picture;
    if (typeof picture !== "string") return null;
    try {
        return new URL(picture).protocol === "https:" ? picture : null;
    } catch {
        return null;
    }
}

/** What the provider's users' accounts take from it, and nobody changes here. */
const PROVIDER_FIELDS = ["email", "name", "password"];

/**
 * `field`, which nobody changes for a user the provider manages, when it's
 * one of `PROVIDER_FIELDS`. The sign-in writes them with `overrideAccess`.
 */
function fromProvider(field: Field): Field {
    if (!fieldAffectsData(field) || !PROVIDER_FIELDS.includes(field.name)) {
        return field;
    }
    const update = field.access?.update;
    return {
        ...field,
        access: {
            ...field.access,
            update: (args) =>
                !(args.doc as StoredUser | undefined)?.externalId &&
                (update ? update(args) : true),
        },
    } as Field;
}

/**
 * Payload's password isn't a field, so field access can't keep it the same.
 * This one stands for it: denied, it takes the password out of an update
 * before Payload hashes it, and the admin's account view leaves out
 * "Change Password". Virtual, so it's never stored.
 */
const passwordField: Field = fromProvider({
    name: "password",
    type: "text",
    virtual: true,
    hidden: true,
    admin: { disabled: true },
});

/**
 * Lets the admin's users sign in with `provider`: the recheck on their
 * requests, and no password sign-in for those it manages, whose email, name
 * and password come from it and can't be changed here. With
 * `passwordSignIn`, accounts made here keep signing in with a password;
 * without it, only the provider's users sign in, and accounts are only
 * made by signing in. The fields linking a user to the provider are there
 * without one too, so turning sign-in on or off doesn't change the database;
 * with it off, a manager can give the provider's users a password.
 */
export function withSignIn(
    collection: CollectionConfig,
    provider: SignInProvider | undefined,
    { passwordSignIn = true }: { passwordSignIn?: boolean } = {}
): CollectionConfig {
    const has = (name: string) =>
        collection.fields.some((f) => "name" in f && f.name === name);
    if (!provider) {
        return {
            ...collection,
            fields: [
                managedBySignIn,
                ...collection.fields,
                ...signInFields.filter((f) => "name" in f && !has(f.name)),
            ],
        };
    }
    const fields = [
        managedBySignIn,
        ...collection.fields.map(fromProvider),
        ...signInFields.filter((f) => "name" in f && !has(f.name)),
        ...(has("password") ? [] : [passwordField]),
    ];
    const auth = typeof collection.auth === "object" ? collection.auth : {};
    const strategies = [
        ...(auth.strategies ?? []),
        // Before Payload's own, which would otherwise take the token
        // without asking the provider.
        signInStrategy(provider, passwordSignIn),
    ];
    if (passwordSignIn) {
        return {
            ...collection,
            auth: { ...auth, strategies },
            fields,
            hooks: {
                ...collection.hooks,
                beforeLogin: [
                    ...(collection.hooks?.beforeLogin ?? []),
                    noPasswordSignIn(provider),
                ],
                beforeOperation: [
                    ...(collection.hooks?.beforeOperation ?? []),
                    noPasswordResetEmail,
                ],
            },
        };
    }
    return {
        ...collection,
        auth: {
            ...auth,
            strategies,
            // No password form, password reset or "Create first user"; the
            // email and password columns stay.
            disableLocalStrategy: {
                enableFields: true,
                optionalPassword: true,
            },
        },
        access: { ...collection.access, create: scoped(() => false) },
        fields,
        hooks: {
            ...collection.hooks,
            afterLogout: [...(collection.hooks?.afterLogout ?? []), endSession],
        },
    };
}

/** Password sign-in and resets, for a user the provider manages. */
const noPasswordSignIn =
    (provider: SignInProvider): CollectionBeforeLoginHook =>
    ({ user, req }) => {
        if ((user as StoredUser).externalId) {
            throw new APIError(
                adminText(
                    req.i18n?.language,
                    "This account signs in with {name}.",
                    { name: provider.name }
                ),
                403,
                null,
                true
            );
        }
        return user;
    };

/**
 * No "Reset your password" email for a user the provider manages: the
 * reset couldn't sign them in. Payload answers as it does for an unknown
 * address, so nobody learns which accounts are the provider's.
 */
const noPasswordResetEmail: CollectionBeforeOperationHook = async ({
    args,
    operation,
    req,
}) => {
    if (operation !== "forgotPassword") return args;
    const email = (args as { data?: { email?: unknown } }).data?.email;
    if (typeof email !== "string" || !email.trim()) return args;
    const user = (await req.payload.db.findOne({
        collection: userCollection(req.payload),
        where: { email: { equals: email.toLowerCase().trim() } },
        req,
    })) as StoredUser | null;
    return user?.externalId ? { ...args, disableEmail: true } : args;
};

/**
 * Payload's own session token, with the provider asked again whenever the
 * last answer is more than `RECHECK_MS` old. A user it no longer knows, or
 * who's lost their access, is signed out of every session.
 */
function signInStrategy(
    provider: SignInProvider,
    passwordSignIn: boolean
): AuthStrategy {
    return {
        name: "mtncms-sign-in",
        authenticate: async (args) => {
            const result = passwordSignIn
                ? await JWTAuthentication({
                      ...args,
                      strategyName: "local-jwt",
                  })
                : await sessionUser(args);
            const user = result.user as (StoredUser & object) | null;
            if (!user) return result;
            // Each resort has its own editors: a session from another
            // resort's site signs nobody in here.
            if (!(await isResortUser(args, user))) return { user: null };
            if (!user.externalId)
                return passwordSignIn ? result : { user: null };
            if (Date.now() - (user.signInCheckedAt ?? 0) < RECHECK_MS) {
                return result;
            }

            const role = await recheck(
                args.payload,
                user,
                provider,
                await resolveResort(args)
            );
            if (!role) return { user: null };
            return { ...result, user: { ...result.user!, role } };
        },
    };
}

/** Whether `user` is one of the request's resort's editors. */
async function isResortUser(
    context: ResortContext,
    user: StoredUser
): Promise<boolean> {
    const resort = await resortWhere(context);
    return !resort || user.resort === (await resolveResort(context)).slug;
}

/**
 * The user a session token is for, checked as Payload's own strategy checks
 * it; that one turns itself off when the password strategy is.
 */
async function sessionUser({
    headers,
    payload,
    req,
}: AuthStrategyFunctionArgs): Promise<AuthStrategyResult> {
    const token = sessionToken(headers, payload);
    if (!token) return { user: null };
    try {
        const { payload: claims, protectedHeader } = await jwtVerify(
            token,
            new TextEncoder().encode(payload.secret)
        );
        const slug = userCollection(payload);
        const sid = claims.sid;
        if (
            protectedHeader.authVersion !== JWT_AUTH_VERSION ||
            claims.collection !== slug ||
            typeof sid !== "string" ||
            (typeof claims.id !== "string" && typeof claims.id !== "number")
        ) {
            return { user: null };
        }
        // The admin's pages authenticate without a request (Payload's
        // `initReq` passes only the headers), so the query names its resort
        // itself, as one outside a request does: without it, a deployment
        // serving several resorts refuses it.
        const scope = req
            ? { req }
            : {
                  context: resortOptions(
                      await resolveResort({ payload, headers })
                  ).context,
              };
        // A query rather than `findByID`, which the resort guard checks
        // with a read of its own first: this runs on every request, and
        // the guard keeps a query to the resort's users within it.
        const { docs } = await payload.find({
            collection: slug,
            where: { id: { equals: claims.id } },
            limit: 1,
            pagination: false,
            depth: payload.collections[slug]!.config.auth.depth,
            locale: req?.locale ?? undefined,
            overrideAccess: true,
            ...scope,
        });
        const user = docs[0] as unknown as
            | (StoredUser & {
                  sessions?: {
                      id: string;
                      expiresAt?: string | Date | null;
                  }[];
              })
            | undefined;
        if (!user) return { user: null };
        // A session that's ended signs nobody in, whatever its token says.
        const now = Date.now();
        if (
            !user.sessions?.some(
                (session) =>
                    session.id === sid &&
                    session.expiresAt != null &&
                    new Date(session.expiresAt).getTime() > now
            )
        ) {
            return { user: null };
        }
        return {
            user: {
                ...user,
                collection: slug,
                _strategy: "mtncms-sign-in",
                _sid: sid,
            } as never,
        };
    } catch {
        return { user: null };
    }
}

/**
 * The session token from the request, the way Payload's `extractJWT` takes
 * it: a cookie only from an allowed origin, or an Authorization header.
 */
function sessionToken(headers: Headers, payload: Payload): string | null {
    for (const method of payload.config.auth.jwtOrder) {
        const authorization = headers.get("Authorization");
        if (method === "Bearer" && authorization?.startsWith("Bearer ")) {
            return authorization.slice("Bearer ".length);
        }
        if (method === "JWT" && authorization?.startsWith("JWT ")) {
            return authorization.slice("JWT ".length);
        }
        if (method === "cookie") {
            const token = parseCookies(headers).get(
                `${payload.config.cookiePrefix}-token`
            );
            if (token && fromAllowedOrigin(headers, payload.config.csrf)) {
                return token;
            }
        }
    }
    return null;
}

function fromAllowedOrigin(headers: Headers, csrf: string[]): boolean {
    const origin = headers.get("Origin");
    if (origin) return csrf.length === 0 || csrf.includes(origin);
    if (csrf.length === 0) return true;
    const site = headers.get("Sec-Fetch-Site");
    return site === "same-origin" || site === "same-site" || site === "none";
}

/** Signing out ends the session; Payload's own sign-out only does with passwords on. */
const endSession: CollectionAfterLogoutHook = async ({ req }) => {
    const sid = (req.user as { _sid?: string } | null)?._sid;
    if (!req.user || !sid) return;
    const stored = (await req.payload.db.findOne({
        collection: userCollection(req.payload),
        where: { id: { equals: req.user.id } },
        req,
    })) as (StoredUser & { sessions?: { id: string }[] }) | null;
    if (!stored) return;
    await req.payload.db.updateOne({
        collection: userCollection(req.payload),
        id: stored.id,
        data: {
            ...stored,
            sessions: (stored.sessions ?? []).filter((s) => s.id !== sid),
        },
        req,
        returning: false,
    });
};

/** The user's role now, or undefined once they've been signed out. */
async function recheck(
    payload: Payload,
    user: StoredUser,
    provider: SignInProvider,
    resort: Resort
): Promise<Role | undefined> {
    const slug = userCollection(payload);
    const stored = (await payload.db.findOne({
        collection: slug,
        where: { id: { equals: user.id } },
    })) as StoredUser | null;
    if (!stored?.externalId) return stored?.role;

    const checkedAt = stored.signInCheckedAt ?? 0;
    if (Date.now() - checkedAt < RECHECK_MS) return stored.role;
    const refreshToken =
        stored.signInRefreshToken &&
        unseal<string>(payload.secret, stored.signInRefreshToken);
    // Without a refresh token the provider can't be asked again, so the user
    // signs in again: their access is never older than `RECHECK_MS`.
    if (!refreshToken) {
        await signOutEverywhere(payload, stored);
        return undefined;
    }

    // One request asks; any others at the same moment carry on with the
    // last answer. The provider may only take each refresh token once.
    const claimed = await payload.db.updateMany({
        collection: slug,
        where: {
            and: [
                { id: { equals: stored.id } },
                stored.signInCheckedAt == null
                    ? { signInCheckedAt: { exists: false } }
                    : { signInCheckedAt: { equals: checkedAt } },
            ],
        },
        data: { signInCheckedAt: Date.now() },
    });
    if (!claimed?.length) return stored.role;

    try {
        const tokens = await refresh(
            provider,
            provider.issuer(resort),
            refreshToken
        );
        const role =
            tokens.claims.sub === stored.externalId
                ? provider.role(tokens.claims, resort)
                : undefined;
        if (!role) {
            await signOutEverywhere(payload, stored);
            return undefined;
        }
        await payload.db.updateOne({
            collection: slug,
            id: stored.id,
            data: {
                role,
                avatarUrl: pictureOf(tokens.claims),
                ...(tokens.refreshToken && {
                    signInRefreshToken: seal(
                        payload.secret,
                        tokens.refreshToken
                    ),
                }),
            },
            returning: false,
        });
        return role;
    } catch (error) {
        if (error instanceof SignInRefused) {
            await signOutEverywhere(payload, stored);
            return undefined;
        }
        // The provider couldn't be reached: carry on, and ask again at the
        // next check rather than sign everyone out.
        payload.logger.warn({
            err: error,
            msg: `MtnCMS: couldn't check ${stored.email}'s access with ${provider.name}`,
        });
        return stored.role;
    }
}

async function signOutEverywhere(payload: Payload, user: StoredUser) {
    await payload.db.updateOne({
        collection: userCollection(payload),
        id: user.id,
        // The whole user, as Payload's own sign-out passes it: the SQL
        // adapters write a change to `sessions` as a new row otherwise.
        data: { ...user, sessions: [], signInRefreshToken: null },
        returning: false,
    });
}

/**
 * Deletes the users the sign-in made for `subjects` on `resort`'s site, once
 * the data source says the provider deleted them
 * (`ChangeResult.removedUsers`). Only on a site that signs in with `issuer`:
 * another provider's users are other people. Deleted rather than signed out,
 * so someone invited again, with a new `sub`, can sign in with their email,
 * and an account nobody manages can't be taken over with a password reset.
 * Returns how many were deleted.
 */
export async function removeSignInUsers(
    req: PayloadRequest,
    resort: Resort,
    { issuer, subjects }: { issuer: string; subjects: string[] }
): Promise<number> {
    const provider = getOptions(req.payload.config).signIn;
    if (!provider || provider.issuer(resort) !== issuer || !subjects.length) {
        return 0;
    }
    const collection = userCollection(req.payload);
    const { docs } = await req.payload.find({
        collection,
        where: await inResort(req, { externalId: { in: subjects } }),
        depth: 0,
        pagination: false,
        overrideAccess: true,
        req,
    });
    for (const user of docs) {
        // The provider's say: past the guard that keeps a manager, as its
        // say on roles is (`keepAManager`).
        await req.payload.delete({
            collection,
            id: user.id,
            overrideAccess: true,
            context: { [SIGN_IN_CONTEXT]: true },
            req,
        });
    }
    return docs.length;
}

function userCollection(payload: Payload): CollectionSlug {
    return payload.config.admin.user as CollectionSlug;
}

/** The admin's login screen, saying why a sign-in didn't work. */
function toLogin(req: PayloadRequest, error: SignInError): Response {
    const login = `${req.payload.config.routes.admin}/login?signIn=${error}`;
    const headers = new Headers({ location: login });
    headers.append("set-cookie", flowCookie(req, "", 0));
    return new Response(null, { status: 302, headers });
}

function callbackUrl(req: PayloadRequest): string {
    return `${siteOrigin(req)}${req.payload.config.routes.api}${CALLBACK_PATH}`;
}

/**
 * The sign-in's cookie's name: on a deployment serving several resorts,
 * over https, `__Host-mtncms-sign-in`, kept to the address that set it, as
 * the session cookie is (`hostOnlyCookiePrefix()`). Otherwise another
 * resort's site under the same parent domain could set one for the whole
 * domain, holding a sign-in it started, and sign a visitor in as itself.
 */
function flowCookieName(req: PayloadRequest): string {
    return hostOnlyFlow(req) ? `__Host-${FLOW_COOKIE}` : FLOW_COOKIE;
}

function hostOnlyFlow(req: PayloadRequest): boolean {
    return (
        Boolean(getOptions(req.payload.config).resorts) &&
        new URL(callbackUrl(req)).protocol === "https:"
    );
}

function flowCookie(req: PayloadRequest, value: string, maxAge: number) {
    const secure = new URL(callbackUrl(req)).protocol === "https:";
    return [
        `${flowCookieName(req)}=${value}`,
        // A `__Host-` cookie's path is the root.
        `Path=${hostOnlyFlow(req) ? "/" : `${req.payload.config.routes.api}${SIGN_IN_PATH}`}`,
        `Max-Age=${maxAge}`,
        "HttpOnly",
        // Sent when the provider sends the user back, a top-level navigation.
        "SameSite=Lax",
        ...(secure ? ["Secure"] : []),
    ].join("; ");
}

/** Off to the provider, with a fresh flow in a cookie for the way back. */
async function startSignIn(
    req: PayloadRequest,
    provider: SignInProvider,
    returnTo?: string
): Promise<Response> {
    const flow = startFlow();
    try {
        const location = await authorizationUrl(
            provider,
            provider.issuer(await resolveResort(req)),
            { ...flow, redirectUri: callbackUrl(req) }
        );
        const sealed = seal(req.payload.secret, {
            state: flow.state,
            nonce: flow.nonce,
            verifier: flow.verifier,
            ...(returnTo && { returnTo }),
        } satisfies Flow);
        const headers = new Headers({ location });
        headers.append("set-cookie", flowCookie(req, sealed, FLOW_TTL_SECONDS));
        return new Response(null, { status: 302, headers });
    } catch (error) {
        req.payload.logger.error({
            err: error,
            msg: `MtnCMS: couldn't start signing in with ${provider.name}`,
        });
        return toLogin(req, "failed");
    }
}

/** The login screen's "Sign in with {name}": off to the provider. */
export const signInEndpoint: Endpoint = {
    path: SIGN_IN_PATH,
    method: "get",
    handler: async (req) => {
        const provider = getOptions(req.payload.config).signIn;
        if (!provider) return Response.json({}, { status: 404 });
        return startSignIn(req, provider);
    },
};

/**
 * A sign-in the provider starts, e.g. from its dashboard: the same as the
 * login screen's button, for the issuer this site signs in with. Nothing
 * else in the request is trusted: the user still signs in at the provider
 * as themselves, and only lands on a page of this site.
 */
export const signInInitiateEndpoint: Endpoint = {
    path: INITIATE_PATH,
    method: "get",
    handler: async (req) => {
        const provider = getOptions(req.payload.config).signIn;
        if (!provider) return Response.json({}, { status: 404 });
        const query = new URL(req.url!).searchParams;
        if (query.get("iss") !== provider.issuer(await resolveResort(req))) {
            return new Response(null, {
                status: 302,
                headers: {
                    location: `${req.payload.config.routes.admin}/login`,
                },
            });
        }
        return startSignIn(
            req,
            provider,
            sameOrigin(req, query.get("target_link_uri"))
        );
    },
};

/** `target` if it's an absolute URL on this site. */
function sameOrigin(
    req: PayloadRequest,
    target: string | null
): string | undefined {
    if (!target || !URL.canParse(target)) return undefined;
    const url = new URL(target);
    return url.origin === siteOrigin(req) ? url.href : undefined;
}

/** Where the provider sends the user back: signs them in to the admin. */
export const signInCallbackEndpoint: Endpoint = {
    path: CALLBACK_PATH,
    method: "get",
    handler: async (req) => {
        const provider = getOptions(req.payload.config).signIn;
        if (!provider) return Response.json({}, { status: 404 });

        const query = new URL(req.url!).searchParams;
        const sealed = parseCookies(req.headers).get(flowCookieName(req));
        const flow = sealed && unseal<Flow>(req.payload.secret, sealed);
        if (!flow || query.get("state") !== flow.state) {
            return toLogin(req, "failed");
        }
        const error = query.get("error");
        if (error)
            return toLogin(
                req,
                error === "access_denied" ? "denied" : "failed"
            );
        const code = query.get("code");
        if (!code) return toLogin(req, "failed");

        const resort = await resolveResort(req);
        let claims: IdTokenClaims;
        let refreshToken: string | undefined;
        try {
            ({ claims, refreshToken } = await exchangeCode(
                provider,
                provider.issuer(resort),
                {
                    code,
                    redirectUri: callbackUrl(req),
                    verifier: flow.verifier,
                    nonce: flow.nonce,
                }
            ));
        } catch (err) {
            req.payload.logger.error({
                err,
                msg: `MtnCMS: couldn't finish signing in with ${provider.name}`,
            });
            return toLogin(req, "failed");
        }

        const role = provider.role(claims, resort);
        if (!role) return toLogin(req, "denied");

        try {
            const user = await saveUser(req, claims, role, refreshToken);
            const headers = new Headers({
                location: flow.returnTo ?? req.payload.config.routes.admin,
            });
            headers.append("set-cookie", await startSession(req, user));
            headers.append("set-cookie", flowCookie(req, "", 0));
            return new Response(null, { status: 302, headers });
        } catch (err) {
            req.payload.logger.error({
                err,
                msg: `MtnCMS: couldn't sign in ${claims.email ?? claims.sub} with ${provider.name}`,
            });
            return toLogin(req, "failed");
        }
    },
};

/**
 * The provider's user as one of the admin's: found by their ID with the
 * provider, or by verified email the first time (a password account becomes
 * theirs), or added, with a verified email only.
 */
async function saveUser(
    req: PayloadRequest,
    claims: IdTokenClaims,
    role: Role,
    refreshToken: string | undefined
): Promise<StoredUser> {
    const { payload } = req;
    const collection = userCollection(payload);
    // The resort's own editors only.
    const find = async (where: Where) =>
        (
            await payload.find({
                collection,
                where: await inResort(req, where),
                depth: 0,
                limit: 1,
                overrideAccess: true,
                req,
            })
        ).docs[0] as unknown as StoredUser | undefined;

    const email = claims.email?.trim().toLowerCase();
    // Only an address the provider vouches for takes over an account or
    // changes one's email: anyone can type in someone else's.
    const verified = claims.email_verified === true;
    let user = await find({ externalId: { equals: claims.sub } });
    // Nor does one make an account: it would carry someone else's address.
    if (!user && !(email && verified)) {
        throw new Error(
            "The provider didn't verify the email of a user new to this site"
        );
    }
    if (!user) {
        user = await find({ email: { equals: email } });
        if (user?.externalId) {
            throw new Error(
                `${email} is already linked to another account with the provider`
            );
        }
    }

    const data = {
        role,
        ...(claims.name && { name: claims.name }),
        ...(email && verified && { email }),
    };
    const context = { [SIGN_IN_CONTEXT]: true };
    const saved = user
        ? await payload.update({
              collection,
              id: user.id,
              data,
              overrideAccess: true,
              context,
              req,
          })
        : await payload.create({
              collection,
              // Payload needs a password; nobody knows this one, and
              // password sign-in is refused for the provider's users.
              data: {
                  ...data,
                  password: randomBytes(32).toString("hex"),
              },
              overrideAccess: true,
              context,
              req,
          });

    await payload.db.updateOne({
        collection,
        id: saved.id,
        data: {
            externalId: claims.sub,
            signInRefreshToken: refreshToken
                ? seal(payload.secret, refreshToken)
                : null,
            signInCheckedAt: Date.now(),
            avatarUrl: pictureOf(claims),
        },
        req,
        returning: false,
    });
    return saved as unknown as StoredUser;
}

/** A session like Payload's password sign-in makes, as its cookie. */
async function startSession(
    req: PayloadRequest,
    saved: StoredUser
): Promise<string> {
    const { payload } = req;
    const collectionConfig =
        payload.collections[userCollection(payload)]!.config;
    const user = (await payload.db.findOne({
        collection: collectionConfig.slug,
        where: { id: { equals: saved.id } },
        req,
    })) as StoredUser;
    const { sid } = await addSessionToUser({
        collectionConfig,
        payload,
        req,
        user: user as never,
    });
    const fieldsToSign = getFieldsToSign({
        collectionConfig,
        email: user.email,
        sid,
        user: user as never,
    });
    const { token } = await jwtSign({
        fieldsToSign,
        secret: payload.secret,
        tokenExpiration: collectionConfig.auth.tokenExpiration,
    });
    return generatePayloadCookie({
        collectionAuthConfig: collectionConfig.auth,
        cookiePrefix: payload.config.cookiePrefix,
        token,
    }) as string;
}
