import type {
    CollectionConfig,
    Config,
    Field,
    FieldHook,
    PayloadRequest,
    TextField,
} from "payload";
import { describe, expect, it, vi } from "vitest";

import { hasRole } from "./access.ts";
import { SIGN_IN_CONTEXT } from "./auth/signIn.ts";
import {
    emailField,
    roleField,
    usersCollection,
    withPasswordReset,
} from "./collections/users.ts";
import { syncAmenitiesEndpoint } from "./endpoints/syncAmenities.ts";
import { resolveOptions } from "./options.ts";
import { mtnCMS } from "./plugin.ts";

function pluginConfig(users: CollectionConfig = usersCollection) {
    return mtnCMS({ resort: "demo" })({
        admin: { user: "users" },
        collections: [users],
    } as unknown as Config) as Config & {
        collections: CollectionConfig[];
    };
}

const config = pluginConfig();
const collection = (slug: string) =>
    config.collections.find((c) => c.slug === slug)!;

const user = (role?: string, id = 1) => ({ id, role });

/** Runs an access function as `who`. */
function allowed(
    access: ((args: never) => unknown) | undefined,
    who: ReturnType<typeof user> | null
) {
    return access!({ req: { user: who } } as never);
}

describe("roles", () => {
    it("each include the one before", () => {
        expect(hasRole(user("view"), "view")).toBe(true);
        expect(hasRole(user("view"), "edit")).toBe(false);
        expect(hasRole(user("edit"), "edit")).toBe(true);
        expect(hasRole(user("edit"), "manage")).toBe(false);
        expect(hasRole(user("manage"), "view")).toBe(true);
    });

    it("give nothing to a user without a known role, or to no one", () => {
        expect(hasRole(user(), "view")).toBe(false);
        expect(hasRole(user("admin"), "view")).toBe(false);
        expect(hasRole(null, "view")).toBe(false);
    });
});

describe("access by role", () => {
    it.each(["pages", "images", "documents", "events"])(
        "lets editors, not viewers, change %s",
        (slug) => {
            const { access } = collection(slug);
            for (const operation of ["create", "update", "delete"] as const) {
                expect(allowed(access?.[operation], user("view"))).toBe(false);
                expect(allowed(access?.[operation], user("edit"))).toBe(true);
            }
            // Viewers see drafts.
            expect(allowed(access?.read, user("view"))).toBe(true);
        }
    );

    it.each(["fonts", "redirects"])("lets only managers change %s", (slug) => {
        const { access } = collection(slug);
        expect(allowed(access?.update, user("edit"))).toBe(false);
        expect(allowed(access?.update, user("manage"))).toBe(true);
    });

    it.each(["site-settings", "header", "footer"])(
        "lets only managers change %s, and nobody delete it",
        (slug) => {
            const { access } = collection(slug);
            expect(allowed(access?.update, user("edit"))).toBe(false);
            expect(allowed(access?.update, user("manage"))).toBe(true);
            expect(allowed(access?.read, null)).toBe(true);
            expect(allowed(access?.delete, user("manage"))).toBe(false);
        }
    );

    it("lets managers make a resort's settings only when it has none", async () => {
        const { access } = collection("site-settings");
        const create = (who: ReturnType<typeof user>, docs: unknown[]) =>
            access!.create!({
                req: {
                    user: who,
                    payload: { config, find: async () => ({ docs }) },
                    context: {},
                },
            } as never);
        expect(await create(user("manage"), [])).toBe(true);
        expect(await create(user("manage"), [{ id: 1 }])).toBe(false);
        expect(await create(user("edit"), [])).toBe(false);
    });

    it("lets managers change any account, and everyone else their own", () => {
        const { access } = collection("users");
        expect(allowed(access?.create, user("edit"))).toBe(false);
        expect(allowed(access?.create, user("manage"))).toBe(true);
        expect(allowed(access?.delete, user("edit"))).toBe(false);
        expect(allowed(access?.update, user("manage"))).toBe(true);
        expect(allowed(access?.update, user("view", 7))).toEqual({
            id: { equals: 7 },
        });
    });

    it("lets only managers change an account's email", () => {
        const fields = collection("users").fields;
        expect(
            fields.filter((f) => "name" in f && f.name === "email")
        ).toMatchObject([{ access: emailField.access }]);
        expect(allowed(emailField.access?.update, user("edit"))).toBe(false);
        expect(allowed(emailField.access?.update, null)).toBe(false);
        expect(allowed(emailField.access?.update, user("manage"))).toBe(true);
    });

    it("keeps a site's own email field", () => {
        const own: Field = { name: "email", type: "email" };
        const users = pluginConfig({ slug: "users", auth: true, fields: [own] })
            .collections[0]!;
        const emails = users.fields.filter(
            (f) => "name" in f && f.name === "email"
        );
        expect(emails).toHaveLength(1);
        expect(emails[0]).not.toHaveProperty("access");
    });

    it("lets only managers give a role", () => {
        expect(allowed(roleField.access?.update, user("edit"))).toBe(false);
        expect(allowed(roleField.access?.create, user("manage"))).toBe(true);
    });
});

