import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { SLEUTEL } from "../kern.mjs";
import { koppelThemaKiezer } from "../thema-scherm.mjs";
import {
  STANDAARD_THEMA,
  THEMAS,
  THEMA_SLEUTEL,
  contrastParenVan,
  contrastVerhouding,
  leesThemaId,
  pasThemaToe,
  themaVan,
} from "../themas.mjs";

const VERWACHTE_THEMAS = [
  ["lola", "Lola", "#0B1220", "#16213A", "#2DD4BF", "#8B7CF6"],
  ["kalmthoutse-natuur", "Kalmthoutse Natuur", "#0D1913", "#15271E", "#4ADE80", "#A3E635"],
  ["cosmic-nebula", "Cosmic Nebula", "#090A1A", "#141733", "#A78BFA", "#38BDF8"],
  ["premium-obsidian", "Premium Obsidian", "#0A0A0C", "#151518", "#EAB308", "#FDE047"],
  ["frosted-glass", "Frosted Glass", "#EDF2F7", "#FFFFFF", "#0369A1", "#0EA5E9"],
  ["cyberpunk-hud", "Cyberpunk HUD", "#080B12", "#111827", "#22D3EE", "#F472B6"],
  ["nordic-minimalist", "Nordic Minimalist", "#F6F3EC", "#FFFFFF", "#0F766E", "#B45309"],
  ["eco-tech", "Eco-Tech", "#0C1615", "#142422", "#10B981", "#2DD4BF"],
  ["retro-futuristisch", "Retro-Futuristisch", "#1A1512", "#261F1A", "#F59E0B", "#FB7185"],
  ["sci-fi-operator", "Sci-Fi Operator", "#07111A", "#0F2130", "#38BDF8", "#818CF8"],
  ["art-deco", "Art Deco", "#091A16", "#112A24", "#D4AF37", "#34D399"],
];

function maakNepElement(tag, eigenaar) {
  const attrs = new Map();
  const klassen = new Set();
  const stijlMap = new Map();
  const luisteraars = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    id: "",
    type: "",
    hidden: false,
    textContent: "",
    children: [],
    style: {
      colorScheme: "",
      background: "",
      setProperty(k, v) { stijlMap.set(k, String(v)); },
      getPropertyValue(k) { return stijlMap.get(k) ?? ""; },
    },
    classList: {
      add(k) { klassen.add(k); },
      remove(k) { klassen.delete(k); },
      toggle(k, aan) {
        const wil = aan === undefined ? !klassen.has(k) : Boolean(aan);
        if (wil) klassen.add(k); else klassen.delete(k);
        return wil;
      },
      contains(k) { return klassen.has(k); },
    },
    set className(v) {
      klassen.clear();
      for (const deel of String(v).split(/\s+/).filter(Boolean)) klassen.add(deel);
    },
    get className() {
      return [...klassen].join(" ");
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") el.id = String(v);
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    append(...kinderen) {
      for (const kind of kinderen) {
        kind.parentElement = el;
        el.children.push(kind);
      }
    },
    replaceChildren(...kinderen) {
      el.children = [];
      el.append(...kinderen);
    },
    contains(doel) {
      if (doel === el) return true;
      return el.children.some((k) => k.contains?.(doel));
    },
    querySelector(sel) {
      if (sel.startsWith(".")) {
        const klas = sel.slice(1);
        for (const kind of el.children) {
          if (kind.classList.contains(klas)) return kind;
          const diep = kind.querySelector(sel);
          if (diep) return diep;
        }
      }
      return null;
    },
    addEventListener(soort, fn) {
      const lijst = luisteraars.get(soort) ?? [];
      lijst.push(fn);
      luisteraars.set(soort, lijst);
    },
    trigger(soort, extra = {}) {
      for (const fn of luisteraars.get(soort) ?? []) fn({ target: el, ...extra });
    },
    ownerDocument: eigenaar,
  };
  return el;
}

