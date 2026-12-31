// Automatische overname van PR-nakijken als een reviewer op zijn limiet zit of 2 uur stil is (#619).
// Voegt nooit automatisch samen: wijst alleen één onafhankelijke nakijker per open PR aan.
import { familie } from './kringloop.mjs';

export const NAKIJK_VERVAL_MS = 2 * 3600 * 1000;

const LIMIET_RE = /\b(?:you have reached your [^\n]{0,60}limit|usage limits?\s+(?:reached|exceeded|for code reviews)|rate limit\s+(?:exceeded|reached|hit)|quota exceeded|api rate limit|limit reached|daglimiet bereikt|limiet bereikt)\b/i;
const OORDEEL_RE = /^\s*(?:\*\*)?(GOED|AANPASSEN)\b/im;
const VASTE_NAKIJKER_RE = /^\s*(?:\*\*)?Nakijker(?:\*\*)?\s*:\s*`?([a-z][a-z0-9-]{1,29})`?/im;
const ONDERTEKEND_RE = /\bondertekend\s+met\s+['"`]([a-z][a-z0-9-]{1,29})['"`]/i;
const REVIEW_DOOR_RE = /\b(?:review|oordeel)\s+door\s+`?([a-z][a-z0-9-]{1,29})`?/i;
const GETESTE_HEAD_RE = /^\s*(?:\*\*)?(?:Geteste\s+head|Head|Commit)(?:\*\*)?\s*:\s*`?([0-9a-f]{7,40})`?/im;
const OP_SHA_RE = /\b(?:op|head)\s+`?([0-9a-f]{7,40})`?\b/i;

/** Herkent echte limietmeldingen van online reviewers (bv. Codex usage limits); die tellen nooit als review. */
export function isLimietMelding(tekst) {
  return typeof tekst === 'string' && LIMIET_RE.test(tekst);
}

/** Haalt de bouwer uit een branchnaam `ai/<naam>/...` of `claude/...`. */
export function bouwerVanBranch(headRef) {
  const s = String(headRef || '').trim();
  const m = s.match(/^ai\/([a-z0-9-]+)\//i);
  if (m) return m[1].toLowerCase();
  if (/^claude\//i.test(s)) return 'claude';
  return '';
}

/** Extraheert een expliciet opgegeven nakijkernaam uit een oordeeltekst. */
export function extraheerNakijker(tekst) {
  if (typeof tekst !== 'string') return '';
  return (
    tekst.match(VASTE_NAKIJKER_RE)?.[1]
    || tekst.match(ONDERTEKEND_RE)?.[1]
    || tekst.match(REVIEW_DOOR_RE)?.[1]
    || ''
  ).toLowerCase();
}

/** Extraheert de expliciet geteste commit-SHA uit een oordeeltekst. */
export function extraheerGetesteHead(tekst) {
  if (typeof tekst !== 'string') return '';
  return (
    tekst.match(GETESTE_HEAD_RE)?.[1]
    || tekst.match(OP_SHA_RE)?.[1]
    || ''
  ).toLowerCase();
}

function isBotLogin(login) {
  const l = String(login || '').toLowerCase();
  return !l || l.endsWith('[bot]') || l.includes('coderabbit') || l.includes('github-actions');
}

function shaKomtOvereen(headSha, kandidaat) {
  const h = String(headSha || '').trim().toLowerCase();
  const k = String(kandidaat || '').trim().toLowerCase();
  if (!h || !k || k.length < 7) return false;
  return h.startsWith(k) || k.startsWith(h);
}

/**
 * Bepaalt of een open PR al een echte, onafhankelijke review heeft op de laatste commit.
 * - Ondersteunt zowel GitHub REST-velden (`commit_id`, `submitted_at`, `created_at`, `user.login`)
 *   als genormaliseerde velden (`commitId`, `submittedAt`, `createdAt`, `author`).
 * - Limietmeldingen en bot-reacties tellen nooit als review.
 * - Zelf-review door dezelfde AI-familie of een review zonder herkenbare nakijkernaam telt nooit mee.
 * - Verouderde reviews (op een andere commit dan `headSha`) tellen niet mee.
 */
export function heeftOnafhankelijkeReview(pr, reviews = [], comments = []) {
  const bouwer = pr.bouwer || bouwerVanBranch(pr.headRef || pr.head?.ref);
  const bouwerFam = bouwer ? familie(bouwer) : '';
  const headSha = String(pr.headSha || pr.head?.sha || '').trim().toLowerCase();
  const headDatumMs = pr.headCommitDate ? Date.parse(pr.headCommitDate) : NaN;

  const isActueleReview = (r) => {
    const commitId = r.commit_id || r.commitId || '';
    if (headSha) {
      if (commitId) return shaKomtOvereen(headSha, commitId);
      const bodySha = extraheerGetesteHead(r.body);
      if (bodySha) return shaKomtOvereen(headSha, bodySha);
      return false;
    }
    const tijd = r.submitted_at || r.submittedAt || r.created_at || r.createdAt;
    if (Number.isFinite(headDatumMs) && tijd) {
      const t = Date.parse(tijd);
      if (Number.isFinite(t)) return t >= headDatumMs;
    }
    return !Number.isFinite(headDatumMs);
  };

  const isActueleComment = (c) => {
    const bodySha = extraheerGetesteHead(c.body);
    if (headSha) {
      if (bodySha) return shaKomtOvereen(headSha, bodySha);
      // Alleen fallback op echte commit-datum (niet updated_at) als headCommitDate is meegegeven
      const tijd = c.created_at || c.createdAt;
      if (Number.isFinite(headDatumMs) && tijd) {
        const t = Date.parse(tijd);
        if (Number.isFinite(t)) return t >= headDatumMs;
      }
      return false;
    }
    const tijd = c.created_at || c.createdAt;
    if (Number.isFinite(headDatumMs) && tijd) {
      const t = Date.parse(tijd);
      if (Number.isFinite(t)) return t >= headDatumMs;
    }
    return !Number.isFinite(headDatumMs);
  };

  for (const r of reviews || []) {
    if (!r) continue;
    const login = r.user?.login || r.author?.login || (typeof r.author === 'string' ? r.author : '');
    if (isBotLogin(login)) continue;
    if (isLimietMelding(r.body)) continue;
    const state = String(r.state || '').toUpperCase();
    if (state !== 'APPROVED' && state !== 'CHANGES_REQUESTED') continue;
    if (!isActueleReview(r)) continue;
    const reviewerNaam = String(r.reviewer || extraheerNakijker(r.body) || '').toLowerCase();
    if (!reviewerNaam) continue;
    if (bouwerFam && familie(reviewerNaam) === bouwerFam) continue;
    return true;
  }

  for (const c of comments || []) {
    if (!c || typeof c.body !== 'string') continue;
    const login = c.user?.login || c.author?.login || (typeof c.author === 'string' ? c.author : '');
    if (login && isBotLogin(login)) continue;
    if (isLimietMelding(c.body)) continue;
    if (!OORDEEL_RE.test(c.body)) continue;
    if (!isActueleComment(c)) continue;
    const reviewerNaam = String(c.reviewer || extraheerNakijker(c.body) || '').toLowerCase();
    if (!reviewerNaam) continue;
    if (bouwerFam && familie(reviewerNaam) === bouwerFam) continue;
    return true;
  }

  return false;
}

/**
 * Kiest hoogstens één open, niet-draft PR die nog geen onafhankelijke review op de laatste commit heeft.
 * - Nooit eigen PR of PR van dezelfde AI-familie.
 * - Eén nakijker per PR via claim-ref (blokkeert ook een tweede instantie binnen dezelfde familie).
 * - Een nakijker-claim komt pas vrij na >= 2 uur stilte (gemeten vanaf laatste activiteit of aanmaak).
 */
export function kiesOpenPrVoorNakijken({
  naam,
  prs = [],
  actieveClaims = new Map(),
  nuMs = Date.now(),
  vervalMs = NAKIJK_VERVAL_MS,
}) {
  const eigenNaam = String(naam || '').toLowerCase();
  const eigenFam = familie(eigenNaam);
  for (const pr of prs) {
    if (!pr || pr.draft || pr.isDraft) continue;
    const headRef = pr.headRef || pr.head?.ref || '';
    const bouwer = pr.bouwer || bouwerVanBranch(headRef);
    if (bouwer && familie(bouwer) === eigenFam) continue;
    if (heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments)) continue;

    const claim = actieveClaims instanceof Map ? actieveClaims.get(pr.number) : actieveClaims?.[pr.number];
    let overgenomenVan = null;
    if (claim && claim.wie) {
      const claimWie = String(claim.wie).toLowerCase();
      const laatstActiefMs = Math.max(Number(claim.laatsteActiviteitMs || 0), Number(claim.sindsMs || 0));
      const stilteMs = nuMs - laatstActiefMs;
      if (stilteMs < vervalMs && claimWie !== eigenNaam) continue;
      if (stilteMs >= vervalMs) overgenomenVan = claim.wie;
    }

    return {
      number: pr.number,
      title: pr.title || '',
      headRef,
      headSha: pr.headSha || pr.head?.sha || '',
      bouwer: bouwer || 'onbekend',
      overgenomenVan,
    };
  }
  return null;
}

/** Formateert de NAKIJKEN-opdracht voor een open PR (zonder ooit automatisch te mergen). */
export function formatPrNakijkOpdracht(naam, repo, keuze) {
  const overname = keuze.overgenomenVan ? ` (overgenomen na >2 uur stilte van ${keuze.overgenomenVan})` : '';
  const sha = String(keuze.headSha || '').slice(0, 8);
  return `NAKIJKEN PR #${keuze.number}${overname}: ${keuze.title} (gebouwd door ${keuze.bouwer}, head ${sha})\nhttps://github.com/${repo}/pull/${keuze.number}\nBouw niets en merge niets automatisch. Controleer de laatste commit en tests, en zet een reactie met:\nGOED of AANPASSEN (met bestand, regel en bewijs)\nNakijker: ${naam}\nGeteste head: ${sha}`;
}