describe("an account's title", () => {
    const field = usersCollection.fields.find(
        (f) => "name" in f && f.name === usersCollection.admin?.useAsTitle
    ) as TextField;
    const title = (siblingData: Record<string, unknown>) =>
        field.hooks!.afterRead![0]!({ siblingData } as never);

    it("is the name, or the email without one", () => {
        expect(title({ name: "Sam", email: "sam@example.com" })).toBe("Sam");
        expect(title({ name: "", email: "sam@example.com" })).toBe(
            "sam@example.com"
        );
        expect(title({ email: "sam@example.com" })).toBe("sam@example.com");
    });

    it("is never stored", () => {
        expect(field).toMatchObject({ virtual: true, admin: { hidden: true } });
    });

    it("leaves the list searching real columns", () => {
        expect(usersCollection.admin?.listSearchableFields).toEqual([
            "name",
            "email",
        ]);
    });
});

describe("the role field", () => {
    const roleOf = (fields: Field[]) =>
        fields.filter((f) => "name" in f && f.name === "role");

    it("is added to the admin's users, whoever made the collection", () => {
        const own = pluginConfig({
            slug: "users",
            auth: true,
            fields: [{ name: "name", type: "text" }],
        });
        expect(roleOf(own.collections[0]!.fields)).toMatchObject([
            { type: "select", defaultValue: "edit" },
        ]);
        expect(own.collections[0]!.hooks?.beforeDelete?.length).toBe(1);
    });

    it("isn't added to other collections, or twice", () => {
        expect(roleOf(collection("pages").fields)).toEqual([]);
        const own: Field = {
            name: "role",
            type: "select",
            options: ["view", "edit", "manage"],
        };
        const withOwn = pluginConfig({
            slug: "users",
            auth: true,
            fields: [own],
        });
        expect(roleOf(withOwn.collections[0]!.fields)).toMatchObject([
            { options: ["view", "edit", "manage"] },
        ]);
        expect(withOwn.collections[0]!.hooks?.beforeDelete).toBeUndefined();
    });
});

