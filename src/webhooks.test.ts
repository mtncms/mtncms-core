import { beforeEach, describe, expect, it, vi } from "vitest";

const expired = vi.hoisted(() => [] as unknown[][]);
vi.mock("next/cache.js", () => ({
    revalidatePath: () => {},
    revalidateTag: (...args: unknown[]) => expired.push(args),
}));

import { generateKeyPairSync, sign, type KeyObject } from "crypto";

import { SIGN_IN_CONTEXT } from "./auth/signIn.ts";
import { changesEndpoint } from "./endpoints/changes.ts";
import type { ServiceKey, ServiceKeys } from "./mtnmanager/serviceKeys.ts";
import { ServiceKeysUnavailable } from "./mtnmanager/serviceKeys.ts";
import { mtnManagerSignIn } from "./mtnmanager/signIn.ts";
import { mtnManager } from "./mtnmanager/source.ts";
import {
    changeOf,
    MAX_WEBHOOK_BYTES,
    mtnManagerChanges,
    readWebhook,
    signedBy,
} from "./mtnmanager/webhooks.ts";

function keyPair(kid: string) {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    return {
        privateKey,
        key: {
            ...publicKey.export({ format: "jwk" }),
            alg: "EdDSA",
            kid,
        } as ServiceKey,
    };
}

const { privateKey: SIGNING_KEY, key: KEY } = keyPair("one");
const OTHER = keyPair("two");
const NOW = Date.UTC(2026, 9, 31, 12);
const resort = { slug: "summit-peak" };
const KEYS: ServiceKeys = {
    get: async () => [KEY],
    refresh: async () => [KEY],
};

function signWebhook(
    privateKey: KeyObject,
    id: string,
    timestamp: number,
    body: string
) {
    const signature = sign(
        null,
        Buffer.from(`${id}.${timestamp}.${body}`),
        privateKey
    );
    return `v1a,${signature.toString("base64")}`;
}

function webhook({
    id = `msg_${Math.random()}`,
    account = "summit-peak",
    type = "report.changed",
    privateKey = SIGNING_KEY,
    sentAt = NOW,
    types = ["lift", "parking_lot"],
    user,
}: {
    id?: string;
    account?: string;
    type?: string;
    privateKey?: KeyObject;
    sentAt?: number;
    types?: unknown;
    user?: unknown;
} = {}) {
    const body = JSON.stringify({
        type,
        timestamp: new Date(sentAt).toISOString(),
        data:
            type === "user.deleted"
                ? { account, user }
                : { account, resource_types: types },
    });
    const timestamp = Math.floor(sentAt / 1000);
    const headers = new Headers({
        "webhook-id": id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": signWebhook(privateKey, id, timestamp, body),
    });
    return { headers, text: async () => body, body };
}

const verified = (
    message: ReturnType<typeof webhook>,
    keys = [KEY],
    body = message.body,
    now = NOW
) => {
    const signed = readWebhook(message.headers, body, now);
    return signed !== undefined && signedBy(signed, keys);
};

describe("a webhook's signature", () => {
    it("takes MtnManager's signature, among others", () => {
        const message = webhook();
        expect(verified(message)).toBe(true);
        message.headers.set(
            "webhook-signature",
            `v1,bm90IGl0 ${message.headers.get("webhook-signature")}`
        );
        expect(verified(message)).toBe(true);
    });

    it("takes any of the resort's keys", () => {
        expect(verified(webhook(), [OTHER.key, KEY])).toBe(true);
    });

    it("refuses another key's, a changed body, or an old one", () => {
        expect(verified(webhook({ privateKey: OTHER.privateKey }))).toBe(false);
        const message = webhook();
        expect(verified(message, [KEY], `${message.body} `)).toBe(false);
        expect(
            readWebhook(message.headers, message.body, NOW + 6 * 60 * 1000)
        ).toBeUndefined();
        expect(readWebhook(new Headers(), message.body, NOW)).toBeUndefined();
    });

    it("refuses HMAC signatures", () => {
        const message = webhook();
        message.headers.set("webhook-signature", "v1,bm9wZQ==");
        expect(readWebhook(message.headers, message.body, NOW)).toBeUndefined();
    });
});

