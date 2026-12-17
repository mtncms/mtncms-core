"use client";

import { useEffect, useRef } from "react";

/**
 * The alert banner, status bar and header, sticky as one, offset up by
 * the bars' height so only the header stays in view. Safari (iOS 26) tints
 * its status bar with the sticky or fixed element at the screen's top edge,
 * or else the body's color; with the group there from the start, the bar
 * is the header's color before the bars above it scroll away, not the
 * page's. The offset follows the bars' height (a wrapping alert, a font
 * loading).
 */
export function Masthead({ children }: { children: React.ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const group = ref.current;
        const header = group?.querySelector<HTMLElement>(".mtn-header");
        if (!group || !header) return;
        // The header's height for the page, so what sticks under it (a
        // detail page's card) clears it.
        const root = document.documentElement;
        const place = () => {
            group.style.setProperty(
                "--mtn-masthead-offset",
                `${-header.offsetTop}px`
            );
            root.style.setProperty(
                "--mtn-header-height",
                `${header.offsetHeight}px`
            );
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(group);
        return () => {
            observer.disconnect();
            root.style.removeProperty("--mtn-header-height");
        };
    }, []);

    return (
        <div ref={ref} className="mtn-masthead">
            {children}
        </div>
    );
}
