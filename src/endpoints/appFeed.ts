import type { Endpoint } from "payload";

import { APP_FEED_PATH, appFeed, pickLanguage } from "../appFeed.ts";
import { resolveResort } from "../options.ts";
import { getRenderContext } from "../render/context.ts";

/**
 * How long the feed may be kept, by MtnManager or a CDN in front of the
 * site. A minute: publishing shows in the app soon after, and a reader
 * that keeps it longer (MtnManager does) says so itself.
 */
export const APP_FEED_CACHE_CONTROL = "public, max-age=60";

/**
 * The resort's news and events for its mobile app (`appFeed()`), at
 * `/api/mtncms/app/v1/content`, for the site the request was sent to. In
 * the language `?lang=` names, else the best `Accept-Language` allows, of
 * those the site publishes in. Only what's published: it reads as a
 * visitor does, whoever asks.
 */
export const appFeedEndpoint: Endpoint = {
    path: APP_FEED_PATH,
    method: "get",
    handler: async (req) => {
        const resort = await resolveResort(req);
        // The site's own language first, for the list it publishes in.
        const own = await getRenderContext(req.payload, {
            resort,
            replica: true,
        });
        if (!own) {
            return Response.json({ error: "Not found" }, { status: 404 });
        }
        const language = pickLanguage(
            own.languages,
            req.searchParams?.get("lang"),
            req.headers.get("accept-language")
        );
        const context =
            language === own.language
                ? own
                : await getRenderContext(req.payload, {
                      resort,
                      language,
                      replica: true,
                  });
        if (!context) {
            return Response.json({ error: "Not found" }, { status: 404 });
        }
        return Response.json(await appFeed(context), {
            headers: {
                "Cache-Control": APP_FEED_CACHE_CONTROL,
                "Content-Language": context.language,
                Vary: "Accept-Language",
            },
        });
    },
};
