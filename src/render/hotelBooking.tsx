import type { Amenity } from "../data/types.ts";
import { cardToneOf } from "../fields/tone.ts";
import { BOOKING_MESSAGES, bookingLink, type BookingLink } from "./booking.ts";
import { BookingForm } from "./BookingForm.tsx";
import type { RenderContext } from "./context.ts";
import { zone } from "./format.ts";
import { ImageCard } from "./MediaImage.tsx";
import { Section } from "./section.tsx";
import { SiteLink } from "./SiteLink.tsx";

/**
 * Where to book: the booking form for a stay, or a button to the booking
 * page, with the page's language and the resort's day.
 */
export function Booking({
    link,
    label,
    context,
}: {
    link: BookingLink;
    /** The button's text, for a booking page; "Book now" without. */
    label?: string;
    context: RenderContext;
}) {
    if ("href" in link) {
        return (
            <SiteLink href={link.href} className="mtn-button">
                {label || context.t("booking.book")}
            </SiteLink>
        );
    }
    return (
        <BookingForm
            template={link.template}
            timeZone={zone(context.settings.timezone)}
            locale={context.locale}
            language={context.language}
            messages={context.t.pick(...BOOKING_MESSAGES)}
        />
    );
}

/**
 * The amenity a document wraps, from the data source, or undefined when it
 * isn't there (or the source didn't answer).
 */
export async function liveAmenity(
    id: string | null | undefined,
    context: Pick<RenderContext, "data">
): Promise<Amenity | undefined> {
    if (!id) return undefined;
    return context.data
        .getAmenities()
        .then((amenities) => amenities.find((amenity) => amenity.id === id))
        .catch(() => undefined);
}

/**
 * The hotel booking block: an amenity's booking form on another page, e.g. a
 * lodging page, or a button to its booking page. Without a booking link in
 * the data source there's nothing to book, so it shows nothing.
 */
export async function HotelBooking({
    block,
    context,
}: {
    block: Record<string, unknown>;
    context: RenderContext;
}) {
    const doc =
        block.amenity && typeof block.amenity === "object"
            ? (block.amenity as { amenity?: string | null })
            : undefined;
    const amenity = await liveAmenity(doc?.amenity, context);
    const link = bookingLink(amenity?.bookingUrl);
    if (!link) return null;

    const heading =
        typeof block.heading === "string" && block.heading
            ? block.heading
            : context.t("booking.heading");
    const body = typeof block.body === "string" ? block.body : "";
    return (
        <Section name="hotel-booking">
            <ImageCard image={block.image} height={block.imageHeight}>
                <div
                    className="mtn-booking-panel"
                    data-tone={cardToneOf(block)}
                    data-link={"href" in link ? "" : undefined}
                >
                    <div className="mtn-booking-panel__text">
                        <h2>{heading}</h2>
                        {body ? <p>{body}</p> : null}
                    </div>
                    <Booking link={link} context={context} />
                </div>
            </ImageCard>
        </Section>
    );
}
