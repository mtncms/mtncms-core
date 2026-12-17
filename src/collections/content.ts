import type {
    CollectionBeforeValidateHook,
    CollectionConfig,
    CollectionSlug,
    Field,
} from "payload";

import { ADMIN_GROUPS } from "../admin/groups.ts";
import { supportsAmenities } from "../data/entities.ts";
import { buttonLink, linkableCollections } from "../fields/links.ts";
import { resortEntity } from "../fields/resortEntity.ts";
import { slugField } from "../fields/slug.ts";
import { resolveResort, type ResolvedOptions } from "../options.ts";
import { formatClock } from "../render/format.ts";
import {
    CLOCK_TIMES,
    firstDate,
    repeats,
    type EventTimes,
} from "../render/recurrence.ts";
import { findSettings, SITE_SETTINGS } from "../settings.ts";
import { EVENT_CATEGORIES } from "./events.ts";
import { createJobs } from "./jobs.ts";
import { createPrograms } from "./programs.ts";
import { createProducts } from "./products.ts";
import { detailLayoutField } from "./pages.ts";
import { contentAccess, contentHooks } from "./shared.ts";
import { previewAdmin } from "../preview.ts";

export function createContentCollections(
    options: ResolvedOptions
): CollectionConfig[] {
    const media = options.imageCollection as CollectionSlug;
    // The Amenities collection wraps the data source's amenities. Without them the admin
    // doesn't show amenities, but every site has the collection, so its
    // database doesn't depend on the source.
    const amenities = supportsAmenities(options.dataSource);
    const linkTo = linkableCollections();

    const News: CollectionConfig = {
        slug: "news",
        labels: { singular: "News article", plural: "News" },
        admin: {
            group: ADMIN_GROUPS.content,
            useAsTitle: "title",
            defaultColumns: ["title", "publishedAt", "_status"],
            ...previewAdmin("news"),
        },
        defaultSort: "-publishedAt",
        access: contentAccess,
        versions: { drafts: true },
        hooks: contentHooks,
        fields: [
            { name: "title", type: "text", required: true, localized: true },
            slugField("The news article's address under /news."),
            {
                name: "publishedAt",
                type: "date",
                required: true,
                defaultValue: () => new Date().toISOString(),
                admin: {
                    position: "sidebar",
                    date: { pickerAppearance: "dayAndTime" },
                },
            },
            { name: "author", type: "text", admin: { position: "sidebar" } },
            {
                name: "excerpt",
                type: "textarea",
                localized: true,
            },
            { name: "image", type: "upload", relationTo: media },
            {
                name: "content",
                type: "richText",
                required: true,
                localized: true,
            },
        ],
    };

    const Events: CollectionConfig = {
        slug: "events",
        labels: { singular: "Event", plural: "Events" },
        admin: {
            group: ADMIN_GROUPS.content,
            useAsTitle: "title",
            defaultColumns: ["title", "startsAt", "category", "_status"],
            ...previewAdmin("events"),
        },
        defaultSort: "startsAt",
        access: contentAccess,
        versions: { drafts: true },
        hooks: { ...contentHooks, beforeValidate: [fillFirstDate] },
        fields: [
            { name: "title", type: "text", required: true, localized: true },
            slugField("The event's address under /events."),
            {
                type: "row",
                fields: [
                    { name: "allDay", type: "checkbox" },
                    { name: "repeats", type: "checkbox" },
                ],
            },
            {
                type: "row",
                admin: { condition: (data) => !data?.repeats },
                fields: [
                    {
                        name: "startsAt",
                        type: "date",
                        required: true,
                        index: true,
                        admin: {
                            date: { pickerAppearance: "dayAndTime" },
                            condition: (data) => !data?.repeats,
                        },
                    },
                    {
                        name: "endsAt",
                        type: "date",
                        admin: {
                            date: { pickerAppearance: "dayAndTime" },
                            condition: (data) => !data?.repeats,
                        },
                        validate: (
                            value: Date | string | null | undefined,
                            {
                                siblingData,
                            }: { siblingData: { startsAt?: string } }
                        ) =>
                            !value ||
                            !siblingData.startsAt ||
                            new Date(value) >= new Date(siblingData.startsAt) ||
                            "The end must be after the start.",
                    },
                ],
            },
            repeatField(),
            {
                name: "category",
                type: "select",
                options: EVENT_CATEGORIES,
                admin: { position: "sidebar" },
            },
            {
                name: "amenity",
                type: "relationship",
                relationTo: "amenities" as CollectionSlug,
                // Chosen in the Location field.
                admin: { hidden: true },
            },
            {
                name: "location",
                type: "text",
                localized: true,
                admin: {
                    ...(amenities && {
                        components: {
                            Field: {
                                path: "@mtncms/core/client#LocationField",
                                clientProps: { amenityField: "amenity" },
                            },
                        },
                    }),
                },
            },
            {
                name: "summary",
                type: "textarea",
                localized: true,
            },
            { name: "image", type: "upload", relationTo: media },
            { name: "content", type: "richText", localized: true },
            buttonLink(linkTo),
        ],
    };

    const Amenities: CollectionConfig = {
        slug: "amenities",
        labels: { singular: "Amenity", plural: "Amenities" },
        admin: {
            group: ADMIN_GROUPS.content,
            hidden: !amenities,
            useAsTitle: "title",
            defaultColumns: ["title", "slug", "_status"],
            ...previewAdmin("amenities"),
            components: {
                listMenuItems: [
                    {
                        path: "@mtncms/core/client#SyncAmenitiesMenuItem",
                        clientProps: { sourceName: options.dataSource.name },
                    },
                ],
            },
        },
        defaultSort: "title",
        access: contentAccess,
        versions: { drafts: true },
        hooks: contentHooks,
        fields: [
            {
                ...resortEntity({
                    name: "amenity",
                    entityType: "amenity",
                    required: true,
                }),
                unique: true,
            },
            { name: "title", type: "text", required: true, localized: true },
            slugField("The amenity's address under /amenities."),
            {
                name: "summary",
                type: "textarea",
                localized: true,
                admin: {
                    description: `Shown in directories. Leave empty to use the description from ${options.dataSource.name}.`,
                },
            },
            {
                name: "image",
                type: "upload",
                relationTo: media,
                admin: {
                    description: `Leave empty to use the photo from ${options.dataSource.name}.`,
                },
            },
            { name: "content", type: "richText", localized: true },
            buttonLink(linkTo, {
                label: "Button",
                description: `Leave the link empty to use the amenity's booking link from ${options.dataSource.name}, with this text in place of Book now.`,
            }),
            {
                name: "showHours",
                type: "checkbox",
                defaultValue: true,
                admin: {
                    position: "sidebar",
                },
            },
            detailLayoutField(options),
        ],
    };

    const Programs = createPrograms({
        imageCollection: options.imageCollection,
        amenities,
        linkTo,
        layout: detailLayoutField(options),
    });

    return [
        News,
        Events,
        Amenities,
        Programs,
        createProducts({
            imageCollection: options.imageCollection,
            linkTo,
        }),
        createJobs(),
    ];
}

