import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  OVERDRACHT_SCHEMA,
  STANDAARD_VOORKEUR,
  THEMAS,
  THEMA_BESLISSINGEN,
  themaOpId,
  normaliseerThemaVoorkeur,
  cssVariabelenVoor,
  bouwOntwerpOverdracht,
  formateerOverdrachtMarkdown
} from "../ontwerpen/themas.mjs";

test("bevat exact de 5 canonieke thema's met repo-kleuren en 22px radius voor Nordic Lola", () => {
  assert.deepEqual(THEMAS.map(t => t.id), ["folio", "signal", "nordic", "lounge", "lola"]);
  assert.deepEqual(THEMAS.map(t => t.code), ["A", "B", "C", "D", "E"]);

  const nordic = themaOpId("nordic");
  assert.equal(nordic.radiusPx, 22);
  assert.equal(nordic.tokens.radiusCard, "22px");
  assert.equal(nordic.supportsMascot, true);

  const folio = themaOpId("folio");
  assert.equal(folio.radiusPx, 15);
  assert.equal(folio.supportsMascot, false);

  const signal = themaOpId("signal");
  assert.equal(signal.radiusPx, 7);
  assert.equal(signal.supportsMascot, false);

  const lounge = themaOpId("lounge");
  assert.equal(lounge.radiusPx, 13);
  assert.equal(lounge.supportsMascot, true);

  const lola = themaOpId("lola");
  assert.equal(lola.tokens.bgCanvas, "#0b1220");
  assert.equal(lola.tokens.accent, "#2dd4bf");
  assert.equal(lola.tokens.accentSecondary, "#8b7cf6");
  assert.equal(lola.supportsMascot, true);

  // Kruiscontrole met apps/jobhunter/ontwerpen/index.html per thema-selector voor A-D
  const html = readFileSync(new URL("../../apps/jobhunter/ontwerpen/index.html", import.meta.url), "utf8");
  const blokVoor = id => {
    const patroon = id === "folio"
      ? /:root\{[^}]+\}/
      : new RegExp(`:root\\[data-theme=${id}\\]\\{[^}]+\\}`);
    return html.match(patroon)?.[0] ?? "";
  };
  for (const id of ["folio", "signal", "nordic", "lounge"]) {
    const t = themaOpId(id);
    const blok = blokVoor(id);
    assert.ok(blok.includes(`--bg:${t.tokens.bgCanvas}`), `${id} --bg:${t.tokens.bgCanvas} moet in eigen CSS-blok staan`);
    assert.ok(blok.includes(`--accent:${t.tokens.accent}`), `${id} --accent:${t.tokens.accent} moet in eigen CSS-blok staan`);
  }
});

test("themaOpId en normaliseerThemaVoorkeur vallen fail-closed terug", () => {
  assert.equal(themaOpId("onbekend").id, "folio");
  assert.deepEqual(normaliseerThemaVoorkeur(null), STANDAARD_VOORKEUR);
  assert.deepEqual(normaliseerThemaVoorkeur({ themeId: "nep", fontScale: ["lg"], showMascot: "ja" }), STANDAARD_VOORKEUR);
  assert.deepEqual(
    normaliseerThemaVoorkeur({ themeId: "nordic", fontScale: "lg", showMascot: false }),
    { themeId: "nordic", fontScale: "lg", showMascot: false }
  );
});

test("cssVariabelenVoor levert volledige CSS-tokens en lettergrootte", () => {
  const vars = cssVariabelenVoor({ themeId: "nordic", fontScale: "lg", showMascot: true });
  assert.equal(vars["--bg-canvas"], "#eef0e5");
  assert.equal(vars["--accent"], "#2f5c46");
  assert.equal(vars["--radius-card"], "22px");
  assert.equal(vars["--font-size-root"], "17px");
});

test("bouwOntwerpOverdracht stript alle persoonlijke/vacaturevelden en houdt vrije tekst standaard buiten de export", () => {
  const pakket = bouwOntwerpOverdracht({
    appId: "jobhunter",
    datum: "2027-01-01",
    voorkeur: { themeId: "nordic", fontScale: "md", showMascot: true },
    beoordelingen: [
      {
        themeId: "nordic",
        favoriet: true,
        scoreHelderheid: 5,
        scoreStijl: 4,
        scoreGemak: 5,
        beslissing: "goedkeuren_voor_bouw",
        opmerking: "PRIVE-NAAM-MAG-NOOIT-MEE",
        vacatures: [{ titel: "Geheim" }],
        cvTekst: "Geheim CV",
        email: "prive@voorbeeld.test",
        apiKey: "AIza-nep"
      },
      {
        themeId: "onbekend",
        favoriet: true,
        scoreHelderheid: 99,
        beslissing: "hack"
      }
    ]
  });

  assert.equal(pakket.schemaVersion, OVERDRACHT_SCHEMA);
  assert.equal(pakket.appId, "jobhunter");
  assert.equal(pakket.gegenereerdOp, "2027-01-01");
  assert.equal(pakket.gekozenThema, "nordic");
  assert.equal(pakket.keeshondMascotteAan, true);
  assert.equal(bouwOntwerpOverdracht({
    appId: "jobhunter",
    datum: "2027-01-01",
    voorkeur: { themeId: "folio", fontScale: "md", showMascot: true }
  }).keeshondMascotteAan, false, "Folio ondersteunt geen mascotte");
  assert.equal(pakket.themas.length, 5);
  assert.ok(THEMA_BESLISSINGEN.includes("goedkeuren_voor_bouw"));

  const nordicEntry = pakket.themas.find(t => t.id === "nordic");
  assert.equal(nordicEntry.beoordeling.favoriet, true);
  assert.deepEqual(nordicEntry.beoordeling.scores, { helderheid: 5, stijl: 4, gemak: 5 });
  assert.equal(nordicEntry.beoordeling.beslissing, "goedkeuren_voor_bouw");

  const json = JSON.stringify(pakket);
  assert.equal(json.includes("PRIVE-NAAM-MAG-NOOIT-MEE"), false);
  assert.equal(json.includes("Geheim"), false);
  assert.equal(json.includes("prive@voorbeeld.test"), false);
  assert.equal(json.includes("AIza-nep"), false);

  const md = formateerOverdrachtMarkdown(pakket);
  assert.ok(md.includes("# De Softwarefabriek — Ontwerpoverdracht (jobhunter)"));
  assert.ok(md.includes("C — Nordic Lola"));
  assert.ok(md.includes("22px"));
  assert.ok(md.includes("geen persoonsgegevens"));
  assert.equal(md.includes("PRIVE-NAAM-MAG-NOOIT-MEE"), false);
});