describe("keeping a manager", () => {
    const hook = roleField.hooks!.beforeChange![0]! as FieldHook;

    /** A request whose users collection has `users` and `managers` in it. */
    function request(users: number, managers: number) {
        const count = vi.fn(async ({ where }: { where?: unknown }) => ({
            totalDocs: where ? managers : users,
        }));
        return {
            payload: {
                count,
                config: {
                    custom: { mtncms: resolveOptions({ resort: "demo" }) },
                },
            },
            i18n: { language: "en" },
            context: {},
        } as unknown as PayloadRequest;
    }

    const run = (
        args: { value: string; operation: "create" | "update" },
        req: PayloadRequest,
        originalDoc?: { role: string }
    ) =>
        hook({
            ...args,
            originalDoc,
            collection: { slug: "users" },
            req,
        } as never);

    it("makes the first user a manager", async () => {
        expect(
            await run({ value: "edit", operation: "create" }, request(0, 0))
        ).toBe("manage");
        expect(
            await run({ value: "edit", operation: "create" }, request(3, 1))
        ).toBe("edit");
    });

    it("won't take the role from the last manager", async () => {
        await expect(
            run({ value: "edit", operation: "update" }, request(3, 1), {
                role: "manage",
            })
        ).rejects.toThrow();
        expect(
            await run({ value: "edit", operation: "update" }, request(3, 2), {
                role: "manage",
            })
        ).toBe("edit");
    });

    it("won't delete the last manager", async () => {
        const users = pluginConfig({
            slug: "users",
            auth: true,
            fields: [],
        }).collections[0]!;
        const beforeDelete = users.hooks!.beforeDelete![0]!;
        const req = (managers: number) => {
            const r = request(3, managers) as unknown as Record<
                string,
                Record<string, unknown>
            >;
            r.payload!.findByID = async () => ({ role: "manage" });
            return r as unknown as PayloadRequest;
        };
        const remove = (managers: number) =>
            beforeDelete({
                collection: { slug: "users" },
                id: 1,
                req: req(managers),
            } as never);

        await expect(remove(1)).rejects.toThrow(/Manage role/);
        await expect(remove(2)).resolves.toBeUndefined();

        // The sign-in provider deleted them: its say, as on roles.
        const deleted = req(1);
        deleted.context = { [SIGN_IN_CONTEXT]: true };
        await expect(
            beforeDelete({
                collection: { slug: "users" },
                id: 1,
                req: deleted,
            } as never)
        ).resolves.toBeUndefined();
    });
});

describe("the admin's endpoints", () => {
    const call = (
        endpoint: typeof syncAmenitiesEndpoint,
        who: ReturnType<typeof user> | null
    ) =>
        endpoint.handler({
            user: who,
            json: async () => ({}),
        } as unknown as PayloadRequest) as Promise<Response>;

    it("sync amenities for editors, not viewers", async () => {
        expect((await call(syncAmenitiesEndpoint, null)).status).toBe(401);
        expect((await call(syncAmenitiesEndpoint, user("view"))).status).toBe(
            403
        );
    });
});

describe("password reset", () => {
    const [hook] = withPasswordReset(usersCollection).hooks!.beforeOperation!;
    const forgot = (adapter: string, args: Record<string, unknown> = {}) =>
        hook!({
            args: { data: { email: "pat@example.com" }, ...args },
            operation: "forgotPassword",
            req: {
                payload: { email: { name: adapter } },
                i18n: { language: "en" },
            },
        } as never);

    it("says so when the site can't send the email", () => {
        expect(() => forgot("console")).toThrow("can't send email");
    });

    it("goes ahead with an email adapter, or for code asking for the token", () => {
        expect(forgot("nodemailer")).toMatchObject({ data: {} });
        expect(forgot("console", { disableEmail: true })).toMatchObject({
            disableEmail: true,
        });
    });

    it("hides the login form's link only without an adapter", () => {
        const hidden = (config: Partial<Config>) =>
            (
                (
                    mtnCMS({ resort: "demo" })({
                        collections: [usersCollection],
                        ...config,
                    } as Config) as Config
                ).admin!.components!.afterLogin as {
                    path: string;
                    clientProps: { hidden: boolean };
                }[]
            ).find((c) => c.path.endsWith("#HideForgotPassword"))!.clientProps
                .hidden;
        expect(hidden({})).toBe(true);
        expect(hidden({ email: (() => ({})) as never })).toBe(false);
    });
});
