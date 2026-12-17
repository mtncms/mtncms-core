import { exportJWK, generateKeyPair, SignJWT } from "jose";
import {
    jwtSign,
    type AuthStrategy,
    type CollectionConfig,
    type PayloadRequest,
    type TextField,
    type UIField,
} from "payload";
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import {
    authorizationUrl,
    clearDiscoveryCache,
    exchangeCode,
    refresh,
    SignInRefused,
    startFlow,
} from "./auth/oidc.ts";
import { seal, unseal } from "./auth/seal.ts";
import {
    RECHECK_MS,
    signInCallbackEndpoint,
    signInEndpoint,
    pictureOf,
    signInInitiateEndpoint,
    withSignIn,
} from "./auth/signIn.ts";
import { mtnManagerSignIn } from "./mtnmanager/signIn.ts";

const jwt = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("payload", async (original) => ({
    ...(await original<typeof import("payload")>()),
    // The session token itself is Payload's to check.
    JWTAuthentication: async () => ({ user: jwt.user }),
}));

const ISSUER = "https://demo.mtnmanager.com";
const provider = mtnManagerSignIn({
    clientId: "site",
    clientSecret: "s3cret",
});
const resort = { slug: "demo" };

let privateKey: CryptoKey;
let jwk: Record<string, unknown>;

beforeAll(async () => {
    const keys = await generateKeyPair("ES256");
    privateKey = keys.privateKey;
    jwk = { ...(await exportJWK(keys.publicKey)), kid: "k1", alg: "ES256" };
});

/** An ID token as the provider signs it. */
function idToken(
    claims: Record<string, unknown> = {},
    { audience = "site", issuer = ISSUER, issuedAt = true } = {}
) {
    const token = new SignJWT({
        account: "demo",
        mtncms_role: "edit",
        email: "pat@example.com",
        // As MtnManager sends it for every active user
        email_verified: true,
        name: "Pat",
        nonce: "n0nce",
        ...claims,
    })
        .setProtectedHeader({ alg: "ES256", kid: "k1" })
        .setSubject("user-1")
        .setIssuer(issuer)
        .setAudience(audience)
        .setExpirationTime("5m");
    return (issuedAt ? token.setIssuedAt() : token).sign(privateKey);
}

/** The provider's token endpoint answers with this, once per request. */
let tokenResponse: () => Promise<Response>;
let tokenRequests: { headers: Headers; body: URLSearchParams }[];

beforeEach(() => {
    clearDiscoveryCache();
    tokenRequests = [];
    tokenResponse = async () =>
        Response.json({ id_token: await idToken(), refresh_token: "r2" });
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL, init?: RequestInit) => {
            const url = String(input);
            if (url === `${ISSUER}/.well-known/openid-configuration`) {
                return Response.json({
                    issuer: ISSUER,
                    authorization_endpoint: `${ISSUER}/oauth/authorize`,
                    token_endpoint: `${ISSUER}/oauth/token`,
                    jwks_uri: `${ISSUER}/.well-known/jwks.json`,
                });
            }
            if (url === `${ISSUER}/.well-known/jwks.json`) {
                return Response.json({ keys: [jwk] });
            }
            if (url === `${ISSUER}/oauth/token`) {
                tokenRequests.push({
                    headers: new Headers(init?.headers),
                    body: new URLSearchParams(String(init?.body)),
                });
                return tokenResponse();
            }
            return new Response(null, { status: 404 });
        })
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    jwt.user = null;
});

