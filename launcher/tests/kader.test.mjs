import assert from "node:assert/strict";
import { test } from "node:test";
import { BRUG_SOORT, maakGeheugenOpslag } from "../brug.mjs";
import { maakKader, maakOpslagLaag } from "../kader.mjs";

const wacht = () => new Promise((r) => setTimeout(r, 10));

function maakNepKader() {
  const doc = {
    createElement(tag) {
      assert.equal(tag, "iframe");
      const a = new Map();
      return {
        src: "",
        contentWindow: { postMessage() {} },
        setAttribute(k, v) { a.set(k, v); },
        getAttribute(k) { return a.get(k); },
      };
    },
  };
  const plek = { kinderen: [], replaceChildren(...k) { this.kinderen = k; } };
  const luisteraars = new Set();
  const windowObj = {
    addEventListener(t, f) { if (t === "message") luisteraars.add(f); },
    removeEventListener(t, f) { if (t === "message") luisteraars.delete(f); },
    stuur(data, source) { for (const f of [...luisteraars]) f({ data, source }); },
    aantal: () => luisteraars.size,
  };
  return { doc, plek, windowObj };
}

test("kader opent een app in een sandboxed iframe en sluit het weer", () => {
  const { doc, plek, windowObj } = maakNepKader();
  const kader = maakKader({ doc, windowObj, plek, opslag: maakGeheugenOpslag() });
  assert.equal(kader.isOpen(), false);
  assert.equal(kader.open({ id: "jobhunter", naam: "JobHunter" }, "https://jobs.example/"), true);
  assert.equal(kader.isOpen(), true);
  assert.equal(kader.app().id, "jobhunter");
  assert.equal(plek.kinderen.length, 1);
  const iframe = plek.kinderen[0];
  assert.equal(iframe.getAttribute("sandbox"), "allow-scripts");
  assert.equal(iframe.src, "https://jobs.example/");
  assert.equal(windowObj.aantal(), 1);
  // Een tweede app vervangt de eerste: geen dubbele luisteraars.
  assert.equal(kader.open({ id: "studybuddy", naam: "StudyBuddy" }, "https://studie.example/"), true);
  assert.equal(windowObj.aantal(), 1);
  assert.equal(iframe.src, "about:blank");
  assert.equal(kader.sluit(), true);
  assert.equal(kader.isOpen(), false);
  assert.equal(plek.kinderen.length, 0);
  assert.equal(windowObj.aantal(), 0);
  assert.equal(kader.sluit(), false);
});

test("kader weigert ongeldige app of leeg adres", () => {
  const { doc, plek, windowObj } = maakNepKader();
  const kader = maakKader({ doc, windowObj, plek, opslag: maakGeheugenOpslag() });
  assert.equal(kader.open({ id: "Kwaad App" }, "https://a.example/"), false);
  assert.equal(kader.open({ id: "jobhunter" }, ""), false);
  assert.equal(kader.open(null, "https://a.example/"), false);
  assert.equal(kader.isOpen(), false);
});

test("test-adres krijgt eigen opslag, apart van de echte app", async () => {
  const { doc, plek, windowObj } = maakNepKader();
  const gedeelde = maakGeheugenOpslag();
  const kader = maakKader({ doc, windowObj, plek, opslag: gedeelde });

  kader.open({ id: "jobhunter", naam: "JobHunter" }, "https://jobs.example/");
  const iframe1 = plek.kinderen[0];
  const antwoorden = [];
  iframe1.contentWindow.postMessage = (d) => antwoorden.push(d);
  windowObj.stuur({ soort: BRUG_SOORT, id: "a1", actie: "opslag.schrijf", gegevens: { sleutel: "profiel", waarde: "echt" } }, iframe1.contentWindow);
  await wacht();
  assert.equal(gedeelde.getItem("sf-app:jobhunter:profiel"), "echt");

  kader.open({ id: "jobhunter", naam: "JobHunter" }, "https://test.example/", { test: true });
  const iframe2 = plek.kinderen[0];
  iframe2.contentWindow.postMessage = (d) => antwoorden.push(d);
  windowObj.stuur({ soort: BRUG_SOORT, id: "a2", actie: "opslag.schrijf", gegevens: { sleutel: "profiel", waarde: "test" } }, iframe2.contentWindow);
  await wacht();
  assert.equal(gedeelde.getItem("sf-app:jobhunter-test:profiel"), "test");
  assert.equal(gedeelde.getItem("sf-app:jobhunter:profiel"), "echt", "de echte app merkt niets van de testversie");

  // Een bericht van buiten het iframe wordt genegeerd.
  windowObj.stuur({ soort: BRUG_SOORT, id: "a3", actie: "opslag.schrijf", gegevens: { sleutel: "profiel", waarde: "kwaad" } }, { postMessage() {} });
  await wacht();
  assert.equal(gedeelde.getItem("sf-app:jobhunter:profiel"), "echt");
  assert.equal(gedeelde.getItem("sf-app:jobhunter-test:profiel"), "test");
  kader.sluit();
});

test("opslaglaag gebruikt localStorage en valt terug op geheugen zonder opslag", () => {
  const kaart = new Map();
  const local = {
    getItem: (k) => (kaart.has(k) ? kaart.get(k) : null),
    setItem: (k, v) => kaart.set(k, String(v)),
    removeItem: (k) => kaart.delete(k),
  };
  const laag = maakOpslagLaag(local);
  laag.setItem("a", 1);
  assert.equal(laag.getItem("a"), "1");
  assert.equal(kaart.has("sf-proef"), false, "proefsleutel is opgeruimd");

  const stuk = { setItem() { throw new Error("vol"); }, getItem() { return null; }, removeItem() {} };
  const nood = maakOpslagLaag(stuk);
  nood.setItem("b", "2");
  assert.equal(nood.getItem("b"), "2");
  assert.equal(maakOpslagLaag(null).getItem("x"), null);
});
