// Geheugen voor afgewezen verbeterideeën. "Opschonen" wist afgewezen voorstellen van het bord;
// zonder dit geheugen stelde de volgende verbetercyclus hetzelfde idee gewoon opnieuw voor.
// Alleen voorstellen uit de verbetercyclus (type "improvement") tellen mee: die bevatten geen privégegevens.
import { normalizeTitle } from "./proposal-cleanup.js";

export const MAX_REJECTED = 100;
export const REJECTED_DAYS = 180;
// Vaste redenen die de eigenaar bij het afwijzen kan kiezen. De reden gaat mee naar de volgende ronde.
export const REJECT_REASONS = ["te duur", "te vaag", "bestaat al", "niet nodig"];
const MAX_REASON = 80;
const SIMILAR = 0.75;

/** Maakt van vrije invoer een vaste reden (of korte eigen tekst). Leeg blijft leeg. */
export function normalizeRejectReason(input) {
  const text = String(input ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!text) return "";
  const vast = REJECT_REASONS.find(r => text === r || text.startsWith(r) || text.includes(r));
  return vast || text.slice(0, MAX_REASON);
}

const isRejectedIdea = p => p?.type === "improvement" && p?.status === "Afgewezen" && normalizeTitle(p?.title);

/** Bewaart de titels van afgewezen ideeën (nieuwste eerst). Oude en dubbele titels vallen weg. */
export function rememberRejected(workspace, now = Date.now()) {
  if (!workspace || typeof workspace !== "object") return [];
  const known = Array.isArray(workspace.rejectedIdeas) ? workspace.rejectedIdeas : [];
  const seen = new Set(known.map(r => normalizeTitle(r?.title)));
  const added = [];
  for (const p of Array.isArray(workspace.proposals) ? workspace.proposals : []) {
    if (!isRejectedIdea(p) || seen.has(normalizeTitle(p.title))) continue;
    seen.add(normalizeTitle(p.title));
    const reason = normalizeRejectReason(p.rejectReason);
    added.push({ title: String(p.title).trim(), at: new Date(now).toISOString(), ...(reason ? { reason } : {}) });
  }
  const limit = now - REJECTED_DAYS * 86_400_000;
  workspace.rejectedIdeas = [...added, ...known]
    .filter(r => normalizeTitle(r?.title) && !(Date.parse(r.at) < limit))
    .slice(0, MAX_REJECTED);
  return workspace.rejectedIdeas;
}

const words = title => new Set(normalizeTitle(title).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3));

/** Zelfde titel, of bijna dezelfde woorden (minstens 3 woorden, 75% gelijk). */
export function isSameIdea(a, b) {
  if (!normalizeTitle(a) || !normalizeTitle(b)) return false;
  if (normalizeTitle(a) === normalizeTitle(b)) return true;
  const wa = words(a), wb = words(b);
  if (wa.size < 3 || wb.size < 3) return false;
  const shared = [...wa].filter(w => wb.has(w)).length;
  return shared / (wa.size + wb.size - shared) >= SIMILAR;
}

/** Splitst nieuwe voorstellen in echt nieuwe ideeën en herhalingen van iets dat al afgewezen is. */
export function splitRepeats(proposals, rejected) {
  const fresh = [], repeats = [];
  for (const p of proposals) (rejected.some(r => isSameIdea(p.title, r.title)) ? repeats : fresh).push(p);
  return { fresh, repeats };
}
