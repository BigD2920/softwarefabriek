import { PRIVE_SLEUTEL, SLEUTEL, adresVan, alsTegels, gebruikt, leesPrive, leesStand, legePrive, legeStand, maakPriveApp, sorteer, tellerVan, testAdresVan, verhoogTeller, verplaatsVolgorde, verwijderPrive, voegPriveToe, voegWachtPunt, veiligAdres, wachtpuntenVan } from "./kern.mjs";
import { maakKader } from "./kader.mjs";

const $ = (id) => document.getElementById(id);
let stand = legeStand();
try {
  stand = leesStand(localStorage.getItem(SLEUTEL)) ?? stand;
} catch {
  // Geen opslag beschikbaar: de launcher werkt, maar onthoudt niets.
  stand = legeStand();
}
let prive = legePrive();
try {
  prive = leesPrive(localStorage.getItem(PRIVE_SLEUTEL)) ?? prive;
} catch {
  prive = legePrive();
}
let apps = [];
let gekozen = null;
let testModus = false;

function bewaar(nieuw) {
  stand = nieuw;
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(stand));
  } catch {
    $("melding").textContent = "Dit toestel kan niets onthouden.";
  }
}

function bewaarPrive(nieuw) {
  prive = nieuw;
  try {
    localStorage.setItem(PRIVE_SLEUTEL, JSON.stringify(prive));
  } catch {
    $("melding").textContent = "Dit toestel kan niets onthouden.";
  }
}

function maak(soort, klas, tekst) {
  const el = document.createElement(soort);
  if (klas) el.className = klas;
  if (tekst) el.textContent = tekst;
  return el;
}