const REPEAT_OPTIONS = {
    frequency: [
        { label: "Every week", value: "weekly" },
        { label: "Every month", value: "monthly" },
    ],
    weekdays: [
        { label: "Monday", value: "monday" },
        { label: "Tuesday", value: "tuesday" },
        { label: "Wednesday", value: "wednesday" },
        { label: "Thursday", value: "thursday" },
        { label: "Friday", value: "friday" },
        { label: "Saturday", value: "saturday" },
        { label: "Sunday", value: "sunday" },
    ],
    week: [
        { label: "First", value: "first" },
        { label: "Second", value: "second" },
        { label: "Third", value: "third" },
        { label: "Fourth", value: "fourth" },
        { label: "Last", value: "last" },
    ],
} satisfies Record<string, { label: string; value: string }[]>;

type EventData = {
    repeats?: boolean | null;
    allDay?: boolean | null;
    repeat?: { frequency?: string | null } | null;
};

/** Whether the event being edited repeats. */
const whenRepeating = (data: EventData | undefined) => Boolean(data?.repeats);

/** A rule field's check: only while the event repeats. */
function requiredToRepeat(
    message: string,
    applies: (data: EventData) => boolean = () => true
) {
    return (value: unknown, { data }: { data: EventData }) =>
        !data.repeats ||
        !applies(data) ||
        (Array.isArray(value) ? value.length > 0 : Boolean(value)) ||
        message;
}

/** The locale each admin language writes times in. */
const ADMIN_LOCALES: Record<string, string> = {
    en: "en-US",
    fr: "fr",
    de: "de",
    it: "it",
    es: "es",
};

/** Quarter hours, as each admin language writes them: "7:30 PM", "19:30". */
const TIME_OPTIONS = CLOCK_TIMES.map((value) => ({
    value,
    label: Object.fromEntries(
        Object.entries(ADMIN_LOCALES).map(([language, locale]) => [
            language,
            formatClock(value, locale),
        ])
    ),
}));

