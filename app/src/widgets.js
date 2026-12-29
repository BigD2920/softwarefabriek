// Startscherm-widgets (verbeterplan 1): losse kaarten die op het startscherm
// kunnen worden geplaatst. Elke widget is puur (geen DOM): zij genereren HTML
// en krijgen data + esc-functie mee. De eigenaar kiest welke widgets tonen.

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function truncate(value, max) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  return s.length <= max ? s : s.slice(0, max) + "…";
}

/**
 * Widget: sneltoegang — directe knoppen voor veelgebruikte acties.
 * @param {object} params
 * @param {Array} params.actions - array van {label, href, icon, title}
 * @param {Function} [params.esc] - escape-functie
 */
export function sneltoegangWidget(params = {}, esc = PLAIN_ESC) {
  const { actions = [] } = params;
  const btns = actions.slice(0, 6).map(a => {
    const label = truncate(a.label || "", 20);
    const title = a.title ? ` title="${esc(a.title)}"` : "";
    return `<button data-widget-action="${esc(a.id || a.label)}"${title} style="margin:2px 4px 4px 0;padding:6px 10px;border-radius:6px;border:1px solid var(--line);background:var(--panel-2);cursor:pointer"><span aria-hidden="true">${esc(a.icon || "▶")}</span> ${esc(label)}</button>`;
  }).join("");
  return `<div class="widget widget-sneltoegang" style="margin:8px 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
<p style="margin:0 0 8px;font-weight:700">⚡ Sneltoegang</p>
<div style="display:flex;flex-wrap:wrap;gap:4px">${btns}</div>
</div>`;
}

/**
 * Widget: recente taken — laatst bijgewerkte taken uit de takenrij.
 * @param {object} params
 * @param {Array} params.tasks - taken gesorteerd op bijgewerkt
 * @param {number} [params.limit] - max aantal taken
 * @param {Function} [params.esc] - escape-functie
 */
export function recenteTakenWidget(params = {}, esc = PLAIN_ESC) {
  const { tasks = [], limit = 5 } = params;
  const list = Array.isArray(tasks) ? tasks : [];
  const recent = list.slice(0, limit);
  if (recent.length === 0) {
    return `<div class="widget widget-recente" style="margin:8px 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
<p style="margin:0 0 8px;font-weight:700">📋 Recente taken</p>
<p class="obs-muted" style="margin:0">Geen recente taken.</p>
</div>`;
  }
  const rows = recent.map(t => {
    const state = String(t?.state || t?.status || "nieuw").trim();
    const label = truncate(t?.text || t?.title || "", 50);
    const at = t?.at || "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--line)">
<span title="${esc(label)}">${esc(label)}</span>
<span class="obs-muted" style="font-size:0.78rem">${state}</span>
</div>`;
  }).join("");
  return `<div class="widget widget-recente" style="margin:8px 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
<p style="margin:0 0 8px;font-weight:700">📋 Recente taken</p>
${rows}
</div>`;
}

/**
 * Widget: aanstaande deadlines — taken met een datum in de nabije toekomst.
 * @param {object} params
 * @param {Array} params.tasks - taken met deadline-veld
 * @param {number} [params.limit] - max aantal deadlines
 * @param {Function} [params.esc] - escape-functie
 */
export function deadlinesWidget(params = {}, esc = PLAIN_ESC) {
  const { tasks = [], limit = 5 } = params;
  const list = Array.isArray(tasks) ? tasks : [];
  const upcoming = list.filter(t => t?.deadline || t?.dueDate || t?.deadlineAt).slice(0, limit);
  if (upcoming.length === 0) {
    return `<div class="widget widget-deadlines" style="margin:8px 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
<p style="margin:0 0 8px;font-weight:700">📅 Aanstaande deadlines</p>
<p class="obs-muted" style="margin:0">Geen aanstaande deadlines.</p>
</div>`;
  }
  const rows = upcoming.map(t => {
    const label = truncate(t?.text || t?.title || "", 45);
    const deadline = t?.deadline || t?.dueDate || t?.deadlineAt || "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--line)">
<span title="${esc(label)}">${esc(label)}</span>
<span class="obs-muted" style="font-size:0.78rem">${esc(deadline)}</span>
</div>`;
  }).join("");
  return `<div class="widget widget-deadlines" style="margin:8px 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
<p style="margin:0 0 8px;font-weight:700">📅 Aanstaande deadlines</p>
${rows}
</div>`;
}

/**
 * Bepaalt welke widgets getoond moeten worden op basis van instellingen.
 * @param {object} params
 * @param {Array} params.enabledWidgets - lijst met widget-ids
 * @returns {Array} array van widget-ids die getoond moeten worden
 */
export function enabledWidgets(params = {}) {
  const { enabledWidgets = ["sneltoegang", "recente", "deadlines"] } = params;
  const all = ["sneltoegang", "recente", "deadlines"];
  return Array.isArray(enabledWidgets) ? enabledWidgets.filter(w => all.includes(w)) : all;
}

/**
 * Standaard widget-voorkeuren voor een nieuw profiel.
 */
export const DEFAULT_WIDGET_PREFERENCES = ["sneltoegang", "recente", "deadlines"];

/**
 * Normaliseert widget-voorkeuren: alleen bekende ids, in de gegeven volgorde,
 * met standaardvulling als de lijst leeg is.
 * @param {Array|undefined|null} prefs - lijst van widget-ids
 * @returns {Array} geldige widget-ids in volgorde
 */
export function widgetPreferences(prefs = null) {
  const all = new Set(["sneltoegang", "recente", "deadlines"]);
  const list = Array.isArray(prefs) ? prefs : [];
  const seen = new Set();
  const result = [];
  for (const id of list) {
    if (all.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result.length ? result : DEFAULT_WIDGET_PREFERENCES.slice();
}

/**
 * Rendert de ingeschakelde widgets in de gekozen volgorde met echte data.
 * @param {Array} widgetIds - lijst van widget-ids (volgorde bepalend)
 * @param {object} data - app-data (bevat taken enz.)
 * @param {Function} [esc] - escape-functie
 * @returns {string} HTML met alle widgets
 */
export function renderWidgets(widgetIds = DEFAULT_WIDGET_PREFERENCES, data = {}, esc = PLAIN_ESC) {
  const ids = widgetPreferences(widgetIds);
  const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
  const html = [];
  for (const id of ids) {
    switch (id) {
      case "sneltoegang":
        html.push(sneltoegangWidget({
          actions: [
            { id: "chat", label: "Chat", icon: "💬", title: "Open de chat" },
            { id: "raads", label: "Raadsleden", icon: "👥", title: "Bekijk de raad" },
            { id: "verbeteren", label: "Zelf verbeteren", icon: "⟳", title: "Start een verbetercyclus" },
            { id: "overzicht", label: "Overzicht", icon: "📊", title: "Bekijk het overzicht" },
          ],
        }, esc));
        break;
      case "recente":
        html.push(recenteTakenWidget({ tasks, limit: 5 }, esc));
        break;
      case "deadlines":
        html.push(deadlinesWidget({ tasks, limit: 5 }, esc));
        break;
    }
  }
  return html.join("");
}

/**
 * Bepaalt welke widgets getoond moeten worden op basis van de app-data
 * (preferences.widgetPreferences of standaard).
 * @param {object} data - app-data
 * @returns {Array} widget-ids in volgorde
 */
export function activeWidgetIds(data = {}) {
  return widgetPreferences(data?.preferences?.widgetPreferences);
}