function link(url, tekst) {
  const a = maak("a", "", tekst);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function toonLink(where, label, url) {
  if (!url) return;
  where.append(maak("span", "", label));
  where.append(/^https?:\/\//i.test(url) ? link(url, url) : maak("span", "", url));
}

function teken() {
  const zoek = $("zoek").value.trim().toLowerCase();
  const lijst = sorteer(apps, stand).filter((a) => `${a.naam} ${a.wat} ${a.groep}`.toLowerCase().includes(zoek));
  const priveLijst = alsTegels(prive.apps).filter((a) => `${a.naam} ${a.wat}`.toLowerCase().includes(zoek));
  const wachtEl = $("wacht");
  const punten = wachtpuntenVan(stand).slice(0, 3);
  if (punten.length) {
    const kinderen = [maak("span", "", "Wacht op jou: ")];
    for (const [i, punt] of punten.entries()) {
      if (i) kinderen.push(maak("span", "", " · "));
      const app = apps.find((a) => a.id === punt.app);
      kinderen.push(maak("span", "", app ? app.naam : punt.app));
      kinderen.push(maak("span", "", ": " + punt.tekst));
    }
    wachtEl.hidden = false;
    wachtEl.replaceChildren(...kinderen);
  } else {
    wachtEl.hidden = true;
  }
  const tegels = [...lijst.map((app) => tegel(app)), ...priveLijst.map((app) => tegelPrive(app))];
  $("tegels").replaceChildren(...tegels);
  if (!tegels.length) $("tegels").append(maak("li", "", apps.length || prive.apps.length ? "Geen app gevonden." : "De lijst met apps kon niet laden."));
}

function tegel(app) {
  const adres = adresVan(app, stand);
  const li = maak("li", adres ? "tegel" : "tegel leeg");
  const open = maak("button", "open");
  open.type = "button";
  open.append(maak("span", "letter", app.naam[0]), maak("span", "naam", app.naam), maak("span", "wat", app.wat));
  open.append(maak("span", "stand", adres ? "Openen" : app.stand === "plan" ? "Nog een plan" : "Adres instellen"));
  const teller = tellerVan(stand, app.id);
  if (teller > 0) open.append(maak("span", "teller", teller + "x gebruikt"));
  open.onclick = () => {
    if (!adres) return vraagAdres(app);
    bewaar(verhoogTeller(gebruikt(stand, app.id), app.id));
    window.open(adres, "_blank", "noopener,noreferrer");
    teken();
  };
  const keuzes = maak("div", "keuzes");
  const testen = maak("button", "knop", "Testen");
  testen.type = "button";
  testen.onclick = () => testenAdres(app);
  const werken = maak("button", "knop", "Eraan werken");
  werken.type = "button";
  werken.onclick = () => werkAan(app);
  const omhoog = maak("button", "knop", "▲");
  omhoog.type = "button";
  omhoog.setAttribute("aria-label", `Tegel ${app.naam} omhoog`);
  omhoog.onclick = () => verplaats(app, -1);
  const omlaag = maak("button", "knop", "▼");
  omlaag.type = "button";
  omlaag.setAttribute("aria-label", `Tegel ${app.naam} omlaag`);
  omlaag.onclick = () => verplaats(app, 1);
  keuzes.append(testen, werken, omhoog, omlaag);
  li.append(open, keuzes);
  const instel = maak("button", "instel", "⚙");
  instel.type = "button";
  instel.setAttribute("aria-label", `Adres van ${app.naam} instellen`);
  instel.onclick = () => vraagAdres(app);
  li.append(instel);
  return li;
}

function tegelPrive(app) {
  const li = maak("li", "tegel");
  const open = maak("button", "open");
  open.type = "button";
  open.append(maak("span", "letter", app.icoon || app.naam[0]), maak("span", "naam", app.naam), maak("span", "wat", "Privé-app op dit toestel"));
  open.append(maak("span", "stand", "Openen"));
  open.onclick = () => {
    window.open(app.start, "_blank", "noopener,noreferrer");
  };
  const keuzes = maak("div", "keuzes");
  const wis = maak("button", "knop", "Verwijderen");
  wis.type = "button";
  wis.onclick = () => {
    bewaarPrive(verwijderPrive(prive, app.id));
    $("melding").textContent = "Privé-app verwijderd.";
    teken();
  };
  keuzes.append(wis);
  li.append(open, keuzes);
  return li;
}

function vraagAdres(app) {
  testModus = false;
  gekozen = app;
  $("titel").textContent = app.naam;
  $("uitleg").textContent = "Plak het adres waarmee jij deze app opent. Het blijft op dit toestel. Leegmaken wist het.";
  $("adres").value = stand.adressen[app.id] ?? "";
  $("fout").textContent = "";
  $("venster").showModal();
}

function testenAdres(app) {
  const adres = testAdresVan(app, stand);
  if (adres) {
    bewaar(verhoogTeller(gebruikt(stand, app.id), app.id));
    window.open(adres, "_blank", "noopener,noreferrer");
    teken();
    return;
  }
  vraagTestAdres(app);
}

function vraagTestAdres(app) {
  testModus = true;
  gekozen = app;
  $("titel").textContent = app.naam;
  $("uitleg").textContent = "Plak het test-adres voor deze app. Het moet een apart adres zijn, nooit het gewone adres van de app. Het blijft op dit toestel. Leegmaken wist het.";
  $("adres").value = stand.testadressen && stand.testadressen[app.id] ? stand.testadressen[app.id] : "";
  $("fout").textContent = "";
  $("venster").showModal();
}

$("bewaar").onclick = (e) => {
  const tekst = $("adres").value.trim();
  const adres = veiligAdres(tekst);
  if (tekst && !adres) {
    e.preventDefault();
    $("fout").textContent = "Dit adres mag niet. Gebruik https:// of http://localhost.";
    return;
  }
  const normaal = adresVan(gekozen, stand);
  if (testModus && adres === normaal) {
    e.preventDefault();
    $("fout").textContent = "Het test-adres mag niet hetzelfde zijn als het gewone adres van de app.";
    return;
  }
  if (testModus) {
    const testadressen = { ...stand.testadressen };
    if (adres) testadressen[gekozen.id] = adres; else delete testadressen[gekozen.id];
    bewaar({ ...stand, testadressen });
  } else {
    const adressen = { ...stand.adressen };
    if (adres) adressen[gekozen.id] = adres; else delete adressen[gekozen.id];
    bewaar({ ...stand, adressen });
  }
  testModus = false;
  teken();
};

$("zoek").oninput = teken;

$("toevoeg").onclick = () => {
  $("privenaam").value = "";
  $("priveicoon").value = "";
  $("priveadres").value = "";
  $("privevoorbeeld").textContent = "";
  $("privefout").textContent = "";
  $("privevenster").showModal();
};
$("priveadres").oninput = () => {
  const tekst = $("priveadres").value.trim();
  const adres = veiligAdres(tekst);
  $("privevoorbeeld").textContent = adres ? `Volledig adres: ${adres}` : (tekst ? "Dit adres is niet geldig." : "");
};
$("privebewaar").onclick = (e) => {
  const naam = $("privenaam").value.trim();
  const icoon = $("priveicoon").value.trim();
  const adresTekst = $("priveadres").value.trim();
  const app = maakPriveApp({ naam, icoon, adres: adresTekst }, Date.now());
  if (!naam) {
    e.preventDefault();
    $("privefout").textContent = "Geef een naam.";
    return;
  }
  if (!adresTekst || !veiligAdres(adresTekst) || !veiligAdres(adresTekst).startsWith("https://")) {
    e.preventDefault();
    $("privefout").textContent = "Gebruik een volledig https-adres.";
    $("privevoorbeeld").textContent = adresTekst ? `Volledig adres: ${adresTekst}` : "";
    return;
  }
  if (!app) {
    e.preventDefault();
    $("privefout").textContent = "Deze app kon niet worden bewaard.";
    return;
  }
  bewaarPrive(voegPriveToe(prive, app));
  $("melding").textContent = "Privé-app bewaard op dit toestel.";
  teken();
};
$("uit").onclick = () => {
  const linkEl = maak("a");
  linkEl.href = URL.createObjectURL(new Blob([JSON.stringify(stand, null, 2)], { type: "application/json" }));
  linkEl.download = "softwarefabriek-adressen.json";
  linkEl.click();
  URL.revokeObjectURL(linkEl.href);
  $("melding").textContent = "Bewaard. Deel dit bestand met niemand.";
};
$("in").onclick = () => $("bestand").click();
$("bestand").onchange = async () => {
  const bestand = $("bestand").files[0];
  if (!bestand) return;
  const nieuw = leesStand(await bestand.text());
  $("bestand").value = "";
  if (!nieuw) {
    $("melding").textContent = "Dit bestand klopt niet. Er is niets veranderd.";
    return;
  }
  // Aanvullen: wat al op dit toestel staat, blijft staan.
  bewaar({ ...stand, adressen: { ...nieuw.adressen, ...stand.adressen }, testadressen: { ...nieuw.testadressen, ...stand.testadressen } });
  $("melding").textContent = `${Object.keys(nieuw.adressen).length + Object.keys(nieuw.testadressen).length} adressen gelezen.`;
  teken();
};

function werkAan(app) {
  $("werktitel").textContent = app.naam;
  $("werkstand").textContent = "Stand: " + app.stand;
  const links = $("werklinks");
  links.replaceChildren();
  toonLink(links, "Code: ", app.code);
  toonLink(links, " Taken: ", app.taken);
  $("wachttekst").value = "";
  $("wachtfout").textContent = "";
  $("kopieer").onclick = async () => kopieerOpdracht(app);
  $("testwijzig").onclick = () => {
    $("werk").close();
    vraagTestAdres(app);
  };
  $("wachtvoeg").onclick = () => {
    const tekst = $("wachttekst").value.trim();
    if (!tekst) {
      $("wachtfout").textContent = "Geef een idee of fout op.";
      return;
    }
    bewaar(voegWachtPunt(stand, app.id, tekst));
    $("wachttekst").value = "";
    $("wachtfout").textContent = "";
    teken();
  };
  $("werk").showModal();
}

async function kopieerOpdracht(app) {
  const tekst = "Werk aan " + app.naam + " (" + app.id + "): " + (app.taken ?? "").trim();
  try {
    await navigator.clipboard.writeText(tekst);
    $("melding").textContent = "Opdracht gekopieerd.";
  } catch {
    $("melding").textContent = "Kopieer dit handmatig: " + tekst;
  }
}

function verplaats(app, richting) {
  const volg = verplaatsVolgorde(apps, stand, app.id, richting);
  bewaar({ ...stand, volgorde: volg });
  teken();
}

// Elke app opent in een afgeschermd kader (#473): sandboxed iframe met de veilige brug.
const kader = maakKader({
  doc: document,
  windowObj: window,
  plek: $("kaderplek"),
  opTeller: (id, getal) => bewaar({ ...stand, tellers: { ...stand.tellers, [id]: getal } }),
  opThema: () => (typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches ? "licht" : "donker"),
  opTerugNaar: () => terugNaarApps(),
});

function toonKader(app, adres, test) {
  if (!kader.open(app, adres, { test })) return false;
  $("kadernaam").textContent = app.naam || "App";
  const hoofd = document.querySelector("main");
  if (hoofd) hoofd.hidden = true;
  $("kader").hidden = false;
  return true;
}

function verbergKader() {
  kader.sluit();
  $("kader").hidden = true;
  const hoofd = document.querySelector("main");
  if (hoofd) hoofd.hidden = false;
  teken();
}

function terugNaarApps() {
  if (history.state && history.state.gsm === "app" && typeof history.back === "function") history.back();
  else verbergKader();
}

// De gsm-laag (gsm.mjs) geeft elke app die opent hier door. Zonder kader opent ze in een nieuw tabblad.
window.sfOpenApp = ({ adres, app, test } = {}) => {
  if (typeof adres !== "string" || !adres) return false;
  let a = app;
  if (!a) {
    const p = prive.apps.find((x) => x.adres === adres);
    a = p ? { id: p.id, naam: p.naam } : { id: "app", naam: "App" };
  }
  return toonKader(a, adres, Boolean(test));
};
$("kaderterug").onclick = () => terugNaarApps();
window.addEventListener("popstate", () => {
  if (kader.isOpen()) verbergKader();
});

try {
  const res = await fetch("../apps/overzicht.json", { cache: "no-cache" });
  if (res.ok) apps = (await res.json()).filter((a) => a.id !== "launcher");
} catch {
  // teken() toont de melding
}
teken();
