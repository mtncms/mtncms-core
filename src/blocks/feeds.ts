import type { Block, CollectionSlug } from "payload";
import {
    BriefcaseBusiness,
    Calendar,
    GraduationCap,
    MapPin,
    Newspaper,
    Ticket,
} from "lucide";

import { BLOCK_GROUPS, blockAdmin } from "../admin/groups.ts";
import { EVENT_CATEGORIES } from "../collections/events.ts";
import {
    PROGRAM_AUDIENCES,
    PROGRAM_CATEGORIES,
    PROGRAM_SPORTS,
} from "../collections/programs.ts";
import { PRODUCT_CATEGORIES } from "../collections/products.ts";
import { AMENITY_CATEGORIES } from "../data/entities.ts";
import { cardColorField } from "../fields/tone.ts";
import { SEASON_OPTIONS } from "../seasons.ts";

/** Blocks that list the site's own content. */
export const NewsFeedBlock: Block = {
    slug: "newsFeed",
    interfaceName: "NewsFeedBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, Newspaper),
    labels: { singular: "News feed", plural: "News feeds" },
    fields: [
        {
            name: "heading",
            type: "text",
            defaultValue: "Latest Stories",
            localized: true,
        },
        {
            name: "limit",
            type: "number",
            defaultValue: 3,
            min: 1,
            max: 50,
            required: true,
        },
    ],
};

export const EventsListBlock: Block = {
    slug: "eventsList",
    interfaceName: "EventsListBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, Calendar),
    labels: { singular: "Events list", plural: "Events lists" },
    fields: [
        {
            name: "heading",
            type: "text",
            defaultValue: "Upcoming Events",
            localized: true,
        },
        {
            name: "categories",
            type: "select",
            label: "Event types",
            hasMany: true,
            options: EVENT_CATEGORIES,
            admin: { description: "Leave empty to show every type." },
        },
        {
            name: "limit",
            type: "number",
            defaultValue: 5,
            min: 1,
            max: 50,
            required: true,
        },
    ],
};

export const AmenitiesDirectoryBlock: Block = {
    slug: "amenitiesDirectory",
    interfaceName: "AmenitiesDirectoryBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, MapPin),
    labels: {
        singular: "Amenities directory",
        plural: "Amenities directories",
    },
    fields: [
        { name: "heading", type: "text", localized: true },
        {
            name: "categories",
            type: "select",
            hasMany: true,
            options: AMENITY_CATEGORIES.map((category) => ({ ...category })),
            admin: {
                description: "Leave empty to show every amenity.",
            },
        },
    ],
};

export const PricingTableBlock: Block = {
    slug: "pricingTable",
    interfaceName: "PricingTableBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, Ticket),
    labels: { singular: "Pricing table", plural: "Pricing tables" },
    fields: [
        { name: "heading", type: "text", localized: true },
        {
            name: "category",
            type: "select",
            options: PRODUCT_CATEGORIES,
            admin: {
                description: "Leave empty to show every product.",
                condition: (_, siblingData) => !siblingData?.products?.length,
            },
        },
        {
            name: "products",
            type: "relationship",
            relationTo: "products" as CollectionSlug,
            hasMany: true,
            admin: {
                description:
                    "Or pick products to show, in this order, e.g. to compare passes.",
            },
        },
        cardColorField,
    ],
};

export const ProgramsListBlock: Block = {
    slug: "programsList",
    interfaceName: "ProgramsListBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, GraduationCap),
    labels: { singular: "Programs list", plural: "Programs lists" },
    fields: [
        { name: "heading", type: "text", localized: true },
        {
            name: "category",
            type: "select",
            options: PROGRAM_CATEGORIES,
            admin: { description: "Leave empty to show every program." },
        },
        {
            name: "audience",
            type: "select",
            options: PROGRAM_AUDIENCES.map(({ label, value }) => ({
                label,
                value,
            })),
            admin: {
                description:
                    "By the program's ages: kids up to 12, teens 13–17, adults 18 and up. Programs without ages show for everyone. Leave empty for every age.",
            },
        },
        {
            type: "row",
            fields: [
                {
                    name: "sport",
                    type: "select",
                    options: PROGRAM_SPORTS,
                    admin: { description: "Leave empty for every sport." },
                },
                {
                    name: "season",
                    type: "select",
                    options: SEASON_OPTIONS.map((season) => ({ ...season })),
                    admin: {
                        description:
                            "Leave empty for every season. Programs that run all year show in both.",
                    },
                },
            ],
        },
        cardColorField,
    ],
};

export const JobsListBlock: Block = {
    slug: "jobsList",
    interfaceName: "JobsListBlock",
    admin: blockAdmin(BLOCK_GROUPS.lists, BriefcaseBusiness),
    labels: { singular: "Jobs list", plural: "Jobs lists" },
    fields: [
        {
            name: "heading",
            type: "text",
            defaultValue: "Open Positions",
            localized: true,
        },
    ],
};

/**
 * The Amenities collection wraps the data source's amenities, so a layout only offers their
 * directory with them (see `unavailableBlocks()`).
 */
export function createFeedBlocks(): Block[] {
    return [
        NewsFeedBlock,
        EventsListBlock,
        AmenitiesDirectoryBlock,
        PricingTableBlock,
        ProgramsListBlock,
        JobsListBlock,
    ];
}
