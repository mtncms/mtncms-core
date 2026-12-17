import type { Endpoint } from "payload";

import { removeSignInUsers } from "../auth/signIn.ts";
import type { ChangeReceiver } from "../data/types.ts";
import { changedTags, facetTag, resortTag } from "../liveCache.ts";
import { changeLiveVersion } from "../liveVersion.ts";
import { getOptions, resolveResort } from "../options.ts";
import { expireTags } from "../revalidate.ts";

/**
 * Where the data source tells the site its resort's data changed
 * (`DataSource.changes`), e.g. MtnManager's webhooks at
 * `/api/mtnmanager/webhook`. The pages that show what changed are expired
 * at once, on this server and (through `onRevalidate`) the deployment's
 * others, so the next visitor sees it. When `onRevalidate` fails, or the
 * change's version (`changeLiveVersion()`) can't be recorded, the answer is
 * a 503, so the source sends it again: the deployment's other servers, or
 * its CDN, may still have the old data, or a page this server renders may
 * read a response kept from before the change. Each time it's acted on in
 * full: doing so twice only clears the cache once more.
 *
 * Users the source says it deleted are deleted here, when the site signs in
 * with the source's provider (`removeSignInUsers()`); one already gone is no
 * error, so a repeat changes nothing.
 */
export function changesEndpoint(receiver: ChangeReceiver): Endpoint {
    return {
        path: receiver.path,
        method: "post",
        handler: async (req) => {
            // The site the request was sent to: a resort's can't clear
            // another's.
            const resort = await resolveResort(req);
            const result = await receiver.receive(
                {
                    headers: req.headers,
                    text: async () => (await req.text?.()) ?? "",
                },
                resort
            );
            if (!result.ok) {
                return Response.json(
                    { error: result.error },
                    { status: result.status }
                );
            }
            if (result.removedUsers) {
                const removed = await removeSignInUsers(
                    req,
                    resort,
                    result.removedUsers
                ).catch((error: unknown) => {
                    req.payload.logger.error(
                        { err: error },
                        "Deleting the users the data source deleted failed"
                    );
                    return undefined;
                });
                // Sent again: until then, the user is signed out when the
                // provider is next asked about them.
                if (removed === undefined) {
                    return Response.json(
                        {
                            error: "The users couldn't be deleted. Send it again.",
                        },
                        { status: 503 }
                    );
                }
            }
            const { kinds, facets = [], everything = false } = result;
            const tags = everything
                ? [resortTag(resort.slug)]
                : [
                      ...changedTags(resort.slug, kinds),
                      ...facets.map((facet) => facetTag(resort.slug, facet)),
                  ];
            if (!tags.length) return new Response(null, { status: 204 });
            // First, so a page that renders once its tags are expired reads
            // the change, not a response cached before it. A deployment
            // whose cache keeps no live data has no versions.
            const versioned =
                !getOptions(req.payload.config).cache.versions ||
                (await changeLiveVersion(req.payload, resort.slug)
                    .then(() => true)
                    .catch((error: unknown) => {
                        req.payload.logger.error(
                            { err: error },
                            "Recording the live data's version failed"
                        );
                        return false;
                    }));
            // Expired even when the version wasn't recorded: a page that
            // renders before the source sends it again may read a response
            // kept from before the change, but the rest show it at once.
            const passedOn = await expireTags(
                req,
                resort,
                tags,
                everything || !facets.length ? undefined : facets
            );
            if (!versioned || !passedOn) {
                return Response.json(
                    {
                        error: "The change couldn't be passed on. Send it again.",
                    },
                    { status: 503 }
                );
            }
            return new Response(null, { status: 204 });
        },
    };
}
