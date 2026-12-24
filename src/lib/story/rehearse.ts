/** While the story plays, the app runs on a copy of the sample shop. Nothing it does is kept, and the owner's own book is not touched. */
let on = false;
const listeners = new Set<() => void>();
export const rehearsing = () => on;
export const onRehearse = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Also called at the start of each chapter, so every chapter begins from the same shop. */
export function rehearse(next: boolean) { on = next; listeners.forEach((l) => l()); }
