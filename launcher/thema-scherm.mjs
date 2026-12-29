import { STANDAARD_THEMA, THEMAS, THEMA_SLEUTEL, leesThemaId, pasThemaToe, themaVan } from "./themas.mjs";

function maakEl(doc, soort, klas, tekst) {
  const el = doc.createElement(soort);
  if (klas) el.className = klas;
  if (tekst !== undefined) el.textContent = tekst;
  return el;
}

export function koppelThemaKiezer({ doc = globalThis.document, opslag = globalThis.localStorage, venster = globalThis.window } = {}) {
  if (!doc) return null;
  let gekozenId = STANDAARD_THEMA;
  try {
    gekozenId = leesThemaId(opslag?.getItem(THEMA_SLEUTEL));
  } catch {
    gekozenId = STANDAARD_THEMA;
  }

  const balk = doc.getElementById("themabalk");
  const lijst = doc.getElementById("themalijst");
  const status = doc.getElementById("themastatus");
  const knop = doc.getElementById("themaknop");

  function statusTekst(thema, voorbeeld) {
    return voorbeeld
      ? `Voorbeeld: ${thema.naam} — ${thema.description} (klik om te kiezen)`
      : `Actief: ${thema.naam} — ${thema.description}`;
  }

  function werkKnoppenBij(actiefId, voorbeeldId = null) {
    const huidig = themaVan(actiefId);
    if (knop) {
      const stip = knop.querySelector?.(".themastip");
      const label = knop.querySelector?.(".themaknop-tekst");
      if (label) label.textContent = `Thema: ${huidig.naam}`;
      else knop.textContent = `Thema: ${huidig.naam}`;
      if (stip) stip.style.background = huidig.vars.accent;
    }
    if (status) {
      const getoond = voorbeeldId ? themaVan(voorbeeldId) : huidig;
      status.textContent = statusTekst(getoond, Boolean(voorbeeldId && voorbeeldId !== actiefId));
    }
    if (!lijst) return;
    for (const kaart of lijst.children) {
      const id = kaart.getAttribute("data-thema-id");
      const isGekozen = id === actiefId;
      const isVoorbeeld = id === voorbeeldId && voorbeeldId !== actiefId;
      kaart.setAttribute("aria-pressed", isGekozen ? "true" : "false");
      kaart.classList.toggle("actief", isGekozen);
      kaart.classList.toggle("voorbeeld", isVoorbeeld);
      const vink = kaart.querySelector?.(".themavink");
      if (vink) vink.textContent = isGekozen ? "✓ Actief" : (id === "lola" ? "Hoofdstijl" : themaVan(id).nummer);
    }
  }

  function toonVoorbeeld(id) {
    const thema = themaVan(id);
    pasThemaToe(doc, thema.id, { voorbeeld: thema.id !== gekozenId });
    werkKnoppenBij(gekozenId, thema.id);
  }

  function herstelGekozen() {
    pasThemaToe(doc, gekozenId, { voorbeeld: false });
    werkKnoppenBij(gekozenId, null);
  }

  function kiesThema(id) {
    const thema = themaVan(id);
    gekozenId = thema.id;
    try {
      opslag?.setItem(THEMA_SLEUTEL, gekozenId);
    } catch {
      const melding = doc.getElementById("melding");
      if (melding) melding.textContent = "Dit toestel kan het gekozen thema niet onthouden.";
    }
    pasThemaToe(doc, gekozenId, { voorbeeld: false });
    werkKnoppenBij(gekozenId, null);
    return thema;
  }

  if (lijst) {
    const kaarten = THEMAS.map((thema) => {
      const kaart = maakEl(doc, "button", "themakaart");
      kaart.type = "button";
      kaart.setAttribute("data-thema-id", thema.id);
      kaart.setAttribute("aria-label", `${thema.naam}: ${thema.description}`);
      kaart.style.setProperty("--k-bg", thema.vars.bg);
      kaart.style.setProperty("--k-kaart", thema.vars.surface);
      kaart.style.setProperty("--k-rand", thema.vars.border);
      kaart.style.setProperty("--k-tekst", thema.vars.text);
      kaart.style.setProperty("--k-zacht", thema.vars.textMuted);
      kaart.style.setProperty("--k-teal", thema.vars.accent);
      kaart.style.setProperty("--k-violet", thema.vars.secondary);
      kaart.style.setProperty("--k-straal", thema.vars.radius);

      const kop = maakEl(doc, "span", "themakop");
      const vink = maakEl(doc, "span", "themavink", thema.id === "lola" ? "Hoofdstijl" : thema.nummer);
      const stippen = maakEl(doc, "span", "themastippen");
      stippen.setAttribute("aria-hidden", "true");
      stippen.append(maakEl(doc, "span", "stip-een"), maakEl(doc, "span", "stip-twee"));
      kop.append(vink, stippen);

      const mini = maakEl(doc, "span", "themavoorbeeld");
      mini.setAttribute("aria-hidden", "true");
      mini.append(maakEl(doc, "span", "minigolf"), maakEl(doc, "span", "miniregel"));

      const naam = maakEl(doc, "span", "themanaam", thema.naam);
      kaart.append(kop, mini, naam);

      kaart.addEventListener("pointerenter", () => toonVoorbeeld(thema.id));
      kaart.addEventListener("focus", () => toonVoorbeeld(thema.id));
      kaart.addEventListener("click", () => kiesThema(thema.id));
      return kaart;
    });
    lijst.replaceChildren(...kaarten);
    lijst.addEventListener("pointerleave", () => herstelGekozen());
    lijst.addEventListener("focusout", (e) => {
      if (!e.relatedTarget || !lijst.contains(e.relatedTarget)) herstelGekozen();
    });
  }

  if (knop && balk) {
    knop.addEventListener("click", () => {
      const open = balk.hidden;
      balk.hidden = !open;
      knop.setAttribute("aria-expanded", open ? "true" : "false");
      herstelGekozen();
    });
  }

  doc.addEventListener?.("keydown", (e) => {
    if (e.key === "Escape" && doc.documentElement?.getAttribute("data-voorbeeld") === "ja") {
      herstelGekozen();
    }
  });

  venster?.addEventListener?.("storage", (e) => {
    if (e.key === THEMA_SLEUTEL) {
      gekozenId = leesThemaId(e.newValue);
      herstelGekozen();
    }
  });

  herstelGekozen();
  return {
    gekozen: () => gekozenId,
    kiesThema,
    toonVoorbeeld,
    herstelGekozen,
  };
}

if (typeof document !== "undefined") {
  koppelThemaKiezer();
}
