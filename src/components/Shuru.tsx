"use client";

import dynamic from "next/dynamic";

/** Everything here comes from this phone's own storage, so it is drawn only on the phone. */
const ShuruForm = dynamic(() => import("./setup/ShuruForm"), { ssr: false, loading: () => <p className="loading" lang="hi">खुल रहा है</p> });
export default function Shuru() { return <ShuruForm />; }