describe("mtnManagerChanges", () => {
    const receiver = mtnManagerChanges(true, KEYS, { now: () => NOW });

    it("clears what the resource types that changed show", async () => {
        await expect(receiver.receive(webhook(), resort)).resolves.toEqual({
            ok: true,
            kinds: [],
            facets: ["lifts", "parkingLots"],
        });
    });

    it("clears all of the report when MtnManager doesn't say what changed", async () => {
        await expect(
            receiver.receive(webhook({ types: null }), resort)
        ).resolves.toMatchObject({ kinds: ["report", "webcams"] });
    });

    it("acts on a message each time it's sent", async () => {
        await receiver.receive(webhook({ id: "msg_twice" }), resort);
        await expect(
            receiver.receive(webhook({ id: "msg_twice" }), resort)
        ).resolves.toMatchObject({ facets: ["lifts", "parkingLots"] });
    });

    it("refuses another resort's", async () => {
        await expect(
            receiver.receive(webhook({ account: "mont-brume" }), resort)
        ).resolves.toMatchObject({ ok: false, status: 403 });
    });

    it("refuses a bad signature", async () => {
        const bad = webhook();
        bad.headers.set(
            "webhook-signature",
            `v1a,${Buffer.alloc(64).toString("base64")}`
        );
        await expect(receiver.receive(bad, resort)).resolves.toMatchObject({
            ok: false,
            status: 401,
        });
    });

    it("ignores other events", async () => {
        await expect(
            receiver.receive(webhook({ type: "something.else" }), resort)
        ).resolves.toEqual({ ok: true, kinds: [] });
    });

    it("names the user MtnManager deleted, and its sign-in's issuer", async () => {
        await expect(
            receiver.receive(
                webhook({ type: "user.deleted", user: "6f1c2a8e" }),
                resort
            )
        ).resolves.toEqual({
            ok: true,
            kinds: [],
            removedUsers: {
                issuer: "https://summit-peak.mtnmanager.com",
                subjects: ["6f1c2a8e"],
            },
        });
        const elsewhere = mtnManagerChanges(true, KEYS, {
            apiBaseDomain: "mtnmanager.dev",
            now: () => NOW,
        });
        await expect(
            elsewhere.receive(
                webhook({ type: "user.deleted", user: "6f1c2a8e" }),
                resort
            )
        ).resolves.toMatchObject({
            removedUsers: { issuer: "https://summit-peak.mtnmanager.dev" },
        });
    });

    it("refuses a user.deleted that names no user", async () => {
        for (const user of [undefined, "", 7]) {
            await expect(
                receiver.receive(
                    webhook({ type: "user.deleted", user }),
                    resort
                )
            ).resolves.toMatchObject({ ok: false, status: 400 });
        }
    });

    it("refuses another resort's, whatever the event", async () => {
        await expect(
            receiver.receive(
                webhook({ account: "mont-brume", type: "something.else" }),
                resort
            )
        ).resolves.toMatchObject({ ok: false, status: 403 });
    });

    it("looks for a new key before refusing a signature", async () => {
        const refresh = vi.fn(async () => [KEY, OTHER.key]);
        const rotated = mtnManagerChanges(
            true,
            { get: async () => [KEY], refresh },
            { now: () => NOW }
        );
        await expect(
            rotated.receive(webhook({ privateKey: OTHER.privateKey }), resort)
        ).resolves.toMatchObject({ ok: true });
        expect(refresh).toHaveBeenCalledWith("summit-peak");
    });

    it("fetches no keys for what isn't a signed webhook", async () => {
        const get = vi.fn(async () => [KEY]);
        const unread = mtnManagerChanges(
            true,
            { get, refresh: get },
            { now: () => NOW }
        );
        await unread.receive(webhook({ sentAt: NOW - 10 * 60 * 1000 }), resort);
        expect(get).not.toHaveBeenCalled();
    });

    it("reads no body for what isn't a signed webhook, nor a large one", async () => {
        const text = vi.fn(async () => "{}");
        expect(
            await receiver.receive({ headers: new Headers(), text }, resort)
        ).toMatchObject({ ok: false, status: 401 });
        const large = webhook();
        large.headers.set("content-length", String(MAX_WEBHOOK_BYTES + 1));
        expect(
            await receiver.receive({ headers: large.headers, text }, resort)
        ).toMatchObject({ ok: false, status: 413 });
        expect(text).not.toHaveBeenCalled();
        expect(
            await receiver.receive(
                {
                    headers: webhook().headers,
                    text: async () => "x".repeat(MAX_WEBHOOK_BYTES + 1),
                },
                resort
            )
        ).toMatchObject({ ok: false, status: 413 });
    });

    it("asks for it again when the resort's keys aren't available", async () => {
        const unavailable = mtnManagerChanges(
            true,
            {
                get: async () => {
                    throw new ServiceKeysUnavailable("down");
                },
                refresh: async () => [],
            },
            { now: () => NOW }
        );
        await expect(
            unavailable.receive(webhook(), resort)
        ).resolves.toMatchObject({ ok: false, status: 503 });
    });

    it("isn't there for a resort without webhooks", async () => {
        const perResort = mtnManagerChanges(
            (site) => site.slug === "summit-peak",
            KEYS,
            { now: () => NOW }
        );
        await expect(
            perResort.receive(webhook({ account: "mont-brume" }), {
                slug: "mont-brume",
            })
        ).resolves.toMatchObject({ ok: false, status: 404 });
    });
});

