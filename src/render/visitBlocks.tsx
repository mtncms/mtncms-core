import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { Where } from "payload";

import { EMPLOYMENT_TYPES } from "../collections/jobs.ts";
import { PROGRAM_AUDIENCES } from "../collections/programs.ts";
import { cardToneOf } from "../fields/tone.ts";
import type { ParkingLot } from "../data/types.ts";
import { contentPath } from "../revalidate.ts";
import { Heading } from "./contentBlocks.tsx";
import { findPublished } from "./populate.ts";
import { mediaDoc, type MediaDoc, type SiteSettings } from "./context.ts";
import type { MessageKey, Translator } from "../i18n/translator.ts";
import { formatAges } from "./format.ts";
import { Icon, type IconName } from "./icons.tsx";
import {
    addressLines,
    directionsUrl,
    formatLevels,
    formatSports,
    groupJobsByDepartment,
    isJobOpen,
    mapEmbedUrl,
    priceRows,
    startingPrice,
    type JobDoc,
    type Priced,
} from "./lists.ts";
import { linkHref, linkLanguage, type LabeledLink } from "./links.ts";
import { mapsPlace } from "./maps.ts";
import { MediaImage } from "./MediaImage.tsx";
import { Prose } from "./Prose.tsx";
import { Section, type BlockProps } from "./section.tsx";
import { CardLink, SiteLink } from "./SiteLink.tsx";

type ButtonLink = LabeledLink | null;

export interface ProductDoc extends Priced {
    id: string | number;
    title: string;
    category: string;
    badge?: string | null;
    summary?: string | null;
    priceNote?: string | null;
    features?: { text: string }[] | null;
    image?: MediaDoc | string | number | null;
    link?: ButtonLink;
}

export interface ProgramDoc extends Priced {
    id: string | number;
    title: string;
    slug: string;
    category: string;
    ageMin?: number | null;
    ageMax?: number | null;
    levels?: string[] | null;
    sports?: string[] | null;
    season?: string | null;
    duration?: string | null;
    schedule?: string | null;
    location?: string | null;
    summary?: string | null;
    priceNote?: string | null;
    image?: MediaDoc | string | number | null;
    amenity?: { title: string; slug: string } | string | number | null;
    bookLink?: ButtonLink;
}

/**
 * The facts shown above a program's name in lists: ages, levels, sports and
 * duration. Its schedule is on its own line, as it can be long.
 */
export function programFacts(program: ProgramDoc, t: Translator): string[] {
    return [
        formatAges(program.ageMin, program.ageMax, t),
        formatLevels(program.levels, t),
        formatSports(program.sports, t),
        program.duration,
    ].filter((fact): fact is string => Boolean(fact));
}

