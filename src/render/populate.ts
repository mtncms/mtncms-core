import type { CollectionSlug, Where } from "payload";

import { asLocale } from "../localization.ts";
import type { RenderContext } from "./context.ts";

/**
 * What a query loads of the pages its links point at (Payload's `populate`),
 * rather than every block of each: a page's blocks are a table each, so a
 * whole page is one of the slowest reads a render makes.
 */

/** For links: a page's address is all they need of it. */
export const PAGE_LINKS = { pages: { slug: true } };

/**
 * For content that can show a card for a page (rich text's,
 * `RelationshipCard()`) as well as link to it: its title, sharing
 * description and image, and the photo in its header or hero.
 */
export const PAGE_CARDS = {
    pages: {
        slug: true,
        title: true,
        meta: true,
        layout: { pageHeader: { image: true }, hero: { image: true } },
    },
};

/**
 * Only published documents: queries run without a user, under access rules.
 * At most `limit`, and not counted: without pagination, a find with no
 * limit returns every document.
 */
export async function findPublished<T>(
    context: RenderContext,
    collection: string,
    options: {
        where?: Where;
        sort?: string;
        limit: number;
        select?: Record<string, true>;
    }
): Promise<T[]> {
    const { docs } = await context.payload.find({
        collection: collection as CollectionSlug,
        overrideAccess: false,
        ...context.query,
        depth: 1,
        populate: PAGE_CARDS as never,
        locale: asLocale(context.language),
        pagination: false,
        ...options,
    });
    return docs as T[];
}
