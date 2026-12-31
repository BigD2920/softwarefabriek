import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  SMAL_GRENS_PX,
  geldigScriptAdres,
  kiesWeergave,
  maakKoppelingOpslag,
  meldWachtendeTeller,
} from "../launcher-koppeling.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

test("kiesWeergave kiest kaarten op gsm en desktop-overzicht op breed scherm", () => {
  assert.equal(kiesWeergave(360), "kaarten/kaarten.html");
  assert.equal(kiesWeergave(SMAL_GRENS_PX - 1), "kaarten/kaarten.html");
  assert.equal(kiesWeergave(SMAL_GRENS_PX), "app/index.html");
  assert.equal(kiesWeergave(1280), "app/index.html");
  assert.equal(kiesWeergave(1280, "kaarten"), "kaarten/kaarten.html");
  assert.equal(kiesWeergave(360, "desktop"), "app/index.html");
});

test("geldigScriptAdres laat alleen https Google Apps Script adressen toe", () => {
  assert.equal(
    geldigScriptAdres("https://script.google.com/macros/s/AKfycb123/exec"),
    "https://script.google.com/macros/s/AKfycb123/exec",
  );
  assert.equal(geldigScriptAdres("http://script.google.com/macros/s/abc/exec"), null);
  assert.equal(geldigScriptAdres("https://evil.example/exec"), null);
  assert.equal(geldigScriptAdres("https://user:pass@script.google.com/exec"), null);
});

test("maakKoppelingOpslag bewaart, leest en wist via studio.opslag zonder sleutel te lekken", async () => {
  const kaart = new Map();
  const nepStudio = {
    opslag: {
      lees: async (k) => (kaart.has(k) ? kaart.get(k) : null),
      schrijf: async (k, v) => { kaart.set(k, v); return true; },
    },
  };
  const opslag = maakKoppelingOpslag({ studio: nepStudio, local: null });
  assert.equal(await opslag.lees(), null);

  await assert.rejects(() => opslag.bewaar("https://evil.example/", "geheime-sleutel-123"), /geldig/);
  await assert.rejects(() => opslag.bewaar("https://script.google.com/macros/s/x/exec", "kort"), /te kort/);

  const res = await opslag.bewaar("https://script.google.com/macros/s/x/exec", "geheime-sleutel-12345");
  assert.equal(res.ingesteld, true);
  assert.equal("sleutel" in res, false);

  const gelezen = await opslag.lees();
  assert.equal(gelezen.adres, "https://script.google.com/macros/s/x/exec");
  assert.equal(gelezen.sleutel, "geheime-sleutel-12345");

  await opslag.wis();
  assert.equal(await opslag.lees(), null);
});

test("meldWachtendeTeller telt open vacatures en geeft ze door aan studio.teller", async () => {
  let gemeld = null;
  const aantal = await meldWachtendeTeller(
    [
      { id: "1", beslissing: "" },
      { id: "2", beslissing: "ja" },
      { id: "3", status: "nieuw" },
      { id: "4", status: "afgehandeld" },
    ],
    { teller: async (n) => { gemeld = n; } },
  );
  assert.equal(aantal, 2);
  assert.equal(gemeld, 2);
});

test("apps/jobhunter/app.json verwijst naar bestaande start.html en pictogram", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
  assert.equal(manifest.id, "jobhunter");
  assert.equal(manifest.start, "start.html");
  assert.equal(fs.existsSync(path.join(ROOT, manifest.start)), true);
  assert.equal(fs.existsSync(path.join(ROOT, manifest.pictogram)), true);
  assert.equal(manifest.netwerk.includes("https://script.google.com"), true);
});
