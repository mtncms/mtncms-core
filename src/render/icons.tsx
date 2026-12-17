/**
 * The icons the theme draws: line icons from Lucide (ISC license,
 * https://lucide.dev), some drawn in the same style, and social media logos
 * from Simple Icons (CC0, https://simpleicons.org).
 */

import { AMENITY_CATEGORIES } from "../data/entities.ts";
import type { WeatherCondition } from "../data/types.ts";

type IconNode = [string, Record<string, string>][];

/** The cloud the rain, hail, fog and snow icons share. */
const CLOUD: IconNode[number] = [
    "path",
    { d: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" },
];

const ICONS = {
    ticket: [
        [
            "path",
            {
                d: "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z",
            },
        ],
        ["path", { d: "M13 5v2" }],
        ["path", { d: "M13 17v2" }],
        ["path", { d: "M13 11v2" }],
    ],
    map: [
        [
            "path",
            {
                d: "M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z",
            },
        ],
        ["path", { d: "M15 5.764v15" }],
        ["path", { d: "M9 3.236v15" }],
    ],
    snowflake: [
        ["path", { d: "m10 20-1.25-2.5L6 18" }],
        ["path", { d: "M10 4 8.75 6.5 6 6" }],
        ["path", { d: "m14 20 1.25-2.5L18 18" }],
        ["path", { d: "m14 4 1.25 2.5L18 6" }],
        ["path", { d: "m17 21-3-6h-4" }],
        ["path", { d: "m17 3-3 6 1.5 3" }],
        ["path", { d: "M2 12h6.5L10 9" }],
        ["path", { d: "m20 10-1.5 2 1.5 2" }],
        ["path", { d: "M22 12h-6.5L14 15" }],
        ["path", { d: "m4 10 1.5 2L4 14" }],
        ["path", { d: "m7 21 3-6-1.5-3" }],
        ["path", { d: "m7 3 3 6h4" }],
    ],
    lift: [
        ["path", { d: "M10 3h.01" }],
        ["path", { d: "M14 2h.01" }],
        ["path", { d: "m2 9 20-5" }],
        ["path", { d: "M12 12V6.5" }],
        ["rect", { width: "16", height: "10", x: "4", y: "12", rx: "3" }],
        ["path", { d: "M9 12v5" }],
        ["path", { d: "M15 12v5" }],
        ["path", { d: "M4 17h16" }],
    ],
    mountain: [
        ["path", { d: "m8 3 4 8 5-5 5 15H2L8 3z" }],
        [
            "path",
            {
                d: "M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19",
            },
        ],
    ],
    lessons: [
        [
            "path",
            {
                d: "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
            },
        ],
        ["path", { d: "M22 10v6" }],
        ["path", { d: "M6 12.5V16a6 3 0 0 0 12 0v-3.5" }],
    ],
    lodging: [
        ["path", { d: "M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8" }],
        ["path", { d: "M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4" }],
        ["path", { d: "M12 4v6" }],
        ["path", { d: "M2 18h20" }],
    ],
    // Lucide's clock-arrow-up, for a lift's travel time
    clockArrowUp: [
        ["path", { d: "M12 6v6l1.56.78" }],
        ["path", { d: "M13.227 21.925a10 10 0 1 1 8.767-9.588" }],
        ["path", { d: "m14 18 4-4 4 4" }],
        ["path", { d: "M18 22v-8" }],
    ],
    // For a run's condition notes
    messageSquareText: [
        [
            "path",
            {
                d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z",
            },
        ],
        ["path", { d: "M7 11h10" }],
        ["path", { d: "M7 15h6" }],
        ["path", { d: "M7 7h8" }],
    ],
    moon: [
        [
            "path",
            {
                d: "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",
            },
        ],
    ],
    ruler: [
        [
            "path",
            {
                d: "M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z",
            },
        ],
        ["path", { d: "m14.5 12.5 2-2" }],
        ["path", { d: "m11.5 9.5 2-2" }],
        ["path", { d: "m8.5 6.5 2-2" }],
        ["path", { d: "m17.5 15.5 2-2" }],
    ],
    // From Lucide Lab (ISC license), Lucide's companion set
    horseHead: [
        ["path", { d: "M11.5 12H11" }],
        [
            "path",
            {
                d: "M5 15a4 4 0 0 0 4 4h7.8l.3.3a3 3 0 0 0 4-4.46L12 7c0-3-1-5-1-5S8 3 8 7c-4 1-6 3-6 3",
            },
        ],
        ["path", { d: "M6.14 17.8S4 19 2 22" }],
    ],
    pawPrint: [
        ["circle", { cx: "11", cy: "4", r: "2" }],
        ["circle", { cx: "18", cy: "8", r: "2" }],
        ["circle", { cx: "20", cy: "16", r: "2" }],
        [
            "path",
            {
                d: "M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z",
            },
        ],
    ],
    clock: [
        ["circle", { cx: "12", cy: "12", r: "10" }],
        ["path", { d: "M12 6v6l4 2" }],
    ],
    timer: [
        ["path", { d: "M10 2h4" }],
        ["path", { d: "m12 14 3-3" }],
        ["circle", { cx: "12", cy: "14", r: "8" }],
    ],
    // Lucide's move-vertical, for webcams' elevation
    elevation: [
        ["path", { d: "M12 2v20" }],
        ["path", { d: "m8 18 4 4 4-4" }],
        ["path", { d: "m8 6 4-4 4 4" }],
    ],
    webcam: [
        [
            "path",
            {
                d: "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5",
            },
        ],
        ["rect", { x: "2", y: "6", width: "14", height: "12", rx: "2" }],
    ],
    dining: [
        ["path", { d: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" }],
        ["path", { d: "M7 2v20" }],
        ["path", { d: "M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" }],
    ],
    newspaper: [
        ["path", { d: "M15 18h-5" }],
        ["path", { d: "M18 14h-8" }],
        [
            "path",
            {
                d: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2",
            },
        ],
        ["rect", { width: "8", height: "4", x: "10", y: "6", rx: "1" }],
    ],
    calendar: [
        ["path", { d: "M8 2v3" }],
        ["path", { d: "M16 2v3" }],
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }],
        ["path", { d: "M3 9h18" }],
    ],
    bus: [
        ["path", { d: "M8 6v6" }],
        ["path", { d: "M15 6v6" }],
        ["path", { d: "M2 12h19.6" }],
        [
            "path",
            {
                d: "M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3",
            },
        ],
        ["circle", { cx: "7", cy: "18", r: "2" }],
        ["path", { d: "M9 18h5" }],
        ["circle", { cx: "16", cy: "18", r: "2" }],
    ],
    // Lucide's "car", "dollar-sign" and "calendar-check", for parking lots.
    car: [
        [
            "path",
            {
                d: "M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2",
            },
        ],
        ["circle", { cx: "7", cy: "17", r: "2" }],
        ["path", { d: "M9 17h6" }],
        ["circle", { cx: "17", cy: "17", r: "2" }],
    ],
    dollarSign: [
        ["line", { x1: "12", x2: "12", y1: "2", y2: "22" }],
        ["path", { d: "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" }],
    ],
    calendarCheck: [
        ["path", { d: "M8 2v4" }],
        ["path", { d: "M16 2v4" }],
        ["rect", { width: "18", height: "18", x: "3", y: "4", rx: "2" }],
        ["path", { d: "M3 10h18" }],
        ["path", { d: "m9 16 2 2 4-4" }],
    ],
    repeat: [
        ["path", { d: "m17 2 4 4-4 4" }],
        ["path", { d: "M3 11v-1a4 4 0 0 1 4-4h14" }],
        ["path", { d: "m7 22-4-4 4-4" }],
        ["path", { d: "M21 13v1a4 4 0 0 1-4 4H3" }],
    ],
    pin: [
        [
            "path",
            {
                d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
            },
        ],
        ["circle", { cx: "12", cy: "10", r: "3" }],
    ],
    jobs: [
        ["path", { d: "M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" }],
        ["rect", { width: "20", height: "14", x: "2", y: "6", rx: "2" }],
    ],
    bike: [
        ["circle", { cx: "18.5", cy: "17.5", r: "3.5" }],
        ["circle", { cx: "5.5", cy: "17.5", r: "3.5" }],
        ["circle", { cx: "15", cy: "5", r: "1" }],
        ["path", { d: "M12 17.5V14l-3-3 4-3 2 3h2" }],
    ],
    footprints: [
        [
            "path",
            {
                d: "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z",
            },
        ],
        [
            "path",
            {
                d: "M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z",
            },
        ],
        ["path", { d: "M16 17h4" }],
        ["path", { d: "M4 13h4" }],
    ],
    check: [["path", { d: "M20 6 9 17l-5-5" }]],
    minus: [["path", { d: "M5 12h14" }]],
    plus: [
        ["path", { d: "M5 12h14" }],
        ["path", { d: "M12 5v14" }],
    ],
    info: [
        ["circle", { cx: "12", cy: "12", r: "10" }],
        ["path", { d: "M12 16v-4" }],
        ["path", { d: "M12 8h.01" }],
    ],
    groups: [
        ["path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" }],
        ["path", { d: "M16 3.128a4 4 0 0 1 0 7.744" }],
        ["path", { d: "M22 21v-2a4 4 0 0 0-3-3.87" }],
        ["circle", { cx: "9", cy: "7", r: "4" }],
    ],
    gift: [
        ["path", { d: "M12 7v14" }],
        ["path", { d: "M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" }],
        [
            "path",
            {
                d: "M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5",
            },
        ],
        ["rect", { x: "3", y: "7", width: "18", height: "4", rx: "1" }],
    ],
    cart: [
        ["circle", { cx: "8", cy: "21", r: "1" }],
        ["circle", { cx: "19", cy: "21", r: "1" }],
        [
            "path",
            {
                d: "M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12",
            },
        ],
    ],
    arrow: [
        ["path", { d: "M5 12h14" }],
        ["path", { d: "m12 5 7 7-7 7" }],
    ],
    chevron: [["path", { d: "m9 18 6-6-6-6" }]],
    download: [
        ["path", { d: "M12 15V3" }],
        ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }],
        ["path", { d: "m7 10 5 5 5-5" }],
    ],
    star: [
        [
            "path",
            {
                d: "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
            },
        ],
    ],
    // Menu items' dietary tags (Lucide 1.70)
    leaf: [
        [
            "path",
            {
                d: "M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20",
            },
        ],
        [
            "path",
            { d: "M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13" },
        ],
    ],
    vegan: [
        ["path", { d: "M16 8q6 0 6-6-6 0-6 6" }],
        ["path", { d: "M17.41 3.59a10 10 0 1 0 3 3" }],
        ["path", { d: "M2 2a26.6 26.6 0 0 1 10 20c.9-6.82 1.5-9.5 4-14" }],
    ],
    wheatOff: [
        ["path", { d: "m2 22 10-10" }],
        ["path", { d: "m16 8-1.17 1.17" }],
        [
            "path",
            {
                d: "M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z",
            },
        ],
        [
            "path",
            {
                d: "m8 8-.53.53a3.5 3.5 0 0 0 0 4.94L9 15l1.53-1.53c.55-.55.88-1.25.98-1.97",
            },
        ],
        [
            "path",
            {
                d: "M10.91 5.26c.15-.26.34-.51.56-.73L13 3l1.53 1.53a3.5 3.5 0 0 1 .28 4.62",
            },
        ],
        ["path", { d: "M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z" }],
        [
            "path",
            {
                d: "M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z",
            },
        ],
        [
            "path",
            {
                d: "m16 16-.53.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.49 3.49 0 0 1 1.97-.98",
            },
        ],
        [
            "path",
            {
                d: "M18.74 13.09c.26-.15.51-.34.73-.56L21 11l-1.53-1.53a3.5 3.5 0 0 0-4.62-.28",
            },
        ],
        ["line", { x1: "2", x2: "22", y1: "2", y2: "22" }],
    ],
    milkOff: [
        ["path", { d: "M8 2h8" }],
        [
            "path",
            {
                d: "M9 2v1.343M15 2v2.789a4 4 0 0 0 .672 2.219l.656.984a4 4 0 0 1 .672 2.22v1.131M7.8 7.8l-.128.192A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-3",
            },
        ],
        [
            "path",
            { d: "M7 15a6.47 6.47 0 0 1 5 0 6.472 6.472 0 0 0 3.435.435" },
        ],
        ["line", { x1: "2", x2: "22", y1: "2", y2: "22" }],
    ],
    nutOff: [
        [
            "path",
            {
                d: "M11.868 11.868a.88.88 0 01-.488.252c-1.78.28-3.54-.17-4.88-.62 0 1.272-.229 3.578-.653 5.347a10 10 0 01-.417 1.363c-.21.52-.82.55-1.17.12a10 10 0 01.677-13.393",
            },
        ],
        [
            "path",
            {
                d: "M12.14 6.485a27.4 27.4 0 004.707-.638L20 9a7.23 7.23 0 011.706 7.05",
            },
        ],
        ["path", { d: "m2 2 20 20" }],
        [
            "path",
            {
                d: "M20.707 20.707A1 1 0 0120 21h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 019.002 20l-3.155-3.153",
            },
        ],
        [
            "path",
            {
                d: "M8.356 2.7a10 10 0 019.974 1.56c.43.35.4.97-.12 1.17a10 10 0 01-1.363.417",
            },
        ],
    ],
    flame: [
        [
            "path",
            {
                d: "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4",
            },
        ],
    ],
    fileText: [
        [
            "path",
            {
                d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
            },
        ],
        ["path", { d: "M14 2v4a2 2 0 0 0 2 2h4" }],
        ["path", { d: "M10 9H8" }],
        ["path", { d: "M16 13H8" }],
        ["path", { d: "M16 17H8" }],
    ],
    thermometer: [
        ["path", { d: "M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" }],
    ],
    sun: [
        ["circle", { cx: "12", cy: "12", r: "4" }],
        ["path", { d: "M12 2v2" }],
        ["path", { d: "M12 20v2" }],
        ["path", { d: "m4.93 4.93 1.41 1.41" }],
        ["path", { d: "m17.66 17.66 1.41 1.41" }],
        ["path", { d: "M2 12h2" }],
        ["path", { d: "M20 12h2" }],
        ["path", { d: "m6.34 17.66-1.41 1.41" }],
        ["path", { d: "m19.07 4.93-1.41 1.41" }],
    ],
    cloud: [
        ["path", { d: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" }],
    ],
    cloudSun: [
        ["path", { d: "M12 2v2" }],
        ["path", { d: "m4.93 4.93 1.41 1.41" }],
        ["path", { d: "M20 12h2" }],
        ["path", { d: "m19.07 4.93-1.41 1.41" }],
        ["path", { d: "M15.947 12.65a4 4 0 0 0-5.925-4.128" }],
        ["path", { d: "M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" }],
    ],
    cloudRain: [
        CLOUD,
        ["path", { d: "M16 14v6" }],
        ["path", { d: "M8 14v6" }],
        ["path", { d: "M12 16v6" }],
    ],
    cloudSunRain: [
        ["path", { d: "M12 2v2" }],
        ["path", { d: "m4.93 4.93 1.41 1.41" }],
        ["path", { d: "M20 12h2" }],
        ["path", { d: "m19.07 4.93-1.41 1.41" }],
        ["path", { d: "M15.947 12.65a4 4 0 0 0-5.925-4.128" }],
        ["path", { d: "M3 20a5 5 0 1 1 8.9-4H13a3 3 0 0 1 2 5.24" }],
        ["path", { d: "M11 20v2" }],
        ["path", { d: "M7 19v2" }],
    ],
    cloudHail: [
        CLOUD,
        ["path", { d: "M16 14v2" }],
        ["path", { d: "M8 14v2" }],
        ["path", { d: "M16 20h.01" }],
        ["path", { d: "M8 20h.01" }],
        ["path", { d: "M12 16v2" }],
        ["path", { d: "M12 22h.01" }],
    ],
    cloudFog: [CLOUD, ["path", { d: "M16 17H7" }], ["path", { d: "M17 21H9" }]],
    cloudLightning: [
        [
            "path",
            { d: "M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" },
        ],
        ["path", { d: "m13 12-3 5h4l-3 5" }],
    ],
    wind: [
        ["path", { d: "M12.8 19.6A2 2 0 1 0 14 16H2" }],
        ["path", { d: "M17.5 8a2.5 2.5 0 1 1 2 4H2" }],
        ["path", { d: "M9.8 4.4A2 2 0 1 1 11 8H2" }],
    ],
    thermometerSun: [
        ["path", { d: "M12 2v2" }],
        ["path", { d: "M12 8a4 4 0 0 0-1.645 7.647" }],
        ["path", { d: "M2 12h2" }],
        ["path", { d: "M20 14.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z" }],
        ["path", { d: "m4.93 4.93 1.41 1.41" }],
        ["path", { d: "m6.34 17.66-1.41 1.41" }],
    ],
    thermometerSnowflake: [
        ["path", { d: "m10 20-1.25-2.5L6 18" }],
        ["path", { d: "M10 4 8.75 6.5 6 6" }],
        ["path", { d: "M10.585 15H10" }],
        ["path", { d: "M2 12h6.5L10 9" }],
        ["path", { d: "M20 14.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z" }],
        ["path", { d: "m4 10 1.5 2L4 14" }],
        ["path", { d: "m7 21 3-6-1.5-3" }],
        ["path", { d: "m7 3 3 6h2" }],
    ],
    /** Not Lucide's. Filled, not stroked. */
    groomer: [
        [
            "path",
            {
                d: "M5.75,15c0,.55-.45,1-1,1s-1-.45-1-1,.44-1,1-1h0c.55,0,1,.45,1,1ZM12.26,14h0c-.55,0-1,.45-1,1s.45,1,1,1,1-.45,1-1-.45-1-1-1ZM8.51,14h0c-.55,0-1,.45-1,1s.45,1,1,1,1-.45,1-1-.45-1-1-1ZM24,18c0,.55-.45,1-1,1-2.05,0-3.8-1.24-4.58-3h-1.57c-.45,1.72-2,3-3.86,3H4c-2.21,0-4-1.79-4-4s1.79-4,4-4h3v-5c0-.55.45-1,1-1h3.44c1.38,0,2.58.93,2.91,2.27l1.16,4.64c.65.53,1.13,1.25,1.35,2.09h1.14v-2c0-.55.45-1,1-1s1,.45,1,1v2c0,1.65,1.35,3,3,3,.55,0,1,.45,1,1ZM9,11h4c.08,0,.15.02.23.02l-.82-3.27c-.11-.45-.51-.76-.97-.76h-2.44v4ZM15,15c0-1.1-.9-2-2-2H4c-1.1,0-2,.9-2,2s.9,2,2,2h9c1.1,0,2-.9,2-2Z",
                fill: "currentColor",
                stroke: "none",
            },
        ],
    ],
    snow: [
        [
            "path",
            { d: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" },
        ],
        ["path", { d: "M8 15h.01" }],
        ["path", { d: "M8 19h.01" }],
        ["path", { d: "M12 17h.01" }],
        ["path", { d: "M12 21h.01" }],
        ["path", { d: "M16 15h.01" }],
        ["path", { d: "M16 19h.01" }],
    ],
    mail: [
        ["path", { d: "m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" }],
        ["rect", { x: "2", y: "4", width: "20", height: "16", rx: "2" }],
    ],
    phone: [
        [
            "path",
            {
                d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
            },
        ],
    ],
    // Lucide's cross, for first aid and emergencies.
    cross: [
        [
            "path",
            {
                d: "M4 9a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h4a1 1 0 0 1 1 1v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-4a1 1 0 0 1 1-1h4a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4a1 1 0 0 1-1-1V4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4a1 1 0 0 1-1 1z",
            },
        ],
    ],
    // Amenity categories: the same icons as on the trail map.
    utensilsCrossed: [
        [
            "path",
            { d: "m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8" },
        ],
        [
            "path",
            {
                d: "M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7",
            },
        ],
        ["path", { d: "m2.1 21.8 6.4-6.3" }],
        ["path", { d: "m19 5-7 7" }],
    ],
    coffee: [
        ["path", { d: "M10 2v2" }],
        ["path", { d: "M14 2v2" }],
        [
            "path",
            {
                d: "M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1",
            },
        ],
        ["path", { d: "M6 2v2" }],
    ],
    martini: [
        [
            "path",
            {
                d: "M12 12 4.207 4.207A.707.707 0 0 1 4.707 3h14.586a.707.707 0 0 1 .5 1.207z",
            },
        ],
        ["path", { d: "M12 12v10" }],
        ["path", { d: "M7 22h10" }],
    ],
    torus: [
        ["ellipse", { cx: "12", cy: "11", rx: "3", ry: "2" }],
        ["ellipse", { cx: "12", cy: "12.5", rx: "10", ry: "8.5" }],
    ],
    // Not Lucide's: an ice skate.
    skate: [
        ["path", { d: "M6 3h5v5l5.6 2.8A4 4 0 0 1 19 14.4V15H6Z" }],
        ["path", { d: "M8 6h3" }],
        ["path", { d: "M8 15v4" }],
        ["path", { d: "M16 15v4" }],
        ["path", { d: "M3 19h15a3 3 0 0 0 3-3" }],
    ],
    school: [
        ["path", { d: "M14 21v-3a2 2 0 0 0-4 0v3" }],
        ["path", { d: "M18 4.933V21" }],
        ["path", { d: "m4 6 7.106-3.79a2 2 0 0 1 1.788 0L20 6" }],
        [
            "path",
            {
                d: "m6 11-3.52 2.147a1 1 0 0 0-.48.854V19a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a1 1 0 0 0-.48-.853L18 11",
            },
        ],
        ["path", { d: "M6 4.933V21" }],
        ["circle", { cx: "12", cy: "9", r: "2" }],
    ],
    // Not Lucide's: skis beside a rental rack.
    rentals: [
        ["path", { d: "m2 4 3-1" }],
        ["path", { d: "m3 2 7 20" }],
        ["path", { d: "M10 2 3 22" }],
        ["path", { d: "m2 20 3 1" }],
        [
            "path",
            {
                d: "M22 22V6c0-2.2-2-4-2-4s-2 1.8-2 4c0-2.2-2-4-2-4s-2 1.8-2 4v16Z",
            },
        ],
        ["path", { d: "M18 6v16" }],
    ],
    baby: [
        ["path", { d: "M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5" }],
        ["path", { d: "M15 12h.01" }],
        [
            "path",
            {
                d: "M19.38 6.813A9 9 0 0 1 20.8 10.2a2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1",
            },
        ],
        ["path", { d: "M9 12h.01" }],
    ],
    // Not Lucide's: a chalet.
    lodge: [
        [
            "path",
            {
                d: "M2.6 10.4a2.12 2.12 0 1 0 3.02 2.98L12 7l6.4 6.4a2.12 2.12 0 1 0 2.979-3.021L13.7 2.7a2.4 2.4 0 0 0-3.404.004Z",
            },
        ],
        ["path", { d: "M14 22v-7a2 2 0 0 0-4 0v7" }],
        ["path", { d: "M14 14h6v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6h6" }],
        ["path", { d: "M4 18h6" }],
        ["path", { d: "M14 18h6" }],
    ],
    bed: [
        ["path", { d: "M2 4v16" }],
        ["path", { d: "M2 8h18a2 2 0 0 1 2 2v10" }],
        ["path", { d: "M2 17h20" }],
        ["path", { d: "M6 8v9" }],
    ],
    lock: [
        [
            "rect",
            { width: "18", height: "11", x: "3", y: "11", rx: "2", ry: "2" },
        ],
        ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }],
    ],
    shoppingBag: [
        ["path", { d: "M16 10a4 4 0 0 1-8 0" }],
        ["path", { d: "M3.103 6.034h17.794" }],
        [
            "path",
            {
                d: "M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z",
            },
        ],
    ],
    store: [
        ["path", { d: "M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5" }],
        [
            "path",
            {
                d: "M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244",
            },
        ],
        ["path", { d: "M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05" }],
    ],
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

/** Icons editors can pick, with their labels in the admin. */
export const ICON_OPTIONS: { label: string; value: IconName }[] = [
    { label: "Ticket", value: "ticket" },
    { label: "Trail map", value: "map" },
    { label: "Snowflake", value: "snowflake" },
    { label: "Snowfall", value: "snow" },
    { label: "Lift", value: "lift" },
    { label: "Mountain", value: "mountain" },
    { label: "Lessons", value: "lessons" },
    { label: "Lodging", value: "lodging" },
    { label: "Hours", value: "clock" },
    { label: "Webcam", value: "webcam" },
    { label: "Dining", value: "dining" },
    { label: "Coffee", value: "coffee" },
    { label: "Après", value: "martini" },
    { label: "Calendar", value: "calendar" },
    { label: "Shuttle", value: "bus" },
    { label: "Parking", value: "car" },
    { label: "Location", value: "pin" },
    { label: "Jobs", value: "jobs" },
    { label: "Bike", value: "bike" },
    { label: "Tubing", value: "torus" },
    { label: "Groups", value: "groups" },
    { label: "Gift", value: "gift" },
    { label: "Shop", value: "cart" },
    { label: "Weather", value: "thermometer" },
    { label: "Information", value: "info" },
    { label: "Email", value: "mail" },
    { label: "Phone", value: "phone" },
];

type AmenityCategory = (typeof AMENITY_CATEGORIES)[number]["value"];

/** Each amenity category's icon, the same as on the trail map. */
const AMENITY_ICONS: Record<AmenityCategory, IconName> = {
    lodge: "lodge",
    restaurant: "utensilsCrossed",
    coffee: "coffee",
    bar: "martini",
    hotel: "bed",
    ski_school: "school",
    rental_shop: "rentals",
    retail: "shoppingBag",
    ticketing: "ticket",
    daycare: "baby",
    tubing: "torus",
    skating: "skate",
    lockers: "lock",
    other: "store",
};

/** The icon for an amenity category; one MtnCMS doesn't know gets the generic one. */
export function amenityIcon(category: string): IconName {
    return AMENITY_ICONS[category as AmenityCategory] ?? "store";
}

/** Each weather condition's icon. */
const WEATHER_ICONS: Partial<Record<WeatherCondition, IconName>> = {
    Clear: "sun",
    MostlyClear: "sun",
    PartlyCloudy: "cloudSun",
    MostlyCloudy: "cloudSun",
    Cloudy: "cloud",
    Rain: "cloudRain",
    Drizzle: "cloudRain",
    HeavyRain: "cloudRain",
    SunShowers: "cloudSunRain",
    FreezingDrizzle: "cloudHail",
    FreezingRain: "cloudHail",
    Sleet: "cloudHail",
    Hail: "cloudHail",
    Snow: "snow",
    Flurries: "snow",
    HeavySnow: "snow",
    Blizzard: "snow",
    BlowingSnow: "snow",
    WintryMix: "snow",
    SunFlurries: "snowflake",
    Foggy: "cloudFog",
    Haze: "cloudFog",
    Smoky: "cloudFog",
    Windy: "wind",
    Breezy: "wind",
    BlowingDust: "wind",
    Thunderstorms: "cloudLightning",
    ScatteredThunderstorms: "cloudLightning",
    IsolatedThunderstorms: "cloudLightning",
    StrongStorms: "cloudLightning",
    Hot: "thermometerSun",
    Frigid: "thermometerSnowflake",
};

/**
 * The icon for the current weather: a thermometer when the source doesn't
 * say, and a cloud for a condition MtnCMS doesn't know.
 */
export function weatherIcon(
    condition: WeatherCondition | null | undefined
): IconName {
    if (!condition) return "thermometer";
    return WEATHER_ICONS[condition] ?? "cloud";
}

export function isIconName(value: unknown): value is IconName {
    return typeof value === "string" && Object.hasOwn(ICONS, value);
}

/** A line icon, sized by the font size and colored by the text. */
export function Icon({
    name,
    className = "mtn-icon",
}: {
    name: IconName;
    className?: string;
}) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {ICONS[name].map(([tag, attributes], index) => {
                const Tag = tag as "path";
                return <Tag key={index} {...attributes} />;
            })}
        </svg>
    );
}

const BRANDS = {
    facebook:
        "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
    instagram:
        "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
    linkedin:
        "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
    youtube:
        "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
    tiktok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
    x: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
    threads:
        "M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z",
    bluesky:
        "M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026",
    strava: "M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169",
} satisfies Record<string, string>;

export type SocialPlatform = keyof typeof BRANDS;

export const SOCIAL_PLATFORMS: { label: string; value: SocialPlatform }[] = [
    { label: "Facebook", value: "facebook" },
    { label: "Instagram", value: "instagram" },
    { label: "LinkedIn", value: "linkedin" },
    { label: "YouTube", value: "youtube" },
    { label: "TikTok", value: "tiktok" },
    { label: "X", value: "x" },
    { label: "Threads", value: "threads" },
    { label: "Bluesky", value: "bluesky" },
    { label: "Strava", value: "strava" },
];

export function isSocialPlatform(value: unknown): value is SocialPlatform {
    return typeof value === "string" && Object.hasOwn(BRANDS, value);
}

/** A social network's logo, filled with the text color. */
export function BrandIcon({ platform }: { platform: SocialPlatform }) {
    return (
        <svg
            className="mtn-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
        >
            <path d={BRANDS[platform]} />
        </svg>
    );
}
