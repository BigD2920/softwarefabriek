#!/usr/bin/env node
// Geeft taken vrij van een AI die zonder verbruik zit, zodat een andere AI ze kan nemen.
// Iemand meldt de limiet als reactie op de startissue:  limiet: <naam> tot 2026-12-30T05:04Z
// Eerder terug:  limiet: <naam> voorbij
// Gebruik: node scripts/ai-overdracht.mjs [--dry-run]
import { pathToFileURL } from "node:url";

export const START_ISSUE = 357;
const MERK = "<!-- ai-overdracht -->"; // herkent de eigen reactie, los van de woorden erin
const VERTROUWD = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

// De repo is openbaar: een reactie van een onbekende mag geen taken vrijgeven.
const vertrouwd = c => VERTROUWD.has(c?.author_association) || c?.user?.login === "github-actions[bot]";
const opTijd = comments => comments.filter(vertrouwd).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

/** Wie zit nu zonder verbruik? Map van naam naar { tot, gemeld }; de laatste melding per AI telt. */
export function limieten(comments, now = Date.now()) {
  const uit = new Map();
  for (const c of opTijd(comments)) {
    for (const [, naam, rest] of String(c.body).matchAll(/^\s*limiet:\s*([\w.-]+)\s+(.+?)\s*$/gim)) {
      const id = naam.toLowerCase();
      if (/^voorbij\b/i.test(rest)) { uit.delete(id); continue; }
      const tot = Date.parse((rest.match(/^tot\s+(\S+)/i) || [])[1]);
      if (Number.isFinite(tot)) uit.set(id, { tot, gemeld: Date.parse(c.created_at) });
    }
  }
  for (const [id, l] of uit) if (l.tot <= now) uit.delete(id);
  return uit;
}

/** Wie houdt deze taak bezet? De laatste regel `bezig:` of `vrij` telt. */
export function bezetDoor(comments) {
  let houder = null;
  for (const c of opTijd(comments)) {
    const tekst = String(c.body);
    const bezig = !tekst.includes(MERK) && tekst.match(/^\s*bezig:\s*([\w.-]+)/im);
    if (bezig) houder = { naam: bezig[1].toLowerCase(), sinds: Date.parse(c.created_at) };
    else if (tekst.includes(MERK) || /^[\s*]*vrij\b/im.test(tekst)) houder = null;
  }
  return houder;
}

/** De tekst om de taak vrij te geven, of null. Wie zich na de limietmelding nog meldde, werkt blijkbaar weer. */
export function overdrachtTekst(issue, comments, limiet) {
  const houder = bezetDoor(comments);
  const l = houder && limiet.get(houder.naam);
  if (!l || houder.sinds > l.gemeld) return null;
  const tot = new Date(l.tot).toLocaleString("nl-BE", { timeZone: "Europe/Brussels", dateStyle: "long", timeStyle: "short" });
  return [
    MERK,
    `**Vrij om over te nemen: #${issue.number}.** \`${houder.naam}\` zit zonder verbruik tot ${tot} (Belgische tijd).`,
    `Neem je deze taak, zet dan \`bezig: <jouw naam>\`. Staat er al een PR of branch, bouw daarop verder en begin niet opnieuw.`,
  ].join("\n\n");
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const repo = process.env.GITHUB_REPOSITORY || "BigD2920/the-council";
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error("GH_TOKEN ontbreekt.");
  const call = async (pad, body) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${pad}`, {
      method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status} voor ${pad}`);
    return res.json();
  };
  const alles = async pad => {
    const uit = [];
    for (let page = 1; ; page++) {
      const deel = await call(`${pad}${pad.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
      uit.push(...deel);
      if (deel.length < 100) return uit;
    }
  };

  const limiet = limieten(await alles(`/issues/${START_ISSUE}/comments`));
  if (!limiet.size) { console.log("Geen AI zonder verbruik gemeld."); return; }
  for (const [naam, l] of limiet) console.log(`${naam}: geen verbruik tot ${new Date(l.tot).toISOString()}`);

  for (const issue of (await alles("/issues?state=open&labels=ai-task")).filter(i => !i.pull_request && i.comments)) {
    const tekst = overdrachtTekst(issue, await alles(`/issues/${issue.number}/comments`), limiet);
    if (!tekst) continue;
    if (!dryRun) await call(`/issues/${issue.number}/comments`, { body: tekst });
    console.log(`#${issue.number} vrijgegeven${dryRun ? " (proef)" : ""}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(String(err?.message ?? err)); process.exit(1); });
}
