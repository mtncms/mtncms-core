"use client";

import { useId, useState, type ReactNode } from "react";

import { scrollBelowHeader } from "./scroll.ts";

/**
 * An amenity's menus, one at a time, with a button for each: lunch and
 * après are each a long list, so one after the other buries the second.
 * The first is shown until the visitor picks another.
 */
export function MenuTabs({
    tabs,
    label,
    children,
}: {
    tabs: { key: string; label: string }[];
    /** The buttons' group name, e.g. "Menus". */
    label: string;
    /** Each tab's menu, in the same order. */
    children: ReactNode[];
}) {
    const id = useId();
    const [selected, setSelected] = useState(0);
    return (
        <div className="mtn-menus__tabs">
            <div className="mtn-menus__choices" role="group" aria-label={label}>
                {tabs.map((tab, index) => (
                    <button
                        key={tab.key}
                        type="button"
                        aria-pressed={index === selected}
                        aria-controls={`${id}-${index}`}
                        onClick={() => setSelected(index)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            {children.map((child, index) => (
                <div
                    key={tabs[index].key}
                    id={`${id}-${index}`}
                    className="mtn-menus__panel"
                    hidden={index !== selected}
                >
                    {child}
                </div>
            ))}
        </div>
    );
}

/**
 * A link to one of a menu's sections, scrolling there smoothly and clear of
 * the header. Without JavaScript, it's a plain jump link.
 */
export function MenuSectionLink({
    href,
    children,
}: {
    /** "#" and the section's id. */
    href: string;
    children: ReactNode;
}) {
    return (
        <a
            href={href}
            onClick={(event) => {
                // Leave new-tab and new-window clicks to the browser.
                if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                ) {
                    return;
                }
                const target = document.getElementById(href.slice(1));
                if (!target) return;
                event.preventDefault();
                scrollBelowHeader(target, 16);
                history.pushState(null, "", href);
            }}
        >
            {children}
        </a>
    );
}