/**
 * An event's repeat rule, in place of its start and end once its Repeats
 * box is ticked: how often, at what times, from and until when. Its dates
 * are worked out when the site shows them (`render/recurrence.ts`), not
 * stored; `startsAt` and `endsAt` keep the first (`fillFirstDate`).
 *
 * In a row, with no label, so Payload draws it as part of the dates rather
 * than as a section of its own.
 */
function repeatField(): Field {
    const monthly = (data: EventData) => data.repeat?.frequency === "monthly";
    const timed = (data: EventData) => !data.allDay;
    return {
        type: "row",
        admin: { condition: whenRepeating },
        fields: [
            {
                name: "repeat",
                type: "group",
                label: false,
                admin: { width: "100%", condition: whenRepeating },
                fields: [
                    {
                        type: "row",
                        fields: [
                            {
                                name: "frequency",
                                type: "select",
                                label: "Frequency",
                                defaultValue: "weekly",
                                options: REPEAT_OPTIONS.frequency,
                                validate: requiredToRepeat(
                                    "Choose how often it repeats."
                                ),
                            },
                            {
                                name: "week",
                                type: "select",
                                label: "Week of the month",
                                options: REPEAT_OPTIONS.week,
                                admin: {
                                    condition: (data) => monthly(data),
                                },
                                validate: requiredToRepeat(
                                    "Choose which week of the month.",
                                    monthly
                                ),
                            },
                            {
                                name: "weekdays",
                                type: "select",
                                label: "Days",
                                hasMany: true,
                                options: REPEAT_OPTIONS.weekdays,
                                validate: requiredToRepeat(
                                    "Choose at least one day."
                                ),
                            },
                        ],
                    },
                    {
                        type: "row",
                        admin: { condition: (data) => timed(data) },
                        fields: [
                            {
                                name: "startTime",
                                type: "select",
                                label: "Starts",
                                options: TIME_OPTIONS,
                                admin: {
                                    condition: (data) => timed(data),
                                },
                                validate: requiredToRepeat(
                                    "Choose when it starts.",
                                    timed
                                ),
                            },
                            {
                                name: "endTime",
                                type: "select",
                                label: "Ends",
                                options: TIME_OPTIONS,
                                admin: {
                                    condition: (data) => timed(data),
                                    description:
                                        "Before the start for one that ends the next day.",
                                },
                            },
                        ],
                    },
                    {
                        type: "row",
                        fields: [
                            {
                                name: "from",
                                type: "date",
                                label: "From",
                                admin: {
                                    date: { pickerAppearance: "dayOnly" },
                                },
                                validate: requiredToRepeat(
                                    "Choose the first day."
                                ),
                            },
                            {
                                name: "until",
                                type: "date",
                                label: "Until",
                                admin: {
                                    date: { pickerAppearance: "dayOnly" },
                                    description:
                                        "Leave empty to keep repeating.",
                                },
                                validate: (
                                    value: Date | string | null | undefined,
                                    {
                                        siblingData,
                                    }: { siblingData: { from?: string | null } }
                                ) =>
                                    !value ||
                                    !siblingData.from ||
                                    new Date(value) >=
                                        new Date(siblingData.from) ||
                                    "The last day must be after the first.",
                            },
                        ],
                    },
                    {
                        name: "skip",
                        type: "array",
                        label: "Skipped dates",
                        labels: {
                            singular: "Skipped date",
                            plural: "Skipped dates",
                        },
                        admin: {
                            description:
                                "Days it doesn't happen, e.g. a holiday.",
                            initCollapsed: true,
                        },
                        fields: [
                            {
                                name: "date",
                                type: "date",
                                required: true,
                                admin: {
                                    date: { pickerAppearance: "dayOnly" },
                                },
                            },
                        ],
                    },
                ],
            },
        ],
    };
}

/**
 * A repeating event keeps its first date in `startsAt` and `endsAt`, which
 * it hides: the admin's list and sorting, and the queries for upcoming
 * events, read them. Before validation, as `startsAt` is required.
 */
const fillFirstDate: CollectionBeforeValidateHook = async ({
    data,
    originalDoc,
    req,
}) => {
    if (!data) return data;
    const event = {
        ...originalDoc,
        ...data,
        repeat: { ...originalDoc?.repeat, ...data.repeat },
    } as EventTimes;
    if (!repeats(event)) return data;
    const resort = await resolveResort(req);
    const settings = await findSettings<{ timezone?: string | null }>(
        req,
        SITE_SETTINGS,
        { depth: 0, req, select: { timezone: true } }
    );
    return {
        ...data,
        ...firstDate(event, resort.timezone ?? settings.timezone),
    };
};
