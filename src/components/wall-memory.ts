import type { CardRecord } from "@/lib/card/design";

/** Cards scrolled into view beyond the first page, so coming Back from one lands where you left. */
let kept: { first: string; more: CardRecord[]; next: string | null } | null = null;

const keyOf = (first: CardRecord[]) => first.map((c) => c.id).join();
export const recall = (first: CardRecord[]) => (kept?.first === keyOf(first) ? kept : null);
export const keep = (first: CardRecord[], more: CardRecord[], next: string | null) => { kept = { first: keyOf(first), more, next }; };
/** Call after changing a card: the remembered copy may be out of date. */
export const forget = () => { kept = null; };
