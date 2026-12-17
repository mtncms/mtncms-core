/**
 * Scrolling in the browser to part of the page, clear of the site's header
 * when it stays in view (sticky or fixed), smoothly unless the visitor
 * prefers reduced motion.
 */
export function scrollBelowHeader(element: Element, gap = 12): void {
    const group = document.querySelector<HTMLElement>(".mtn-masthead");
    const header = group?.querySelector<HTMLElement>(".mtn-header");
    const position = group && getComputedStyle(group).position;
    const covered =
        header && (position === "sticky" || position === "fixed")
            ? header.offsetHeight
            : 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
        top:
            element.getBoundingClientRect().top +
            window.scrollY -
            covered -
            gap,
        behavior: reduce ? "auto" : "smooth",
    });
}
