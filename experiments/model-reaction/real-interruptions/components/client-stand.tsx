"use client";

import dynamic from "next/dynamic";

/** The choices are in localStorage, which the server does not have, so only the browser renders the page. */
export const ClientStand = dynamic(() => import("./stand").then(({ Stand }) => Stand), { ssr: false });
