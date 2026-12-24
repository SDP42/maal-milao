"use client";

import dynamic from "next/dynamic";
import { Spread } from "./app/Frame";

/** Every figure comes from this phone's own storage, so it is drawn only on the phone. The page itself is there at once. */
const Board = dynamic(() => import("./dashboard/Board"), { ssr: false, loading: () => <p className="opening" lang="hi">खुल रहा है</p> });
export default function Dashboard() { return <Spread tab="/dashboard"><Board /></Spread>; }
