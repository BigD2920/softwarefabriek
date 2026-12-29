// Takenbord met kolommen (verbeterplan 3): groepeert taken per status in
// kanban-achtige kolommen en berekent een samenvatting per kolom. Puur
// (geen DOM), zodat UI en tests hetzelfde gebruiken.

const COLUMN_ORDER = ["nieuw", "goedgekeurd", "bezig", "plannen", "wacht", "klaar", "fout", "gestopt", "overdracht"];

function stateOf(task) {
  return String(task?.state || task?.status || "nieuw").trim();
}

/**
 * Groepeert taken per status in bord-kolommen.
 * Retourneert { columns: [{ label, count, key, tasks[] }] }.
 */
export function boardSummary(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const byState = {};
  for (const t of list) {
    const s = stateOf(t);
    if (!byState[s]) byState[s] = [];
    byState[s].push(t);
  }
  const columns = COLUMN_ORDER.filter(key => byState[key] && byState[key].length > 0).map(key => ({
    key,
    label: key.charAt(0).toUpperCase() + key.slice(1),
    count: byState[key].length,
    tasks: byState[key],
  }));
  // Voeg lege kolommen toe voor consistente weergave
  for (const key of COLUMN_ORDER) {
    if (!columns.find(c => c.key === key)) {
      columns.push({ key, label: key.charAt(0).toUpperCase() + key.slice(1), count: 0, tasks: [] });
    }
  }
  return { columns };
}

/**
 * Berekent hoeveel taken in een specifieke kolom/status zitten.
 */
export function countByState(tasks, state) {
  const list = Array.isArray(tasks) ? tasks : [];
  return list.filter(t => stateOf(t) === state).length;
}

/**
 * Berekent het totale aantal taken.
 */
export function totalTasks(tasks) {
  return Array.isArray(tasks) ? tasks.length : 0;
}

/**
 * Filtert taken op een of meer statussen.
 * @param {Array} tasks - lijst van taken
 * @param {string[]|string} states - status of array van statussen
 * @returns {Array} gefilterde taken
 */
export function filterByState(tasks, states) {
  const list = Array.isArray(tasks) ? tasks : [];
  const wanted = Array.isArray(states) ? states : [String(states)];
  const set = new Set(wanted.map(String));
  return list.filter(t => set.has(stateOf(t)));
}

/**
 * Filtert taken op eigenaar/rol.
 * @param {Array} tasks - lijst van taken
 * @param {string} owner - eigenaar/rol
 * @returns {Array} gefilterde taken
 */
export function filterByOwner(tasks, owner) {
  const list = Array.isArray(tasks) ? tasks : [];
  const wanted = String(owner ?? "").trim();
  if (!wanted) return list;
  return list.filter(t => {
    const o = String(t?.owner || t?.role || "").trim();
    return o === wanted;
  });
}

/**
 * Filtert taken op track/spoor.
 * @param {Array} tasks - lijst van taken
 * @param {string} track - tracknaam
 * @returns {Array} gefilterde taken
 */
export function filterByTrack(tasks, track) {
  const list = Array.isArray(tasks) ? tasks : [];
  const wanted = String(track ?? "").trim();
  if (!wanted) return list;
  return list.filter(t => String(t?.track || "").trim() === wanted);
}

/**
 * Sorteert taken op het gegeven criterium.
 * @param {Array} tasks - lijst van taken
 * @param {string} sortBy - "state" | "owner" | "updatedAt" | "track" | "tekst"
 * @param {string} order - "asc" | "desc"
 * @returns {Array} gesorteerde taken (nieuwe array, origineel ongewijzigd)
 */
export function sortTasks(tasks, sortBy = "updatedAt", order = "desc") {
  const list = [...(Array.isArray(tasks) ? tasks : [])];
  const dir = order === "asc" ? 1 : -1;
  list.sort((a, b) => {
    let va, vb;
    switch (sortBy) {
      case "state":
        va = stateOf(a); vb = stateOf(b); break;
      case "owner":
        va = String(a?.owner || a?.role || "").trim(); vb = String(b?.owner || b?.role || "").trim(); break;
      case "track":
        va = String(a?.track || "").trim(); vb = String(b?.track || "").trim(); break;
      case "tekst":
        va = String(a?.text || a?.title || "").trim(); vb = String(b?.text || b?.title || "").trim(); break;
      case "updatedAt":
      default:
        va = a?.updatedAt || a?.at || 0; vb = b?.updatedAt || b?.at || 0; break;
    }
    if (va < vb) return -1 * dir;
    if (va > vb) return 1 * dir;
    return 0;
  });
  return list;
}

/**
 * Past filters en sortering tegelijk toe op taken.
 * @param {Array} tasks - lijst van taken
 * @param {object} opts - { states?, owner?, track?, sortBy?, order? }
 * @returns {Array} gefilterde en gesorteerde taken
 */
export function applyFiltersAndSort(tasks, opts = {}) {
  let result = sortTasks(tasks, opts.sortBy, opts.order);
  if (opts.states) result = filterByState(result, opts.states);
  if (opts.owner) result = filterByOwner(result, opts.owner);
  if (opts.track) result = filterByTrack(result, opts.track);
  return result;
}