describe("the OpenID Connect client", () => {
    it("sends the user to sign in with PKCE", async () => {
        const flow = startFlow();
        const url = new URL(
            await authorizationUrl(provider, ISSUER, {
                ...flow,
                redirectUri: "https://www.example.com/api/cb",
            })
        );
        expect(url.origin + url.pathname).toBe(`${ISSUER}/oauth/authorize`);
        expect(Object.fromEntries(url.searchParams)).toEqual({
            response_type: "code",
            client_id: "site",
            redirect_uri: "https://www.example.com/api/cb",
            scope: "openid email profile",
            state: flow.state,
            nonce: flow.nonce,
            code_challenge: flow.challenge,
            code_challenge_method: "S256",
        });
        expect(flow.challenge).not.toBe(flow.verifier);
    });

    it("trades a code for checked claims, with the client's secret", async () => {
        const { claims, refreshToken } = await exchangeCode(provider, ISSUER, {
            code: "c0de",
            redirectUri: "https://www.example.com/api/cb",
            verifier: "v",
            nonce: "n0nce",
        });
        expect(claims).toMatchObject({ sub: "user-1", mtncms_role: "edit" });
        expect(refreshToken).toBe("r2");

        const [request] = tokenRequests;
        expect(request!.headers.get("authorization")).toBe(
            `Basic ${Buffer.from("site:s3cret").toString("base64")}`
        );
        expect(Object.fromEntries(request!.body)).toEqual({
            grant_type: "authorization_code",
            code: "c0de",
            redirect_uri: "https://www.example.com/api/cb",
            code_verifier: "v",
        });
    });

    it.each([
        ["another sign-in's nonce", {}, {}, "other"],
        ["another client's token", {}, { audience: "elsewhere" }, "n0nce"],
        [
            "another resort's token",
            {},
            { issuer: "https://other.mtnmanager.com" },
            "n0nce",
        ],
    ])("refuses %s", async (_, claims, options, nonce) => {
        tokenResponse = async () =>
            Response.json({ id_token: await idToken(claims, options) });
        await expect(
            exchangeCode(provider, ISSUER, {
                code: "c",
                redirectUri: "r",
                verifier: "v",
                nonce,
            })
        ).rejects.toThrow();
    });

    it("tells a refused refresh token from the provider being down", async () => {
        tokenResponse = async () =>
            Response.json({ error: "invalid_grant" }, { status: 400 });
        await expect(refresh(provider, ISSUER, "r1")).rejects.toBeInstanceOf(
            SignInRefused
        );

        // The site's client was deleted or its secret rotated.
        tokenResponse = async () =>
            Response.json({ error: "invalid_client" }, { status: 401 });
        await expect(refresh(provider, ISSUER, "r1")).rejects.toBeInstanceOf(
            SignInRefused
        );

        tokenResponse = async () => new Response("down", { status: 503 });
        const down = await refresh(provider, ISSUER, "r1").catch((e) => e);
        expect(down).toBeInstanceOf(Error);
        expect(down).not.toBeInstanceOf(SignInRefused);
    });
});

describe("MtnManager's roles", () => {
    const claims = (more: Record<string, unknown>) => ({
        sub: "user-1",
        account: "demo",
        ...more,
    });

    it("are the token's MtnCMS role, on the resort's own site", () => {
        expect(provider.issuer(resort)).toBe(ISSUER);
        expect(provider.manageUrl?.(resort)).toBe(ISSUER);
        expect(provider.role(claims({ mtncms_role: "manage" }), resort)).toBe(
            "manage"
        );
    });

    it("give no access on another resort's site, or without a known role", () => {
        expect(
            provider.role(
                claims({ account: "other", mtncms_role: "manage" }),
                resort
            )
        ).toBeUndefined();
        expect(
            provider.role(claims({ mtncms_role: "owner" }), resort)
        ).toBeUndefined();
        expect(provider.role(claims({}), resort)).toBeUndefined();
    });
});

describe("the user's picture", () => {
    it.each([
        [
            "an https address",
            "https://demo.example.com/a.webp",
            "https://demo.example.com/a.webp",
        ],
        ["none", undefined, null],
        ["an http address", "http://demo.example.com/a.webp", null],
        ["a script", "javascript:alert(1)", null],
        ["not an address", "avatar.webp", null],
        ["not a string", 42, null],
    ])("is kept for %s only when it's https", (_, picture, expected) => {
        expect(pictureOf({ sub: "user-1", picture } as never)).toBe(expected);
    });
});

describe("sealing", () => {
    it("opens with the same secret, and only unchanged", () => {
        const sealed = seal("secret", { a: 1 });
        expect(unseal("secret", sealed)).toEqual({ a: 1 });
        expect(unseal("another", sealed)).toBeUndefined();
        // Change the bytes, not the text: base64url's last character carries
        // padding bits, so swapping characters can leave the bytes as they were.
        const bytes = Buffer.from(sealed, "base64url");
        for (const at of [0, 12, bytes.length - 1]) {
            const changed = Buffer.from(bytes);
            changed[at] ^= 1;
            expect(
                unseal("secret", changed.toString("base64url"))
            ).toBeUndefined();
        }
    });
});