function maakNepOmgeving(beginWaarde = null) {
  const opslagMap = new Map();
  if (beginWaarde !== null) opslagMap.set(THEMA_SLEUTEL, beginWaarde);
  const opslag = {
    getItem: (k) => (opslagMap.has(k) ? opslagMap.get(k) : null),
    setItem: (k, v) => opslagMap.set(k, String(v)),
  };

  const docLuisteraars = new Map();
  const doc = {
    documentElement: null,
    createElement(tag) {
      return maakNepElement(tag, doc);
    },
    getElementById(id) {
      return elementen.get(id) ?? null;
    },
    querySelector(sel) {
      if (sel === 'meta[name="theme-color"]') return metaKleur;
      if (sel === 'meta[name="color-scheme"]') return metaSchema;
      return null;
    },
    addEventListener(soort, fn) {
      const lijst = docLuisteraars.get(soort) ?? [];
      lijst.push(fn);
      docLuisteraars.set(soort, lijst);
    },
    trigger(soort, extra = {}) {
      for (const fn of docLuisteraars.get(soort) ?? []) fn(extra);
    },
  };
  doc.documentElement = maakNepElement("html", doc);
  const metaKleur = maakNepElement("meta", doc);
  metaKleur.setAttribute("content", "#0B1220");
  const metaSchema = maakNepElement("meta", doc);
  metaSchema.setAttribute("content", "dark light");

  const balk = maakNepElement("section", doc);
  balk.id = "themabalk";
  const lijst = maakNepElement("div", doc);
  lijst.id = "themalijst";
  const status = maakNepElement("span", doc);
  status.id = "themastatus";
  const knop = maakNepElement("button", doc);
  knop.id = "themaknop";
  const stip = maakNepElement("span", doc);
  stip.className = "themastip";
  const knopTekst = maakNepElement("span", doc);
  knopTekst.className = "themaknop-tekst";
  knop.append(stip, knopTekst);

  const elementen = new Map([
    ["themabalk", balk],
    ["themalijst", lijst],
    ["themastatus", status],
    ["themaknop", knop],
  ]);

  return { doc, opslag, opslagMap, balk, lijst, status, knop, knopTekst, metaKleur, metaSchema };
}

test("hoofdstijl Lola en alle tien thema's van Hey Lola zijn aanwezig met exact dezelfde namen en kleuren", () => {
  assert.notEqual(THEMA_SLEUTEL, SLEUTEL);
  assert.equal(STANDAARD_THEMA, "lola");
  assert.equal(THEMAS.length, 11);
  for (const [i, [id, naam, bg, surface, accent, secondary]] of VERWACHTE_THEMAS.entries()) {
    const t = THEMAS[i];
    assert.equal(t.id, id);
    assert.equal(t.naam, naam);
    assert.equal(t.name, naam);
    assert.equal(t.vars.bg, bg);
    assert.equal(t.vars.surface, surface);
    assert.equal(t.vars.accent, accent);
    assert.equal(t.vars.secondary, secondary);
  }
});

test("contrast is minstens 4,5 op 1 in elk thema voor alle tekst- en knopkleuren", () => {
  assert.equal(contrastVerhouding("#FFFFFF", "#000000"), 21);
  assert.equal(contrastVerhouding("#0B1220", "#0B1220"), 1);
  assert.ok(contrastVerhouding("rgba(255, 255, 255, 0.85)", "#000000") > 14);

  for (const thema of THEMAS) {
    const paren = contrastParenVan(thema);
    assert.ok(paren.length >= 15);
    for (const paar of paren) {
      assert.ok(
        paar.verhouding >= 4.5,
        `${thema.naam} (${thema.id}) — ${paar.naam} (${paar.voorgrond} op ${paar.achtergrond}) haalt ${paar.verhouding.toFixed(2)}:1 (< 4.5:1)`
      );
    }
  }
});

