// All-20 Council Improvement Board & Zelf-verbetercyclus (Phase 8):
// Gebruikt UITSLUITEND geanonimiseerde lokale statistieken (nooit profiel, geheimen of ruwe privéchats).
// Leden doen onafhankelijk verbetervoorstellen, een criticus beoordeelt en bewaart minderheidsstandpunten,
// en alle voorstellen komen op het Improvement Board ter beslissing van de eigenaar (Goedkeuren/Afwijzen/Uitstellen).
import { ensureCouncilPrefs, roundMembers, memberLabel, clip, memberKey } from "./council-round.js";
import { ensureBenchmarks } from "./benchmarks.js";
import { analyzeConcentration } from "./roster-policy.js";
import { rememberRejected, splitRepeats } from "./rejected-ideas.js";

export function buildAnonymizedTelemetry(data) {
  const prefs = ensureCouncilPrefs(data);
  const benchmarks = ensureBenchmarks(data);
  const conc = analyzeConcentration(data.seats || [], data.candidates || []);
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const totalCalls = metrics.length;
  const failedCalls = metrics.filter(m => !m.ok).length;
  const avgMs = totalCalls ? Math.round(metrics.reduce((s, m) => s + (Number(m.ms) || 0), 0) / totalCalls) : 0;
  const resting = Object.entries(prefs.health || {})
    .filter(([, h]) => (h?.until || 0) > Date.now())
    .map(([k, h]) => `${k} (fouten: ${h.fails || 1})`);

  return {
    councilSeatsAssigned: conc.totalAssigned,
    seatsByBloc: conc.byBloc,
    usSeats: conc.usCount,
    israelSeats: conc.israelCount,
    russiaSeats: conc.russiaCount,
    activeFreeMembers: prefs.councilMembers.length,
    benchSize: prefs.bench.length,
    measuredBenchmarksCount: Object.keys(benchmarks).length,
    totalRecordedCalls: totalCalls,
    failedRecordedCalls: failedCalls,
    avgLatencyMs: avgMs,
    restingModels: resting,
    openProposalsCount: (data.proposals || []).filter(p => p.status === "Nieuw").length,
    deferredProposalsCount: (data.proposals || []).filter(p => p.status === "Uitgesteld").length,
  };
}

