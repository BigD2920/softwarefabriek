// Mijn apps - launcher dashboard (issue #472, Launcher L3)
// Toont app-tegels met pictogram, naam en teller; laatst gebruikt bovenaan.
// Apps die nog niet klaar zijn (klaar: false) worden grijs getoond.
import { entryLabel } from "./specialist-teams.js";

export function mijnAppsView(data, esc) {
  const apps = (Array.isArray(data.apps) ? data.apps : []).slice();
  const now = Date.now();
  apps.sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));

  const wachtOpJou = apps.filter(a => a.klaar === false).slice(0, 3);
  const wachtRegel = wachtOpJou.length
    ? `Wacht op jou: ${wachtOpJou.map(a => esc(a.naam)).join(" · ")}`
    : "Wacht op jou: alles is klaar.";

  const tiles = apps.map(a => {
    const klaar = a.klaar !== false;
    const teller = (a.builds && a.builds.length) || 0;
    const pic = a.pictogram ? `apps/${a.map}/${a.pictogram}` : "";
    return `
<article class="mijn-tile ${klaar ? "" : "mijn-grijs"}" data-mijn-app="${esc(a.id)}">
  <div class="mijn-head">
    ${pic ? `<img src="${esc(pic)}" class="mijn-pic" alt="">` : `<span class="mijn-pic mijn-pic-leeg">?</span>`}
    <div class="mijn-info">
      <div class="mijn-naam">${esc(a.naam)}${klaar ? "" : ` <span class="mijn-status">nog niet klaar</span>`}</div>
      <div class="mijn-teller">${teller} versie${teller !== 1 ? "s" : ""}</div>
    </div>
  </div>
  <p class="mijn-desc">${esc(a.description || "")}</p>
  <div class="mijn-voertuig">${a.toestellen ? a.toestellen.join(" · ") : ""}</div>
</article>`;
  }).join("");

  return `
<div class="intro"><div><h2>Mijn apps</h2><p>Je apps en studio-projecten op één scherm. Tik een tegel om te openen.</p></div><div class="mijn-wacht">${esc(wachtRegel)}</div></div>
<div class="mijn-grid">${tiles ? tiles : '<p class="mijn-leeg">Nog geen apps toegevoegd.</p>'}</div>
`;
}

export function bindMijnApps({ getData, save, addLog, esc, rerender }) {
  const $ = s => document.querySelector(s);
  const resolveInvoke = async () => {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke;
  };

  const openApp = async (appId) => {
    const data = getData();
    const app = data.apps.find(a => a.id === appId);
    if (!app) return;
    app.lastUsed = Date.now();
    save();
    addLog("App geopend: " + app.naam);
    const inv = await resolveInvoke();
    try {
      await inv("open_project_window", { title: app.naam, url: app.start || "apps/" + app.map + "/" + (app.start || "index.html") });
    } catch {
      // open_project_window faalt buiten Tauri; negeer stil
    }
  };

  document.querySelectorAll("[data-mijn-app]").forEach(b => {
    b.onclick = () => openApp(b.dataset.mijnApp);
    b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openApp(b.dataset.mijnApp); } };
    b.setAttribute("tabindex", "0");
    b.setAttribute("role", "button");
    b.setAttribute("aria-label", "Open app " + b.querySelector(".mijn-naam").textContent);
  });
}