test("bouwOntwerpOverdracht weigert ongeldige appId of ongeldige datum", () => {
  assert.equal(bouwOntwerpOverdracht({ appId: "../hack", datum: "2027-01-01" }), null);
  assert.equal(bouwOntwerpOverdracht({ appId: "jobhunter", datum: "vandaag" }), null);
});

test("alleen expliciete openbare app-ID's en geen privé- of onbekende slug", () => {
  for (const appId of ["voorbeeld-persoonlijk-project", "teampulse", "tradebot", "JobHunter", "jobhunter\n", "__proto__"]) {
    assert.equal(bouwOntwerpOverdracht({appId, datum:"2027-01-01"}), null);
  }
  for (const appId of ["jobhunter","launcher","softwarefabriek","hey-lola","the-council","studybuddy","sneakpeak","webshop-projectplanner"]) {
    assert.equal(bouwOntwerpOverdracht({appId,datum:"2027-01-01"}).appId,appId);
  }
  assert.equal(bouwOntwerpOverdracht(null),null);
  assert.equal(bouwOntwerpOverdracht({appId:"jobhunter",datum:"2027-02-31"}),null);
  assert.equal(bouwOntwerpOverdracht({appId:"jobhunter",datum:"2027-01-01",beoordelingen:Array(51)}),null);
});

test("Markdown weigert gemanipuleerde externe pakketten zonder vrije tekst of exceptions", () => {
  const origineel = bouwOntwerpOverdracht({appId:"jobhunter",datum:"2027-01-01"});
  const md = formateerOverdrachtMarkdown(JSON.parse(JSON.stringify(origineel)));
  assert.equal(md,formateerOverdrachtMarkdown(origineel));
  assert.ok(md.includes("A — Folio Focus"));
  const mutaties = [
    p=>{p.privacyGarantie="FICTIEVE-PRIVE-TEKST";p.themas[0].label="FICTIEVE-NAAM"},
    p=>{p.themas[0].tokens.bgCanvas="FICTIEVE-NAAM|[x](https://example.test/)"},
    p=>{p.appId="voorbeeld-persoonlijk-project"},
    p=>{p.gekozenThema="FICTIEVE-NAAM"},
    p=>{p.gegenereerdOp="2027-01-01\nFICTIEVE-NAAM"},
    p=>{p.lettergrootte="FICTIEVE-NAAM"},
    p=>{p.keeshondMascotteAan=true},
    p=>{p.themas[0].sourceRef="FICTIEVE-PRIVE-TEKST"},
    p=>{p.themas[0].beoordeling.scores.gemak=6},
    p=>{p.themas[0].beoordeling.beslissing="FICTIEVE-PRIVE-TEKST"},
    p=>{p.themas[0].beoordeling.favoriet="ja"},
    p=>{delete p.themas[0].beoordeling},
    p=>{p.themas[0].beoordeling.opmerking="FICTIEVE-NAAM"},
    p=>{p.markdown="FICTIEVE-NAAM"},
    p=>{p.themas.pop()},
    p=>{p.themas[0]=p.themas[1]},
    p=>{p.themas[0].radiusPx=999},
    p=>{p.themas[0].isDark="false"},
    p=>{p.themas[0].tokens={}}
  ];
  for (const mutate of mutaties) {
    const p=structuredClone(origineel); mutate(p);
    assert.doesNotThrow(()=>formateerOverdrachtMarkdown(p));
    assert.equal(formateerOverdrachtMarkdown(p),"");
  }
  for (const p of [null,undefined,[],{},17,{schemaVersion:OVERDRACHT_SCHEMA,themas:[null]}]) {
    assert.equal(formateerOverdrachtMarkdown(p),"");
  }
  const accessor=structuredClone(origineel);
  let called=0;
  Object.defineProperty(accessor.themas[0],"label",{get(){called++;throw Error("FICTIEVE-NAAM")}});
  assert.equal(formateerOverdrachtMarkdown(accessor),"");assert.equal(called,0);
});

test("ruwe scores zijn begrensd, optionele onbekende tekst wordt niet gelezen", () => {
  const item={themeId:"signal",scoreHelderheid:Infinity,scoreStijl:-1,scoreGemak:4.5,beslissing:"FICTIEVE-NAAM"};
  Object.defineProperty(item,"opmerking",{get(){throw Error("FICTIEVE-NAAM")}});
  const p=bouwOntwerpOverdracht({appId:"jobhunter",datum:"2027-01-01",beoordelingen:[item]});
  assert.deepEqual(p.themas[1].beoordeling.scores,{helderheid:0,stijl:0,gemak:0});
  assert.equal(p.themas[1].beoordeling.beslissing,"nieuw");
  assert.ok(!JSON.stringify(p).includes("FICTIEVE-NAAM"));
});