describe("changeOf", () => {
    it("maps each resource type to what it touches, once", () => {
        expect(
            changeOf(["grooming_record", "run", "image", "snow_report"])
        ).toEqual({
            kinds: [],
            facets: ["runs", "terrainParks", "amenities", "snowReports"],
        });
    });

    it("clears every page for the account or a custom hostname", () => {
        expect(changeOf(["lift", "account"])).toEqual({
            kinds: [],
            everything: true,
        });
        expect(changeOf(["custom_hostname"])).toMatchObject({
            everything: true,
        });
    });

    it("clears the weather when its provider changes", () => {
        expect(changeOf(["weather_provider", "news"])).toEqual({
            kinds: ["weather"],
            facets: ["news"],
        });
    });

    it("ignores what a site doesn't show, and types it doesn't know", () => {
        expect(
            changeOf(["custom_data", "mobile_app_banner", "lift_queue", 7])
        ).toEqual({ kinds: [] });
    });
});

describe("mtnManager's webhooks", () => {
    it("keep the report longer only for a resort that has them", async () => {
        expect(await mtnManager().pushesChanges?.(resort)).toBe(false);
        expect(
            await mtnManager({ webhooks: true }).pushesChanges?.(resort)
        ).toBe(true);
        expect(
            await mtnManager({ webhooks: () => false }).pushesChanges?.(resort)
        ).toBe(false);
    });
});

describe("the changes endpoint", () => {
    beforeEach(() => {
        expired.length = 0;
    });

    function request(
        message: ReturnType<typeof webhook>,
        onRevalidate = vi.fn(),
        kv = { set: vi.fn(async (_key: string, _value: unknown) => {}) },
        versions = true
    ) {
        const req = {
            headers: message.headers,
            text: message.text,
            context: { resort },
            payload: {
                kv,
                logger: { error: vi.fn() },
                config: {
                    custom: {
                        mtncms: {
                            resort: "summit-peak",
                            onRevalidate,
                            cache: { versions },
                        },
                    },
                },
            },
        };
        return { req, onRevalidate, kv };
    }

    const endpoint = changesEndpoint(
        mtnManagerChanges(true, KEYS, { now: () => NOW })
    );

    it("expires what changed at once, then tells onRevalidate", async () => {
        const { req, onRevalidate, kv } = request(webhook());
        const response = await endpoint.handler(req as never);
        expect(response.status).toBe(204);
        // Cached responses are keyed by it, so pages read the change.
        expect(kv.set).toHaveBeenCalledWith(
            "mtncms:live-version:summit-peak",
            expect.stringMatching(/^\d+$/)
        );
        expect(expired).toEqual([
            ["mtn:summit-peak:live:lifts", { expire: 0 }],
            ["mtn:summit-peak:live:parkingLots", { expire: 0 }],
        ]);
        expect(onRevalidate).toHaveBeenCalledWith({
            resort: { slug: "summit-peak" },
            paths: [],
            tags: [
                "mtn:summit-peak:live:lifts",
                "mtn:summit-peak:live:parkingLots",
            ],
            facets: ["lifts", "parkingLots"],
            reason: "data",
        });
    });

    it("clears the whole site for the account", async () => {
        const { req, onRevalidate } = request(webhook({ types: ["account"] }));
        expect((await endpoint.handler(req as never)).status).toBe(204);
        expect(expired).toEqual([["mtn:summit-peak", { expire: 0 }]]);
        expect(onRevalidate).toHaveBeenCalledWith({
            resort: { slug: "summit-peak" },
            paths: [],
            tags: ["mtn:summit-peak"],
            reason: "data",
        });
    });

    it("clears nothing for what the site doesn't show", async () => {
        const { req, onRevalidate, kv } = request(
            webhook({ types: ["custom_data"] })
        );
        expect((await endpoint.handler(req as never)).status).toBe(204);
        expect(expired).toEqual([]);
        expect(kv.set).not.toHaveBeenCalled();
        expect(onRevalidate).not.toHaveBeenCalled();
    });

    it("asks for it again when onRevalidate fails", async () => {
        const { req } = request(
            webhook({ id: "msg_retried" }),
            vi.fn(async () => {
                throw new Error("the CDN is down");
            })
        );
        const response = await endpoint.handler(req as never);
        expect(response.status).toBe(503);
        // This server's cache is cleared all the same.
        expect(expired).toHaveLength(2);

        // The same message again is acted on.
        const again = request(webhook({ id: "msg_retried" }));
        expect((await endpoint.handler(again.req as never)).status).toBe(204);
        expect(again.onRevalidate).toHaveBeenCalled();
    });

    it("asks for it again, expiring what changed all the same, when its version can't be recorded", async () => {
        const { req, onRevalidate } = request(
            webhook({ id: "msg_unversioned" }),
            vi.fn(),
            {
                set: vi.fn(async () => {
                    throw new Error("the database is down");
                }),
            }
        );
        const response = await endpoint.handler(req as never);
        expect(response.status).toBe(503);
        expect(expired).toHaveLength(2);
        expect(onRevalidate).toHaveBeenCalled();
    });

    it("records no version where the cache keeps no live data", async () => {
        const { req, onRevalidate, kv } = request(
            webhook({ id: "msg_no_versions" }),
            vi.fn(),
            undefined,
            false
        );
        expect((await endpoint.handler(req as never)).status).toBe(204);
        expect(kv.set).not.toHaveBeenCalled();
        expect(expired).toHaveLength(2);
        expect(onRevalidate).toHaveBeenCalled();
    });

    it("says why it refused", async () => {
        const { req } = request(webhook({ account: "mont-brume" }));
        const response = await endpoint.handler(req as never);
        expect(response.status).toBe(403);
        expect(expired).toEqual([]);
    });
});

