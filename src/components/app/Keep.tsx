"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLang } from "@/lib/i18n/local";
import { KEYS, makeCopy, putBack, readCopy, wipe } from "@/lib/shop/backup";

/** The book lives on this device, so its owner can take a copy, bring one back, or erase it all. */
export function Keep() {
  const { t } = useLang();
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const again = () => location.reload();
  const save = () => {
    const url = URL.createObjectURL(new Blob([makeCopy(localStorage)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `maal-milao-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const bring = async (f: File | undefined) => {
    if (!f) return;
    const copy = f.size < 12_000_000 ? readCopy(await f.text()) : null;
    if (!copy) return setNote("Yeh copy is app ki nahi hai.");
    if (putBack(localStorage, copy)) again(); else setNote("Phone mein jagah nahi hai.");
  };
  const erase = async () => {
    if (!sure) return setSure(true);
    // The messages others sent go first: without this phone's key nobody could reach them again.
    for (const slot of KEYS) {
      const key = localStorage.getItem(slot);
      if (key && !(await fetch("/api/inbox", { method: "DELETE", headers: { "x-shop-key": key } }).then((r) => r.ok).catch(() => false))) return setNote("Server ke sandesh nahi mite. Internet aane par phir dabaiye.");
    }
    wipe(localStorage);
    for (const k of (await globalThis.caches?.keys()) ?? []) if (k.startsWith("maal-milao")) await caches.delete(k);
    again();
  };
  return (
    <fieldset className="shops"><legend>{t("Dukaan ki copy")}</legend>
      <div className="acts">
        <button type="button" className="btn quiet small" onClick={save}>{t("Copy rakho")}</button>
        <button type="button" className="btn quiet small" onClick={() => file.current?.click()}>{t("Copy wapas lao")}</button>
        <button type="button" className="btn quiet small" onClick={() => void erase()} onBlur={() => setSure(false)}>{t(sure ? "Pakka? Sab mit jayega" : "Is phone se sab mitao")}</button>
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void bring(e.target.files?.[0]); e.target.value = ""; }} />
      {note && <p role="status">{t(note)}</p>}
      <Link href="/niji">{t("Aapki jaankari kahan jati hai")}</Link>
    </fieldset>
  );
}