/** A Payload with one user collection, kept in memory. */
function fakePayload(users: Record<string, unknown>[] = []) {
    const matches = (
        user: Record<string, unknown>,
        where: unknown
    ): boolean => {
        const w = where as Record<string, unknown>;
        if (Array.isArray(w.and)) return w.and.every((c) => matches(user, c));
        return Object.entries(w).every(([key, condition]) => {
            const c = condition as {
                equals?: unknown;
                exists?: boolean;
            };
            if ("exists" in c) return (user[key] != null) === c.exists;
            return user[key] === c.equals;
        });
    };
    const payload = {
        secret: "payload-secret",
        config: {
            admin: { user: "users" },
            auth: { jwtOrder: ["JWT", "Bearer", "cookie"] },
            csrf: [] as string[],
            routes: { admin: "/admin", api: "/api" },
            serverURL: "",
            cookiePrefix: "payload",
            custom: { mtncms: { resort: "demo", signIn: provider } },
        },
        collections: {
            users: {
                config: {
                    slug: "users",
                    fields: [],
                    auth: {
                        tokenExpiration: 7200,
                        useSessions: true,
                        cookies: { sameSite: "Lax" },
                    },
                },
            },
        },
        logger: { warn: vi.fn(), error: vi.fn() },
        users,
        findByID: async ({ id }: { id: unknown }) => {
            const user = users.find((u) => u.id === id);
            if (!user) throw new Error("Not found");
            return { ...user };
        },
        find: async ({ where }: { where: unknown }) => ({
            docs: users.filter((u) => matches(u, where)),
        }),
        create: async ({ data }: { data: Record<string, unknown> }) => {
            const user = { id: users.length + 1, ...data };
            users.push(user);
            return user;
        },
        update: async ({
            id,
            data,
        }: {
            id: unknown;
            data: Record<string, unknown>;
        }) =>
            Object.assign(
                users.find((u) => u.id === id)!,
                data
            ),
        db: {
            findOne: async ({ where }: { where: unknown }) =>
                users.find((u) => matches(u, where)) ?? null,
            updateOne: async ({
                id,
                data,
            }: {
                id: unknown;
                data: Record<string, unknown>;
            }) =>
                Object.assign(
                    users.find((u) => u.id === id)!,
                    data
                ),
            updateMany: async ({
                where,
                data,
            }: {
                where: unknown;
                data: Record<string, unknown>;
            }) =>
                users
                    .filter((u) => matches(u, where))
                    .map((u) => Object.assign(u, data)),
        },
    };
    return payload;
}

function request(
    payload: ReturnType<typeof fakePayload>,
    url: string,
    cookie?: string
) {
    return {
        payload,
        url,
        headers: new Headers(cookie ? { cookie } : {}),
        i18n: { language: "en" },
        context: {},
    } as unknown as PayloadRequest;
}

const call = (
    endpoint: typeof signInEndpoint,
    req: PayloadRequest
): Promise<Response> => endpoint.handler(req) as Promise<Response>;

/** Starts a sign-in, and returns its cookie and where it sent the user. */
async function start(payload: ReturnType<typeof fakePayload>) {
    const response = await call(
        signInEndpoint,
        request(payload, "https://www.example.com/api/mtncms/sign-in")
    );
    const location = new URL(response.headers.get("location")!);
    const cookie = response.headers.getSetCookie()[0]!.split(";")[0]!;
    return { response, location, cookie };
}

/** Comes back from the provider, with the nonce its token will carry. */
async function callback(
    payload: ReturnType<typeof fakePayload>,
    cookie: string,
    params: Record<string, string>
) {
    return call(
        signInCallbackEndpoint,
        request(
            payload,
            `https://www.example.com/api/mtncms/sign-in/callback?${new URLSearchParams(params)}`,
            cookie
        )
    );
}