export function parseImprovementProposal(rawText, authorLabel) {
  const text = String(rawText || "").trim();
  if (!text) return null;
  const grab = key => {
    const m = text.match(new RegExp(`(?:^|\\n)\\s*(?:\\*\\*)?${key}(?:\\*\\*)?\\s*[:\\-]\\s*(.+)`, "i"));
    return m ? m[1].trim() : "";
  };
  const title = grab("Titel") || clip(text.split("\n")[0].replace(/^[#*\-\s]+/, ""), 90) || "Verbetervoorstel van de raad";
  const category = grab("Categorie") || "Algemeen";
  const impact = grab("Impact") || grab("Oplossing") || clip(text, 280);
  const risk = grab("Risico") || "Laag (alleen na review en tests)";
  const rollback = grab("Rollback") || "Wijziging terugdraaien via git revert of vorige instelling herstellen.";
  return {
    id: "imp-" + Math.random().toString(36).slice(2, 10),
    type: "improvement",
    title: clip(title, 110),
    category: clip(category, 40),
    detail: clip(`${impact}\nRisico: ${risk} · Kosten: €0 · Rollback: ${rollback}`, 900),
    risk: clip(risk, 200),
    cost: "€0",
    rollback: clip(rollback, 240),
    source: `Improvement Cycle · ${authorLabel}`,
    status: "Nieuw",
    createdAt: new Date().toISOString(),
  };
}

export const MAX_PROPOSALS_PER_ROUND = 3;

export function capRoundProposals(proposals, max = MAX_PROPOSALS_PER_ROUND) {
  const list = Array.isArray(proposals) ? proposals : [];
  const limit = Number.isInteger(max) && max >= 0 ? max : MAX_PROPOSALS_PER_ROUND;
  return {
    shown: list.slice(0, limit),
    overflow: list.slice(limit),
  };
}

export async function runImprovementCycle({ data, keys = {}, claudeAvailable = false, ask, onProgress = () => {}, maxProposals = MAX_PROPOSALS_PER_ROUND }) {
  const telemetry = buildAnonymizedTelemetry(data);
  const { members, claudeChair, benchPool } = roundMembers(data, { keys, claudeAvailable });
  const participants = members.length ? members.slice(0, 6) : (claudeChair ? [claudeChair] : []);
  if (!participants.length) {
    throw new Error("Geen verbonden raadsleden beschikbaar voor een verbetercyclus. Koppel eerst minstens één gratis AI of Claude Code.");
  }

  const telemetryText = JSON.stringify(telemetry, null, 2);
  const rejected = rememberRejected(data);
  const rejectedText = rejected.length
    ? "\n\nDeze ideeën wees de eigenaar al af. Stel ze niet opnieuw voor, ook niet in andere woorden:\n" +
      rejected.slice(0, 20).map(r => `- ${clip(r.title, 110)}${r.reason ? ` (reden: ${clip(r.reason, 80)})` : ""}`).join("\n")
    : "";
  const prompt =
    "Je neemt deel aan de periodieke zelf-verbetercyclus van The Council. " +
    "Je krijgt uitsluitend geanonimiseerde operationele statistieken (geen privégegevens). " +
    "Stel EÉN concrete, haalbare verbetering voor (budget €0, behoud 5/5/5/5-regioverdeling en expliciete gebruikersgoedkeuring). " +
    "Gebruik exact dit formaat:\nTitel: ...\nCategorie: (Routing / Benchmarks / UX / Privacy / Betrouwbaarheid)\nImpact: ...\nRisico: ...\nRollback: ...\n\nStatistieken:\n" +
    telemetryText + rejectedText;

  onProgress(`Verbetercyclus: ${participants.length} raadsleden stellen onafhankelijk verbeteringen voor…`);
  const parsedAll = [];

  for (const m of participants) {
    try {
      const out = await ask(m, [
        { role: "system", content: "Je bent lid van de Council Improvement Board. Geef één concreet, toetsbaar verbetervoorstel in het Nederlands." },
        { role: "user", content: prompt },
      ]);
      const parsed = parseImprovementProposal(out, memberLabel(m));
      if (parsed) {
        parsedAll.push({ parsed, raw: `[${memberLabel(m)}]\n${clip(out, 900)}` });
      }
    } catch { /* individuele fout blokkeert cyclus niet */ }
  }

  if (!parsedAll.length) {
    throw new Error("Geen enkel raadslid kon een verbetervoorstel genereren.");
  }
  // Een model kan de lijst hierboven negeren; daarom beslist gewone code wat er op het bord komt.
  const { fresh, repeats } = splitRepeats(parsedAll.map(x => x.parsed), rejected);
  const { shown: proposals, overflow: extraProposals } = capRoundProposals(fresh, maxProposals);
  const rawOutputs = parsedAll.filter(x => fresh.includes(x.parsed)).map(x => x.raw);

  // Kritiekronde door onafhankelijk lid (bewaart minderheidsstandpunten)
  let critique = "";
  const critKey = m => (m.kind === "cli" ? `cli|${m.tool}` : memberKey(m));
  const authorKeys = new Set(participants.map(critKey));
  const criticPool = [...members, ...(Array.isArray(benchPool) ? benchPool : []), ...(claudeChair ? [claudeChair] : [])];
  const independentCritic = criticPool.find(p => !authorKeys.has(critKey(p)));
  const critic = independentCritic || participants.find(p => p.kind === "cloud") || participants[0];
  const criticIsIndependent = !!independentCritic;
  if (fresh.length >= 2 && critic) {
    onProgress("Onafhankelijke kritiek op verbetervoorstellen…");
    try {
      critique = String(await ask(critic, [
        { role: "system", content: "Je bent de kritische reviewer van de Improvement Board. Wijs risico's, duplicaten en waardevolle minderheidsstandpunten aan in max. 6 korte punten." },
        { role: "user", content: rawOutputs.join("\n\n") },
      ]) || "").trim();
    } catch { /* kritiek is optioneel bij rate-limit */ }
  }

  if (critique) {
    for (const p of proposals) p.critique = clip(critique, 600);
    for (const p of extraProposals) p.critique = clip(critique, 600);
  }
  return { proposals, extraProposals, critique, telemetry, participantCount: participants.length, criticIsIndependent, repeatedCount: repeats.length };
}

export function formatProposalHandoffBrief(proposal) {
  return [
    `## Voorstel: ${proposal.title}`,
    `- Bron: ${proposal.source || "The Council"}`,
    `- Status: ${proposal.status}`,
    `- Kostenimpact: ${proposal.cost || "€0"}`,
    `- Details:\n${proposal.detail || ""}`,
    proposal.critique ? `- Kritiek & minderheidsstandpunt:\n${proposal.critique}` : "",
    `- Rollback: ${proposal.rollback || "Revert commit/PR"}`,
    `- Veiligheidsregel: Werk op een aparte branch, open een PR met testbewijs; merge en release blijven bij de eigenaar.`,
  ].filter(Boolean).join("\n");
}
