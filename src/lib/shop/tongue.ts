import { sameSupplier } from "@/lib/engine/check";
import type { LangId } from "@/lib/i18n/langs";
import { change, type Book } from "./book";

/** The language each supplier's man understands best. The owner's own language stays as it is. */
export const tongueOf = (book: Book, supplier: string): LangId | null => Object.entries(book.tongues ?? {}).find(([s]) => sameSupplier(s, supplier))?.[1] ?? null;
export const setTongue = (supplier: string, lang: LangId | null) => change((b) => ({ ...b, tongues: Object.fromEntries([...Object.entries(b.tongues ?? {}).filter(([s]) => !sameSupplier(s, supplier)), ...(lang ? [[supplier, lang]] : [])]) }));