describe("signing in", () => {
    it("sends the user to the resort's provider, back to this site", async () => {
        const { response, location, cookie } = await start(fakePayload());
        expect(response.status).toBe(302);
        expect(location.origin).toBe(ISSUER);
        expect(location.searchParams.get("redirect_uri")).toBe(
            "https://www.example.com/api/mtncms/sign-in/callback"
        );
        expect(cookie).toMatch(/^mtncms-sign-in=/);
        expect(response.headers.getSetCookie()[0]).toContain("HttpOnly");
        expect(response.headers.getSetCookie()[0]).toContain("Secure");
    });

    it("keeps its cookie to the address that set it, on a deployment serving several", async () => {
        const payload = fakePayload();
        Object.assign(payload.config.custom.mtncms, {
            resorts: {
                get: async () => ({ slug: "demo" }),
                fromHost: async () => ({ slug: "demo" }),
            },
        });
        const on = (req: PayloadRequest, cookie?: string) =>
            ({
                ...req,
                headers: new Headers({
                    host: "www.example.com",
                    ...(cookie && { cookie }),
                }),
            }) as unknown as PayloadRequest;
        const response = await call(
            signInEndpoint,
            on(request(payload, "https://www.example.com/api/mtncms/sign-in"))
        );
        const [set] = response.headers.getSetCookie();
        expect(set).toMatch(/^__Host-mtncms-sign-in=.*; Path=\/;.*Secure/);
        const cookie = set!.split(";")[0]!;
        const state = new URL(
            response.headers.get("location")!
        ).searchParams.get("state")!;

        // The same sign-in under the old name, as another site could set it
        const planted = await call(
            signInCallbackEndpoint,
            on(
                request(
                    payload,
                    `https://www.example.com/api/mtncms/sign-in/callback?code=c&state=${state}`
                ),
                cookie.replace(/^__Host-/, "")
            )
        );
        expect(planted.headers.get("location")).toBe(
            "/admin/login?signIn=failed"
        );
        expect(tokenRequests).toHaveLength(0);
    });

    it("comes back to the site's own address, not the server's", async () => {
        const redirectFor = async (url: string, headers: HeadersInit) => {
            const response = await call(signInEndpoint, {
                ...request(fakePayload(), url),
                headers: new Headers(headers),
            } as unknown as PayloadRequest);
            return new URL(response.headers.get("location")!).searchParams.get(
                "redirect_uri"
            );
        };
        // Behind a proxy that ends TLS.
        expect(
            await redirectFor("https://[::]:3000/api/mtncms/sign-in", {
                host: "demo.example",
                "x-forwarded-proto": "https",
            })
        ).toBe("https://demo.example/api/mtncms/sign-in/callback");
        // On its own, in development.
        expect(
            await redirectFor("http://localhost:3000/api/mtncms/sign-in", {
                host: "localhost:3000",
            })
        ).toBe("http://localhost:3000/api/mtncms/sign-in/callback");
    });

    it("adds the user with their role, and signs them in", async () => {
        const payload = fakePayload();
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({
                id_token: await idToken({ nonce }),
                refresh_token: "r1",
            });

        const response = await callback(payload, cookie, {
            code: "c0de",
            state: location.searchParams.get("state")!,
        });

        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/admin");
        expect(
            response.headers
                .getSetCookie()
                .some((c) => c.startsWith("payload-token="))
        ).toBe(true);
        expect(tokenRequests[0]!.body.get("code_verifier")).toBeTruthy();

        const [user] = payload.users as Record<string, unknown>[];
        expect(user).toMatchObject({
            email: "pat@example.com",
            name: "Pat",
            role: "edit",
            externalId: "user-1",
            avatarUrl: null,
        });
        expect(unseal(payload.secret, String(user!.signInRefreshToken))).toBe(
            "r1"
        );
        expect(user!.sessions).toHaveLength(1);
    });

    it("takes over a password account with the same, verified email", async () => {
        const payload = fakePayload([
            { id: 1, email: "pat@example.com", role: "view" },
        ]);
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({
                id_token: await idToken({ nonce, email_verified: true }),
            });

        await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        expect(payload.users).toHaveLength(1);
        expect(payload.users[0]).toMatchObject({
            role: "edit",
            externalId: "user-1",
        });
    });

    it.each([
        ["without email_verified", { email_verified: undefined }],
        ["with email_verified false", { email_verified: false }],
    ])("leaves a password account alone for an email %s", async (_, claims) => {
        const payload = fakePayload([
            { id: 1, email: "pat@example.com", role: "view" },
        ]);
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({ id_token: await idToken({ ...claims, nonce }) });

        await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        expect(payload.users[0]).toEqual({
            id: 1,
            email: "pat@example.com",
            role: "view",
        });
    });

    it("changes a user's email only to a verified one", async () => {
        const payload = fakePayload([
            {
                id: 1,
                email: "pat@example.com",
                role: "edit",
                externalId: "user-1",
            },
        ]);
        const signIn = async (claims: Record<string, unknown>) => {
            const { location, cookie } = await start(payload);
            const nonce = location.searchParams.get("nonce")!;
            tokenResponse = async () =>
                Response.json({
                    id_token: await idToken({ ...claims, nonce }),
                });
            await callback(payload, cookie, {
                code: "c",
                state: location.searchParams.get("state")!,
            });
        };

        await signIn({ email: "lee@example.com", email_verified: false });
        expect(payload.users[0]!.email).toBe("pat@example.com");
        await signIn({ email: "lee@example.com", email_verified: true });
        expect(payload.users[0]!.email).toBe("lee@example.com");
    });

    it.each([
        ["a user without access", { mtncms_role: undefined }, "denied"],
        ["another resort's user", { account: "other" }, "denied"],
    ])("turns away %s", async (_, claims, error) => {
        const payload = fakePayload();
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({ id_token: await idToken({ ...claims, nonce }) });

        const response = await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        expect(response.headers.get("location")).toBe(
            `/admin/login?signIn=${error}`
        );
        expect(payload.users).toHaveLength(0);
    });

    it.each([
        ["without email_verified", { email_verified: undefined }],
        ["with email_verified false", { email_verified: false }],
        ["without an email", { email: undefined }],
    ])("adds nobody for an email %s", async (_, claims) => {
        const payload = fakePayload();
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({ id_token: await idToken({ ...claims, nonce }) });
        const response = await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        expect(response.headers.get("location")).toBe(
            "/admin/login?signIn=failed"
        );
        expect(payload.users).toHaveLength(0);
    });

    it("refuses an ID token that doesn't say when it was issued", async () => {
        const payload = fakePayload();
        const { location, cookie } = await start(payload);
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({
                id_token: await idToken({ nonce }, { issuedAt: false }),
            });
        const response = await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        expect(response.headers.get("location")).toBe(
            "/admin/login?signIn=failed"
        );
        expect(payload.users).toHaveLength(0);
    });

    it("refuses a sign-in it didn't start", async () => {
        const payload = fakePayload();
        const { cookie } = await start(payload);
        const response = await callback(payload, cookie, {
            code: "c",
            state: "forged",
        });
        expect(response.headers.get("location")).toBe(
            "/admin/login?signIn=failed"
        );
        expect(tokenRequests).toHaveLength(0);
    });

    it("says so when the provider turned the user away", async () => {
        const payload = fakePayload();
        const { location, cookie } = await start(payload);
        const response = await callback(payload, cookie, {
            error: "access_denied",
            state: location.searchParams.get("state")!,
        });
        expect(response.headers.get("location")).toBe(
            "/admin/login?signIn=denied"
        );
    });
});

