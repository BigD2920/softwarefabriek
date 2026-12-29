// Fleet board UI — teamweergave (roadmap stap 8, Buffy-deel).
// Puur (geen IO): per lopende taak het team (Voorzitter, Criticus, Verkenner,
// Bouwer, Tester) met icoon, status in gewone woorden, laatste stap.

export const TEAM_ROLES = Object.freeze([
  { id: "voorzitter", label: "Voorzitter", icon: "👑" },
  { id: "criticus", label: "Criticus", icon: "🔍" },
  { id: "verkenner", label: "Verkenner", icon: "🧭" },
  { id: "bouwer", label: "Bouwer", icon: "🛠️" },
  { id: "tester", label: "Tester", icon: "🧪" },
]);

const PLAIN_STATUS = {
  idle: "Wacht",
  running: "Bezig",
  done: "Klaar",
  failed: "Mislukt",
  blocked: "Geblokkeerd",
  waiting: "Wacht op jou",
};

export function statusInPlainWords(status) {
  const s = String(status || "").toLowerCase().trim();
  if (PLAIN_STATUS[s]) return PLAIN_STATUS[s];
  if (s.includes("run") || s.includes("bezig")) return "Bezig";
  if (s.includes("done") || s.includes("klaar")) return "Klaar";
  if (s.includes("fail") || s.includes("mislukt")) return "Mislukt";
  if (s.includes("block") || s.includes("geblok")) return "Geblokkeerd";
  if (s.includes("wait")) return "Wacht";
  return "Onbekend";
}

export function teamView(task) {
  const t = task || {};
  const team = (t.team && typeof t.team === "object") ? t.team : {};
  return TEAM_ROLES.map(r => {
    const member = team[r.id] || {};
    return {
      role: r.label,
      icon: r.icon,
      id: r.id,
      status: statusInPlainWords(member.status),
      lastStep: member.lastStep != null ? String(member.lastStep) : null,
      member: member.name || member.id || null,
    };
  });
}

export function teamSummary(task) {
  const view = teamView(task);
  const active = view.filter(v => v.status === "Bezig").length;
  const done = view.filter(v => v.status === "Klaar").length;
  return { total: view.length, active, done, members: view };
}

export function whoIsBusy(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const active = list.filter(t => !["klaar", "fout", "gestopt", "overdracht"].includes(String(t?.state || "").toLowerCase()));
  if (!active.length) return "Niemand bezig";
  const agents = [...new Set(active.map(t => t?.agent).filter(Boolean))];
  if (agents.length) return agents.join(", ");
  return `${active.length} taak bezig`;
}

/**
 * Overzicht van één raadslid: welke taken het lid heeft, hoe druk is het,
 * en wat de huidige status is.
 * @param {string} memberId - rol-id (bijv. "bouwer", "tester")
 * @param {Array} tasks - lijst van taken, elk met optioneel `agent` of `owner`
 * @returns {object} { id, label, icon, total, active, done, waiting, tasks[], status }
 */
export function memberOverview(memberId, tasks) {
  const role = TEAM_ROLES.find(r => r.id === memberId);
  const list = Array.isArray(tasks) ? tasks : [];
  const memberTasks = list.filter(t => {
    const a = String(t?.agent || t?.owner || "").toLowerCase().trim();
    return a === memberId || a === role?.label.toLowerCase();
  });
  const states = {};
  for (const t of memberTasks) {
    const s = String(t?.state || t?.status || "nieuw").toLowerCase().trim();
    states[s] = (states[s] || 0) + 1;
  }
  const active = ["bezig", "plannen", "overdracht"].some(s => states[s]);
  const status = active ? "Bezig"
    : states.klaar > 0 ? "Klaar"
    : states.fout > 0 ? "Mislukt"
    : memberTasks.length > 0 ? "Wacht"
    : "Inactief";
  return {
    id: memberId,
    label: role ? role.label : memberId,
    icon: role ? role.icon : "?",
    total: memberTasks.length,
    active: states.bezig || 0,
    done: states.klaar || 0,
    waiting: states.wacht || 0,
    tasks: memberTasks,
    status,
  };
}

/**
 * Overzicht van alle raadsleden: per rol het aantal taken, status en
 * of het lid beschikbaar is voor nieuwe taken.
 * @param {Array} tasks - lijst van taken
 * @returns {Array} overzicht per rol, gesorteerd op beschikbaarheid (inactief eerst)
 */
export function teamMembersOverview(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const overview = TEAM_ROLES.map(r => memberOverview(r.id, list));
  // Inactieve leden eerst (beschikbaar voor nieuwe taken), dan actieve
  overview.sort((a, b) => {
    if (a.status === b.status) return b.total - a.total;
    const rank = s => s === "Inactief" ? 0 : s === "Wacht" ? 1 : s === "Klaar" ? 2 : 3;
    return rank(a.status) - rank(b.status);
  });
  return overview;
}