export function PriceList({
    item,
    settings,
    t,
}: {
    item: Priced & { priceNote?: string | null };
    settings: SiteSettings;
    t: Translator;
}) {
    const rows = priceRows(item, settings.currency, t);
    if (!rows.length && !item.priceNote) return null;
    return (
        <div className="mtn-prices">
            {rows.length === 1 && !rows[0].label ? (
                <p className="mtn-price">{rows[0].price}</p>
            ) : rows.length ? (
                <dl>
                    {rows.map((row, index) => (
                        <div key={index}>
                            <dt>{row.label}</dt>
                            <dd>{row.price}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {item.priceNote ? (
                <p className="mtn-card__meta">{item.priceNote}</p>
            ) : null}
        </div>
    );
}

async function pricingTableProducts({
    block,
    context,
}: BlockProps): Promise<ProductDoc[]> {
    const picked = ((block.products as unknown[] | undefined) ?? []).map(
        (product) =>
            product && typeof product === "object" && "id" in product
                ? (product as { id: string | number }).id
                : (product as string | number)
    );
    if (picked.length) {
        // Looked up again so unpublished products stay hidden, then shown in
        // the editor's order.
        const products = await findPublished<ProductDoc>(context, "products", {
            where: { id: { in: picked } },
            limit: picked.length,
        });
        return picked.flatMap((id) => {
            const product = products.find((p) => String(p.id) === String(id));
            return product ? [product] : [];
        });
    }
    return findPublished<ProductDoc>(context, "products", {
        where: block.category
            ? { category: { equals: block.category } }
            : undefined,
        sort: "_order",
        limit: 100,
    });
}

/**
 * The product's link, which the whole card goes to, or nothing when it has
 * no link text or nowhere to go (e.g. an unpublished page).
 */
function ProductLink({
    product,
    context,
}: {
    product: ProductDoc;
    context: BlockProps["context"];
}) {
    const label = product.link?.label;
    const href = linkHref(product.link, context);
    if (!label || !href) return null;
    return (
        <div className="mtn-card-links">
            <CardLink href={href} hrefLang={linkLanguage(product.link)}>
                {label}
            </CardLink>
        </div>
    );
}

export async function PricingTable(props: BlockProps) {
    const { block, context } = props;
    const products = await pricingTableProducts(props);
    if (!products.length) return null;
    const tone = cardToneOf(block);

    return (
        <Section name="pricing-table">
            <Heading text={block.heading} />
            <div className="mtn-cards">
                {products.map((product) => {
                    const image = mediaDoc(product.image);
                    return (
                        <article
                            key={product.id}
                            className="mtn-card mtn-product"
                            data-category={product.category}
                            data-tone={tone}
                        >
                            {image ? (
                                <MediaImage media={image} layout="card" />
                            ) : null}
                            <div className="mtn-card__body">
                                {product.badge ? (
                                    <p className="mtn-badge">{product.badge}</p>
                                ) : null}
                                <h3>{product.title}</h3>
                                {product.summary ? (
                                    <p>{product.summary}</p>
                                ) : null}
                                <PriceList
                                    item={product}
                                    settings={context.settings}
                                    t={context.t}
                                />
                                {product.features?.length ? (
                                    <ul className="mtn-features">
                                        {product.features.map(
                                            (feature, index) => (
                                                <li key={index}>
                                                    {feature.text}
                                                </li>
                                            )
                                        )}
                                    </ul>
                                ) : null}
                                <ProductLink
                                    product={product}
                                    context={context}
                                />
                            </div>
                        </article>
                    );
                })}
            </div>
        </Section>
    );
}

/**
 * The block's filters. A program with no season runs all year, so it's in
 * either season's list.
 */
export function programsWhere(block: {
    category?: unknown;
    audience?: unknown;
    sport?: unknown;
    season?: unknown;
}): Where | undefined {
    const and: Where[] = [];
    if (block.category) and.push({ category: { equals: block.category } });
    const audience = PROGRAM_AUDIENCES.find(
        (audience) => audience.value === block.audience
    );
    if (audience) {
        // Its ages overlap the audience's; a missing age is open-ended.
        const [youngest, oldest] = audience.ages;
        if (oldest != null) {
            and.push({
                or: [
                    { ageMin: { exists: false } },
                    { ageMin: { less_than_equal: oldest } },
                ],
            });
        }
        and.push({
            or: [
                { ageMax: { exists: false } },
                { ageMax: { greater_than_equal: youngest } },
            ],
        });
    }
    if (block.sport) and.push({ sports: { in: [block.sport] } });
    if (block.season) {
        and.push({
            or: [
                { season: { equals: block.season } },
                { season: { exists: false } },
            ],
        });
    }
    return and.length ? { and } : undefined;
}

export async function ProgramsList({ block, context }: BlockProps) {
    const programs = await findPublished<ProgramDoc>(context, "programs", {
        where: programsWhere(block),
        sort: "_order",
        limit: 200,
    });
    if (!programs.length) return null;
    const tone = cardToneOf(block);

    return (
        <Section name="programs-list">
            <Heading text={block.heading} />
            <div className="mtn-cards">
                {programs.map((program) => {
                    const image = mediaDoc(program.image);
                    const price = startingPrice(
                        program,
                        context.settings.currency,
                        context.t
                    );
                    return (
                        <article
                            key={program.id}
                            className="mtn-card"
                            data-category={program.category}
                            data-tone={tone}
                        >
                            {image ? (
                                <MediaImage media={image} layout="card" />
                            ) : null}
                            <div className="mtn-card__body">
                                <p className="mtn-card__meta">
                                    {programFacts(program, context.t).join(
                                        " · "
                                    )}
                                </p>
                                <h3>{program.title}</h3>
                                {program.schedule ? (
                                    <p className="mtn-card__meta">
                                        {program.schedule}
                                    </p>
                                ) : null}
                                {program.summary ? (
                                    <p>{program.summary}</p>
                                ) : null}
                                {price ? (
                                    <p className="mtn-price">{price}</p>
                                ) : null}
                                <div className="mtn-card-links">
                                    <CardLink
                                        href={context.href(
                                            contentPath(
                                                "programs",
                                                program.slug
                                            )
                                        )}
                                    >
                                        {context.t("programs.details")}
                                    </CardLink>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>
        </Section>
    );
}

/** "Seasonal · Base area · $18–$22 per hour" */
export function jobFacts(job: JobDoc, t: Translator): string[] {
    const type = EMPLOYMENT_TYPES.find(
        (type) => type.value === job.employmentType
    );
    return [
        type ? t(`employment.${type.value}` as MessageKey) : undefined,
        job.location,
        job.pay,
    ].filter((fact): fact is string => Boolean(fact));
}

export async function JobsList({ block, context }: BlockProps) {
    const now = new Date();
    // Narrowed by date in the query, then to the resort's calendar day.
    const dayAgo = new Date(now.getTime() - 36 * 60 * 60 * 1000);
    const notClosed: Where = {
        or: [
            { closesAt: { exists: false } },
            { closesAt: { greater_than_equal: dayAgo.toISOString() } },
        ],
    };
    const jobs = (
        await findPublished<JobDoc>(context, "jobs", {
            where: notClosed,
            sort: "title",
            limit: 500,
        })
    ).filter((job) => isJobOpen(job, now, context.settings.timezone));

    return (
        <Section name="jobs-list">
            <Heading text={block.heading} />
            {jobs.length ? (
                groupJobsByDepartment(jobs, context.t).map((group) => (
                    <div key={group.department} className="mtn-jobs__group">
                        <h3>{group.department}</h3>
                        <ul className="mtn-events">
                            {group.jobs.map((job) => (
                                <li key={job.id} className="mtn-events__item">
                                    <h4>
                                        <a
                                            href={context.href(
                                                contentPath("jobs", job.slug)
                                            )}
                                        >
                                            {job.title}
                                        </a>
                                    </h4>
                                    {jobFacts(job, context.t).length ? (
                                        <p className="mtn-card__meta">
                                            {jobFacts(job, context.t).join(
                                                " · "
                                            )}
                                        </p>
                                    ) : null}
                                    {job.summary ? <p>{job.summary}</p> : null}
                                </li>
                            ))}
                        </ul>
                    </div>
                ))
            ) : (
                <p className="mtn-muted">{context.t("jobs.none")}</p>
            )}
        </Section>
    );
}

const PARKING_STATUS: Record<string, MessageKey> = {
    open: "parking.status.open",
    full: "parking.status.full",
    closed: "parking.status.closed",
};

/** A lot's spaces, price, reservations and shuttle, each with an icon. */
export function parkingFacts(
    lot: ParkingLot,
    t: Translator
): { icon: IconName; label: string }[] {
    return [
        lot.capacity
            ? {
                  icon: "car" as const,
                  label: t.count("parking.spaces", lot.capacity),
              }
            : undefined,
        lot.paid
            ? { icon: "dollarSign" as const, label: t("parking.paid") }
            : undefined,
        lot.reservationRequired
            ? {
                  icon: "calendarCheck" as const,
                  label: t("parking.reservationRequired"),
              }
            : undefined,
        lot.shuttle
            ? { icon: "bus" as const, label: t("parking.shuttle") }
            : undefined,
    ].filter((fact) => fact !== undefined);
}

export async function ParkingStatus({ block, context }: BlockProps) {
    let lots: ParkingLot[];
    try {
        lots = await context.data.getParkingLots();
    } catch {
        return (
            <Section name="parking-status">
                <Heading text={block.heading} />
                <p className="mtn-muted">{context.t("unavailable.parking")}</p>
            </Section>
        );
    }
    if (!lots.length) return null;

    return (
        <Section name="parking-status">
            <Heading text={block.heading} />
            {/* Styled like the conditions page's lift and run lists */}
            <ul className="mtn-report__list">
                {lots.map((lot) => {
                    const facts = parkingFacts(lot, context.t);
                    return (
                        <li key={lot.id} data-status={lot.status}>
                            <div className="mtn-report__text">
                                <span className="mtn-report__name">
                                    {lot.name}
                                </span>
                                {facts.length ? (
                                    <ul className="mtn-parking__facts">
                                        {facts.map((fact) => (
                                            <li key={fact.icon}>
                                                <Icon name={fact.icon} />
                                                {fact.label}
                                            </li>
                                        ))}
                                    </ul>
                                ) : null}
                            </div>
                            <span
                                className="mtn-status"
                                data-status={lot.status}
                            >
                                {PARKING_STATUS[lot.status]
                                    ? context.t(PARKING_STATUS[lot.status]!)
                                    : lot.status}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </Section>
    );
}

/**
 * Where the resort is: the address and a Get directions button on a
 * card, beside a Google map. Both go to the
 * resort's Google Maps listing when the editor links it, as an address
 * can land in the wrong place. Phone and email are
 * left to the footer.
 */
export function ContactDetails({ block, context }: BlockProps) {
    const contact = context.settings.contact ?? {};
    const address = addressLines(contact);
    const place = mapsPlace(block.mapLink as string | null);
    const map =
        block.showMap !== false
            ? mapEmbedUrl(contact, place, context.locale)
            : null;
    const button =
        (address.length > 0 || place !== null) &&
        block.showDirections !== false;
    // Without an address there's nothing to find; a map place still
    // offers directions.
    const card = address.length > 0 || button;
    if (!card && !map) return null;

    return (
        <section
            className="mtn-block mtn-location"
            data-block="contact-details"
            data-map={map ? "" : undefined}
        >
            {card ? (
                <div className="mtn-location__card">
                    <Heading text={block.heading} />
                    {address.length ? (
                        <address className="mtn-location__address">
                            <Icon name="pin" />
                            <span>{address.join("\n")}</span>
                        </address>
                    ) : null}
                    {button ? (
                        <div className="mtn-links">
                            <SiteLink
                                href={directionsUrl(contact, place)}
                                className="mtn-button"
                            >
                                {context.t("parking.directions")}
                            </SiteLink>
                        </div>
                    ) : null}
                </div>
            ) : null}
            {map ? (
                <div className="mtn-location__map">
                    <iframe
                        className="mtn-frame"
                        src={map}
                        title={context.t("location.map")}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        allowFullScreen
                    />
                </div>
            ) : null}
        </section>
    );
}

export function Faq({ block, context }: BlockProps) {
    const items =
        (block.items as
            | { question: string; answer?: SerializedEditorState | null }[]
            | undefined) ?? [];
    if (!items.length) return null;

    return (
        <Section name="faq">
            <Heading text={block.heading} />
            <div className="mtn-faq">
                {items.map((item, index) => (
                    <details key={index}>
                        <summary>{item.question}</summary>
                        {item.answer ? (
                            <Prose data={item.answer} context={context} />
                        ) : null}
                    </details>
                ))}
            </div>
        </Section>
    );
}
