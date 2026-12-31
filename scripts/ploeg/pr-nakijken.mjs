// Automatische overname van PR-nakijken als een reviewer op zijn limiet zit of 2 uur stil is (#619).
// Voegt nooit automatisch samen: wijst alleen één onafhankelijke nakijker per open PR aan.
import { familie } from './kringloop.mjs';

export const NAKIJK_VERVAL_MS = 2 * 3600 * 1000;

const LIMIET_RE = /\b(usage limits?|rate limit|quota exceeded|limit reached|reached your .* limit|daglimiet bereikt|limiet bereikt)\b/i;
const OORDEEL_RE = /^\s*(?:\*\*)?(GOED|AANPASSEN)\b/im;
const ONDERTEKENING_RE = /\b(?:door|review(?:\s+door)?|van|—|-)\s*`?([a-z][a-z0-9-]{1,29})`?/i;

/** Herkent limietmeldingen van online reviewers (bv. Codex usage limits); die tellen nooit als review. */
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

function isBotLogin(login) {
  const l = String(login || '').toLowerCase();
  return !l || l.endsWith('[bot]') || l.includes('coderabbit') || l.includes('github-actions');
}

/**
 * Bepaalt of een open PR al een echte, onafhankelijke review heeft op de laatste commit.
 * - Limietmeldingen tellen nooit als review.
 * - Zelf-review door dezelfde AI-familie telt nooit als onafhankelijke review.
 * - Verouderde reviews (vóór de laatste commit) tellen niet mee.
 */
export function heeftOnafhankelijkeReview(pr, reviews = [], comments = []) {
  const bouwer = pr.bouwer || bouwerVanBranch(pr.headRef || pr.head?.ref);
  const bouwerFam = bouwer ? familie(bouwer) : '';
  const headSha = String(pr.headSha || pr.head?.sha || '').trim();
  const headDatumMs = pr.headCommitDate ? Date.parse(pr.headCommitDate) : NaN;

  const isActueel = (item) => {
    if (headSha && item.commitId && item.commitId === headSha) return true;
    if (headSha && typeof item.body === 'string' && item.body.includes(headSha.slice(0, 7))) return true;
    if (Number.isFinite(headDatumMs) && item.createdAt) {
      const t = Date.parse(item.createdAt);
      if (Number.isFinite(t)) return t >= headDatumMs;
    }
    return !headSha && !Number.isFinite(headDatumMs);
  };

  for (const r of reviews || []) {
    if (!r || isBotLogin(r.author || r.user?.login)) continue;
    if (isLimietMelding(r.body)) continue;
    if (!isActueel(r)) continue;
    const state = String(r.state || '').toUpperCase();
    if (state !== 'APPROVED' && state !== 'CHANGES_REQUESTED') continue;
    const reviewerNaam = r.reviewer || (typeof r.body === 'string' && r.body.match(ONDERTEKENING_RE)?.[1]) || '';
    if (reviewerNaam && bouwerFam && familie(reviewerNaam) === bouwerFam) continue;
    return true;
  }

  for (const c of comments || []) {
    if (!c || typeof c.body !== 'string') continue;
    if (isLimietMelding(c.body)) continue;
    if (!OORDEEL_RE.test(c.body)) continue;
    if (!isActueel(c)) continue;
    const reviewerNaam = c.reviewer || c.body.match(ONDERTEKENING_RE)?.[1] || '';
    if (!reviewerNaam) continue;
    if (bouwerFam && familie(reviewerNaam) === bouwerFam) continue;
    return true;
  }

  return false;
}

/**
 * Kiest hoogstens één open, niet-draft PR die nog geen onafhankelijke review op de laatste commit heeft.
 * - Nooit eigen PR of PR van dezelfde AI-familie.
 * - Eén nakijker per PR via claim-ref; een nakijker-claim die >= 2 uur stil is komt vanzelf vrij.
 */
export function kiesOpenPrVoorNakijken({
  naam,
  prs = [],
  actieveClaims = new Map(),
  nuMs = Date.now(),
  vervalMs = NAKIJK_VERVAL_MS,
}) {
  const eigenFam = familie(naam);
  for (const pr of prs) {
    if (!pr || pr.draft || pr.isDraft) continue;
    const headRef = pr.headRef || pr.head?.ref || '';
    const bouwer = pr.bouwer || bouwerVanBranch(headRef);
    if (bouwer && familie(bouwer) === eigenFam) continue;
    if (heeftOnafhankelijkeReview(pr, pr.reviews, pr.comments)) continue;

    const claim = actieveClaims instanceof Map ? actieveClaims.get(pr.number) : actieveClaims?.[pr.number];
    let overgenomenVan = null;
    if (claim && claim.wie) {
      const leeftijdMs = nuMs - Number(claim.sindsMs || 0);
      if (leeftijdMs < vervalMs && familie(claim.wie) !== eigenFam) continue;
      if (leeftijdMs >= vervalMs) overgenomenVan = claim.wie;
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
  return `NAKIJKEN PR #${keuze.number}${overname}: ${keuze.title} (gebouwd door ${keuze.bouwer}, head ${keuze.headSha.slice(0, 8)})\nhttps://github.com/${repo}/pull/${keuze.number}\nBouw niets en merge niets automatisch. Controleer de laatste commit en tests, en zet GOED of AANPASSEN met bestand, regel en bewijs, ondertekend met '${naam}'.`;
}