describe("a deleted user", () => {
    const ISSUER = "https://summit-peak.mtnmanager.com";
    const endpoint = changesEndpoint(
        mtnManagerChanges(true, KEYS, { now: () => NOW })
    );

    function request({
        signIn = mtnManagerSignIn({ clientId: "id", clientSecret: "secret" }),
        users = [{ id: 4 }],
        remove = vi.fn(async () => ({})),
    }: {
        signIn?: ReturnType<typeof mtnManagerSignIn> | null;
        users?: { id: number }[];
        remove?: ReturnType<typeof vi.fn>;
    } = {}) {
        const message = webhook({ type: "user.deleted", user: "6f1c2a8e" });
        const find = vi.fn(async () => ({ docs: users }));
        const req = {
            headers: message.headers,
            text: message.text,
            context: { resort },
            payload: {
                find,
                delete: remove,
                logger: { error: vi.fn() },
                config: {
                    admin: { user: "users" },
                    custom: {
                        mtncms: {
                            resort: "summit-peak",
                            signIn: signIn ?? undefined,
                            cache: { versions: true },
                        },
                    },
                },
            },
        };
        return { req, find, remove };
    }

    it("is deleted on a site that signs in with MtnManager", async () => {
        const { req, find, remove } = request();
        expect((await endpoint.handler(req as never)).status).toBe(204);
        expect(find).toHaveBeenCalledWith(
            expect.objectContaining({
                collection: "users",
                where: { externalId: { in: ["6f1c2a8e"] } },
                overrideAccess: true,
            })
        );
        expect(remove).toHaveBeenCalledWith(
            expect.objectContaining({
                collection: "users",
                id: 4,
                context: { [SIGN_IN_CONTEXT]: true },
            })
        );
        // Nothing the site shows changed.
        expect(expired).toEqual([]);
    });

    it("is no error once gone, so a repeat changes nothing", async () => {
        const { req, remove } = request({ users: [] });
        expect((await endpoint.handler(req as never)).status).toBe(204);
        expect(remove).not.toHaveBeenCalled();
    });

    it("is left alone on a site that signs in elsewhere, or not at all", async () => {
        const elsewhere = request({
            signIn: {
                ...mtnManagerSignIn({ clientId: "id", clientSecret: "secret" }),
                issuer: () => "https://accounts.example.com",
            },
        });
        expect((await endpoint.handler(elsewhere.req as never)).status).toBe(
            204
        );
        expect(elsewhere.find).not.toHaveBeenCalled();

        const none = request({ signIn: null });
        expect((await endpoint.handler(none.req as never)).status).toBe(204);
        expect(none.find).not.toHaveBeenCalled();
    });

    it("is asked for again when the delete fails", async () => {
        const { req } = request({
            remove: vi.fn(async () => {
                throw new Error("the database is down");
            }),
        });
        expect((await endpoint.handler(req as never)).status).toBe(503);
    });

    it("comes with the issuer MtnManager's sign-in has", () => {
        expect(
            mtnManagerSignIn({ clientId: "id", clientSecret: "s" }).issuer(
                resort
            )
        ).toBe(ISSUER);
    });
});