test("één klik kiest en bewaart een thema; aanwijzen en focus tonen een live voorbeeld en herstellen daarna", () => {
  const omg = maakNepOmgeving();
  const kiezer = koppelThemaKiezer({ doc: omg.doc, opslag: omg.opslag, venster: { addEventListener() {} } });

  assert.equal(omg.lijst.children.length, 11);
  assert.equal(kiezer.gekozen(), "lola");
  assert.equal(omg.doc.documentElement.getAttribute("data-theme"), "lola");
  assert.equal(omg.lijst.children[0].getAttribute("aria-pressed"), "true");

  // Aanwijzen toont direct voorbeeld zonder opslag te wijzigen.
  const cosmicKaart = omg.lijst.children.find((k) => k.getAttribute("data-thema-id") === "cosmic-nebula");
  cosmicKaart.trigger("pointerenter");
  assert.equal(omg.doc.documentElement.getAttribute("data-theme"), "cosmic-nebula");
  assert.equal(omg.doc.documentElement.getAttribute("data-voorbeeld"), "ja");
  assert.equal(omg.doc.documentElement.style.getPropertyValue("--bg"), "#090A1A");
  assert.equal(omg.opslag.getItem(THEMA_SLEUTEL), null);
  assert.match(omg.status.textContent, /^Voorbeeld: Cosmic Nebula/);

  // Wegbewegen herstelt het gekozen thema.
  omg.lijst.trigger("pointerleave");
  assert.equal(omg.doc.documentElement.getAttribute("data-theme"), "lola");
  assert.equal(omg.doc.documentElement.getAttribute("data-voorbeeld"), "nee");

  // Toetsenbordfocus op een licht thema toont voorbeeld; Escape annuleert voorbeeld.
  const frostedKaart = omg.lijst.children.find((k) => k.getAttribute("data-thema-id") === "frosted-glass");
  frostedKaart.trigger("focus");
  assert.equal(omg.doc.documentElement.getAttribute("data-color-scheme"), "light");
  assert.equal(omg.metaSchema.getAttribute("content"), "light");
  omg.doc.trigger("keydown", { key: "Escape" });
  assert.equal(omg.doc.documentElement.getAttribute("data-theme"), "lola");
  assert.equal(omg.doc.documentElement.getAttribute("data-color-scheme"), "dark");

  // Eén klik kiest en bewaart het thema direct.
  const artDecoKaart = omg.lijst.children.find((k) => k.getAttribute("data-thema-id") === "art-deco");
  artDecoKaart.trigger("click");
  assert.equal(kiezer.gekozen(), "art-deco");
  assert.equal(omg.opslag.getItem(THEMA_SLEUTEL), "art-deco");
  assert.equal(omg.doc.documentElement.getAttribute("data-theme"), "art-deco");
  assert.equal(omg.doc.documentElement.getAttribute("data-flow-style"), "deco");
  assert.equal(omg.metaKleur.getAttribute("content"), "#091A16");
  assert.equal(omg.knopTekst.textContent, "Thema: Art Deco");
  assert.equal(artDecoKaart.getAttribute("aria-pressed"), "true");
  assert.equal(omg.lijst.children[0].getAttribute("aria-pressed"), "false");
});

test("onbekende of lege themawaarde valt veilig terug op Lola", () => {
  for (const vreemd of [null, undefined, "", "bestaat-niet", "../lola", 42]) {
    assert.equal(leesThemaId(vreemd), "lola");
    assert.equal(themaVan(vreemd).id, "lola");
  }
  const omg = maakNepOmgeving("onbekend-thema");
  const kiezer = koppelThemaKiezer({ doc: omg.doc, opslag: omg.opslag, venster: { addEventListener() {} } });
  assert.equal(kiezer.gekozen(), "lola");
  assert.equal(pasThemaToe(omg.doc, "nordic-minimalist").id, "nordic-minimalist");
});

test("elk thema heeft een eigen schermafbeelding in launcher/schermafbeeldingen", () => {
  for (const thema of THEMAS) {
    const pad = new URL(`../schermafbeeldingen/${thema.id}.webp`, import.meta.url);
    assert.ok(fs.existsSync(pad), `Schermafbeelding ontbreekt voor ${thema.id}`);
    const inhoud = fs.readFileSync(pad);
    assert.ok(inhoud.length > 2000, `Schermafbeelding te klein voor ${thema.id}: ${inhoud.length} bytes`);
    assert.equal(inhoud.subarray(0, 4).toString("ascii"), "RIFF", `Geen RIFF-header in ${thema.id}.webp`);
    assert.equal(inhoud.subarray(8, 12).toString("ascii"), "WEBP", `Geen WEBP-header in ${thema.id}.webp`);
  }
});