describe("a sign-in MtnManager starts", () => {
    const initiate = (payload: ReturnType<typeof fakePayload>, query = "") =>
        call(
            signInInitiateEndpoint,
            request(
                payload,
                `https://www.example.com/api/mtncms/sign-in/initiate${query}`
            )
        );

    /** Signs in through the sign-in `response` started, and returns where it lands. */
    async function finish(
        payload: ReturnType<typeof fakePayload>,
        response: Response
    ) {
        const location = new URL(response.headers.get("location")!);
        const cookie = response.headers.getSetCookie()[0]!.split(";")[0]!;
        const nonce = location.searchParams.get("nonce")!;
        tokenResponse = async () =>
            Response.json({ id_token: await idToken({ nonce }) });
        const back = await callback(payload, cookie, {
            code: "c",
            state: location.searchParams.get("state")!,
        });
        return back.headers.get("location");
    }

    it("starts a sign-in for this site's issuer, with PKCE", async () => {
        const payload = fakePayload();
        const response = await initiate(
            payload,
            `?iss=${encodeURIComponent(ISSUER)}`
        );
        expect(response.status).toBe(302);
        const location = new URL(response.headers.get("location")!);
        expect(location.origin + location.pathname).toBe(
            `${ISSUER}/oauth/authorize`
        );
        expect(location.searchParams.get("state")).toBeTruthy();
        expect(location.searchParams.get("nonce")).toBeTruthy();
        expect(location.searchParams.get("code_challenge")).toBeTruthy();
        expect(location.searchParams.get("code_challenge_method")).toBe("S256");
        expect(location.searchParams.get("redirect_uri")).toBe(
            "https://www.example.com/api/mtncms/sign-in/callback"
        );
        expect(response.headers.getSetCookie()[0]).toMatch(/^mtncms-sign-in=/);

        expect(await finish(payload, response)).toBe("/admin");
        expect(payload.users[0]).toMatchObject({ externalId: "user-1" });
    });

    it.each([
        [
            "another issuer",
            `?iss=${encodeURIComponent("https://evil.example")}`,
        ],
        ["the issuer with a slash", `?iss=${encodeURIComponent(`${ISSUER}/`)}`],
        ["no issuer", ""],
    ])("doesn't start one for %s", async (_, query) => {
        const response = await initiate(fakePayload(), query);
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/admin/login");
        expect(response.headers.getSetCookie()).toHaveLength(0);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("starts one only for the issuer of the resort whose site it's on", async () => {
        const payload = fakePayload();
        Object.assign(payload.config.custom.mtncms, {
            resorts: {
                get: async () => undefined,
                fromHost: async (host: string) =>
                    ({ "www.example.com": { slug: "demo" } })[host] ?? {
                        slug: "summit-peak",
                    },
            },
        });
        const initiateOn = (host: string) =>
            call(signInInitiateEndpoint, {
                ...request(
                    payload,
                    `https://${host}/api/mtncms/sign-in/initiate?iss=${encodeURIComponent(ISSUER)}`
                ),
                headers: new Headers({ host }),
            } as unknown as PayloadRequest);

        const elsewhere = await initiateOn("www.summitpeak.com");
        expect(elsewhere.headers.get("location")).toBe("/admin/login");
        expect(fetch).not.toHaveBeenCalled();

        const own = await initiateOn("www.example.com");
        expect(new URL(own.headers.get("location")!).origin).toBe(ISSUER);
    });

    it("lands on a target_link_uri on this site", async () => {
        const payload = fakePayload();
        const target = "https://www.example.com/admin/collections/pages?x=1";
        const response = await initiate(
            payload,
            `?${new URLSearchParams({ iss: ISSUER, target_link_uri: target })}`
        );
        expect(await finish(payload, response)).toBe(target);
    });

    it.each([
        "https://evil.example/admin",
        "//evil.example/admin",
        "/admin/collections/pages",
        "javascript:alert(1)",
    ])("ignores the target_link_uri %s", async (target) => {
        const payload = fakePayload();
        const response = await initiate(
            payload,
            `?${new URLSearchParams({ iss: ISSUER, target_link_uri: target })}`
        );
        expect(await finish(payload, response)).toBe("/admin");
    });
});

describe("a signed-in user's access", () => {
    const users = withSignIn(
        { slug: "users", auth: true, fields: [] } as CollectionConfig,
        provider
    );
    const strategy = (users.auth as { strategies: AuthStrategy[] })
        .strategies[0]!;

    function signedIn(user: Record<string, unknown>) {
        const payload = fakePayload([
            {
                id: 1,
                email: "pat@example.com",
                role: "edit",
                externalId: "user-1",
                sessions: [
                    { id: "s1", expiresAt: new Date(Date.now() + 3600_000) },
                ],
                ...user,
            },
        ]);
        jwt.user = { ...payload.users[0] };
        const authenticate = () =>
            strategy.authenticate({
                payload,
                headers: new Headers(),
            } as never);
        return { payload, authenticate };
    }

    const stale = () => ({
        signInCheckedAt: Date.now() - RECHECK_MS - 1,
        signInRefreshToken: seal("payload-secret", "r1"),
    });

    it("isn't checked again for two hours", async () => {
        const { authenticate } = signedIn({
            signInCheckedAt: Date.now(),
            signInRefreshToken: seal("payload-secret", "r1"),
        });
        expect((await authenticate()).user).toMatchObject({ role: "edit" });
        expect(tokenRequests).toHaveLength(0);
    });

    it("then follows the provider's role, with its next refresh token", async () => {
        const { payload, authenticate } = signedIn(stale());
        tokenResponse = async () =>
            Response.json({
                id_token: await idToken({
                    mtncms_role: "manage",
                    picture: "https://demo.example.com/avatar.webp",
                }),
                refresh_token: "r2",
            });

        expect((await authenticate()).user).toMatchObject({ role: "manage" });
        expect(tokenRequests[0]!.body.get("refresh_token")).toBe("r1");
        const [user] = payload.users;
        expect(user!.role).toBe("manage");
        expect(user!.avatarUrl).toBe("https://demo.example.com/avatar.webp");
        expect(unseal(payload.secret, String(user!.signInRefreshToken))).toBe(
            "r2"
        );
    });

    it.each([
        [
            "refused",
            () => Response.json({ error: "invalid_grant" }, { status: 400 }),
        ],
        [
            "the site's client is gone",
            () => Response.json({ error: "invalid_client" }, { status: 401 }),
        ],
        [
            "without access now",
            async () =>
                Response.json({
                    id_token: await idToken({ mtncms_role: undefined }),
                }),
        ],
    ])("signs them out everywhere once %s", async (_, response) => {
        const { payload, authenticate } = signedIn(stale());
        tokenResponse = async () => response();

        expect((await authenticate()).user).toBeNull();
        expect(payload.users[0]!.sessions).toEqual([]);
        expect(payload.users[0]!.signInRefreshToken).toBeNull();
    });

    it.each([
        ["no refresh token", { signInRefreshToken: null }],
        ["one that doesn't open", { signInRefreshToken: "garbage" }],
    ])("signs them out once due, with %s", async (_, token) => {
        const { payload, authenticate } = signedIn({ ...stale(), ...token });

        expect((await authenticate()).user).toBeNull();
        expect(payload.users[0]!.sessions).toEqual([]);
        expect(tokenRequests).toHaveLength(0);
    });

    it("doesn't let anyone write the refresh token", () => {
        const field = users.fields.find(
            (f) => "name" in f && f.name === "signInRefreshToken"
        ) as TextField;
        const self = { req: { user: { id: 1, role: "manage" } } } as never;
        expect(field.access?.create?.(self)).toBe(false);
        expect(field.access?.update?.(self)).toBe(false);
    });

    it("keeps them signed in while the provider is down", async () => {
        const { payload, authenticate } = signedIn(stale());
        tokenResponse = async () => new Response("down", { status: 503 });

        expect((await authenticate()).user).toMatchObject({ role: "edit" });
        expect(payload.users[0]!.sessions).toHaveLength(1);
        expect(payload.logger.warn).toHaveBeenCalled();
    });

    it("asks once when requests arrive together", async () => {
        const { authenticate } = signedIn(stale());
        await Promise.all([authenticate(), authenticate(), authenticate()]);
        expect(tokenRequests).toHaveLength(1);
    });

    it("leaves password users to Payload", async () => {
        const { authenticate } = signedIn({ externalId: null });
        expect((await authenticate()).user).toMatchObject({ role: "edit" });
        expect(tokenRequests).toHaveLength(0);
    });

    it("sends the provider's users no password reset email", async () => {
        const [hook] = users.hooks!.beforeOperation!;
        const { payload } = signedIn({});
        payload.users.push({ id: 2, email: "lee@example.com" });
        const forgot = (email: string) =>
            hook!({
                args: { data: { email } },
                operation: "forgotPassword",
                req: { payload },
            } as never);

        expect(await forgot(" Pat@Example.com")).toMatchObject({
            disableEmail: true,
        });
        expect(await forgot("lee@example.com")).not.toHaveProperty(
            "disableEmail"
        );
        expect(await forgot("nobody@example.com")).not.toHaveProperty(
            "disableEmail"
        );
    });

    it("refuses password sign-in to the provider's users", () => {
        const [hook] = users.hooks!.beforeLogin!;
        const req = { i18n: { language: "en" } } as PayloadRequest;
        expect(() =>
            hook!({ user: { externalId: "user-1" }, req } as never)
        ).toThrow("This account signs in with MtnManager.");
        const local = { email: "a@example.com" };
        expect(hook!({ user: local, req } as never)).toBe(local);
    });
});

describe("the provider's users' accounts", () => {
    const users = withSignIn(
        {
            slug: "users",
            auth: true,
            fields: [
                { name: "name", type: "text" },
                {
                    name: "email",
                    type: "email",
                    access: {
                        update: ({ req }) =>
                            (req.user as { role?: string } | null)?.role ===
                            "manage",
                    },
                },
            ],
        } as CollectionConfig,
        provider
    );
    const field = (name: string) =>
        users.fields.find((f) => "name" in f && f.name === name) as TextField;
    const manager = { id: 2, role: "manage" };
    const update = (name: string, doc: object, user: object = manager) =>
        field(name).access!.update!({ req: { user }, doc } as never);

    it("keep their email, name and password", () => {
        for (const name of ["email", "name", "password"]) {
            expect(update(name, { id: 1, externalId: "user-1" })).toBe(false);
            expect(
                update(name, { id: 1, externalId: "user-1" }, { id: 1 })
            ).toBe(false);
            expect(update(name, { id: 1 })).toBe(true);
        }
    });

    it("leave other accounts to the fields' own access", () => {
        expect(update("email", { id: 1 }, { id: 1, role: "edit" })).toBe(false);
    });

    it("stand for the password with a field that's never stored or shown", () => {
        expect(field("password")).toMatchObject({
            virtual: true,
            hidden: true,
            admin: { disabled: true },
        });
    });

    it("say at the top to manage them with the provider", () => {
        const note = users.fields[0] as UIField;
        expect(note).toMatchObject({
            type: "ui",
            admin: {
                components: { Field: "@mtncms/core/admin#ManagedBySignIn" },
                disabled: { column: true },
            },
        });
        const shown = (data: object) =>
            note.admin!.condition!(data, data, {} as never);
        expect(shown({ externalId: "user-1" })).toBe(true);
        expect(shown({})).toBe(false);
    });

    it("are changed as usual with sign-in off", () => {
        const plain = withSignIn(
            { slug: "users", auth: true, fields: [] } as CollectionConfig,
            undefined
        );
        expect(
            plain.fields.some((f) => "name" in f && f.name === "password")
        ).toBe(false);
    });
});

describe("with password sign-in off", () => {
    const users = withSignIn(
        { slug: "users", auth: true, fields: [] } as CollectionConfig,
        provider,
        { passwordSignIn: false }
    );
    const strategy = (users.auth as { strategies: AuthStrategy[] })
        .strategies[0]!;

    it("has no password form, and makes accounts only by signing in", () => {
        expect(users.auth).toMatchObject({
            disableLocalStrategy: {
                enableFields: true,
                optionalPassword: true,
            },
        });
        expect(users.access!.create!({} as never)).toBe(false);
        expect(users.hooks?.beforeLogin).toBeUndefined();
    });

    function withSession(user: Record<string, unknown>) {
        const payload = fakePayload([
            {
                id: 1,
                email: "pat@example.com",
                role: "edit",
                externalId: "user-1",
                signInCheckedAt: Date.now(),
                sessions: [
                    { id: "s1", expiresAt: new Date(Date.now() + 3600_000) },
                    { id: "s0", expiresAt: new Date(Date.now() - 1000) },
                ],
                ...user,
            },
        ]);
        const token = (sid = "s1") =>
            jwtSign({
                fieldsToSign: { id: 1, collection: "users", sid },
                secret: payload.secret,
                tokenExpiration: 7200,
            }).then(({ token }) => token);
        const authenticate = (headers: Record<string, string>) =>
            strategy.authenticate({
                payload,
                headers: new Headers(headers),
            } as never);
        return { payload, token, authenticate };
    }

    it("takes the provider's users' sessions", async () => {
        const { token, authenticate } = withSession({});
        const { user } = await authenticate({
            cookie: `payload-token=${await token()}`,
        });
        expect(user).toMatchObject({ email: "pat@example.com", _sid: "s1" });
    });

    it("refuses an ended session, a forged token, and password accounts", async () => {
        const { token, authenticate } = withSession({});
        for (const sid of ["s9", "s0"]) {
            expect(
                (
                    await authenticate({
                        authorization: `JWT ${await token(sid)}`,
                    })
                ).user
            ).toBeNull();
        }
        const forged = await jwtSign({
            fieldsToSign: { id: 1, collection: "users", sid: "s1" },
            secret: "another secret",
            tokenExpiration: 7200,
        });
        expect(
            (await authenticate({ authorization: `JWT ${forged.token}` })).user
        ).toBeNull();

        const local = withSession({ externalId: null });
        expect(
            (
                await local.authenticate({
                    authorization: `JWT ${await local.token()}`,
                })
            ).user
        ).toBeNull();
    });

    it("signs nobody in from another resort's site", async () => {
        const { payload, token, authenticate } = withSession({
            resort: "summit-peak",
        });
        Object.assign(payload.config.custom.mtncms, {
            resorts: {
                get: async () => undefined,
                fromHost: async (host: string) => ({
                    slug:
                        host === "www.summitpeak.com"
                            ? "summit-peak"
                            : "mont-brume",
                }),
            },
        });
        const authorization = `JWT ${await token()}`;
        expect(
            (await authenticate({ authorization, host: "www.summitpeak.com" }))
                .user
        ).toMatchObject({ email: "pat@example.com" });
        expect(
            (await authenticate({ authorization, host: "www.montbrume.ca" }))
                .user
        ).toBeNull();
    });

    it("takes a cookie only from an allowed origin", async () => {
        const { payload, token, authenticate } = withSession({});
        payload.config.csrf = ["https://www.example.com"];
        const cookie = `payload-token=${await token()}`;
        expect(
            (await authenticate({ cookie, origin: "https://evil.example" }))
                .user
        ).toBeNull();
        expect(
            (await authenticate({ cookie, origin: "https://www.example.com" }))
                .user
        ).not.toBeNull();
    });

    it("ends the session on sign-out", async () => {
        const { payload } = withSession({
            sessions: [{ id: "s1" }, { id: "s2" }],
        });
        const [endSession] = users.hooks!.afterLogout!;
        await endSession!({
            req: { payload, user: { id: 1, _sid: "s1" } },
        } as never);
        expect(payload.users[0]!.sessions).toEqual([{ id: "s2" }]);
    });
});
