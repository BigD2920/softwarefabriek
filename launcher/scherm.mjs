import { SLEUTEL, adresVan, testAdresVan, gebruikt, leesStand, legeStand, sorteer, tellerVan, verhoogTeller, verplaatsVolgorde, wachtpuntenVan, voegWachtPunt, veiligAdres, schoonAlgemeen, zetAlgemeen, brugAdres, maakAlgemeenBestand, leesAlgemeenBestand } from "./kern.mjs";

const $ = (id) => document.getElementById(id);
let stand = legeStand();
try {
  stand = leesStand(localStorage.getItem(SLEUTEL)) ?? stand;
} catch {
  // Geen opslag beschikbaar: de launcher werkt, maar onthoudt niets.
  stand = legeStand();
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

/** Laat de launcher zelf zien wat de algemene instellingen zijn: thema, tekstgrootte en minder beweging.
 *  Taal, meldingen en stem bewaren we alleen en geven we aan de apps mee; de launchertekst blijft Nederlands. */
function pasAlgemeenToe() {
  const g = schoonAlgemeen(stand.algemeen);
  const html = document.documentElement;
  if (g.thema === "systeem") html.removeAttribute("data-theme");
  else html.setAttribute("data-theme", g.thema);
  for (const maat of [90, 100, 112, 125]) html.classList.toggle(`alg-tekst-${maat}`, g.tekstgrootte === maat);
  html.classList.toggle("minder-beweging", g.minderBeweging);
}

/** Het adres waarmee een app opent: met de onschuldige algemene instellingen erin, als de app dat kan lezen. */
function openAdres(app) {
  const adres = adresVan(app, stand);
  return adres ? brugAdres(adres, stand.algemeen) : null;
}

function vulInstellingen() {
  const g = schoonAlgemeen(stand.algemeen);
  $("algThema").value = g.thema;
  $("algTaal").value = g.taal;
  $("algTekst").value = String(g.tekstgrootte);
  $("algBeweging").checked = g.minderBeweging;
  $("algMeldingen").checked = g.meldingen;
  $("algStem").checked = g.stem;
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
  $("tegels").replaceChildren(
    ...lijst.map((app) => tegel(app))
  );
  if (!lijst.length) $("tegels").append(maak("li", "", apps.length ? "Geen app gevonden." : "De lijst met apps kon niet laden."));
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
    window.open(openAdres(app), "_blank", "noopener,noreferrer");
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
    window.open(brugAdres(adres, stand.algemeen), "_blank", "noopener,noreferrer");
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

$("instelKnop").onclick = () => {
  vulInstellingen();
  $("algMelding").textContent = "";
  $("instellingen").showModal();
};

function kiesAlgemeen(wijziging) {
  bewaar(zetAlgemeen(stand, wijziging));
  pasAlgemeenToe();
  vulInstellingen();
}

$("algThema").onchange = (e) => kiesAlgemeen({ thema: e.target.value });
$("algTaal").onchange = (e) => kiesAlgemeen({ taal: e.target.value });
$("algTekst").onchange = (e) => kiesAlgemeen({ tekstgrootte: Number(e.target.value) });
$("algBeweging").onchange = (e) => kiesAlgemeen({ minderBeweging: e.target.checked });
$("algMeldingen").onchange = (e) => kiesAlgemeen({ meldingen: e.target.checked });
$("algStem").onchange = (e) => kiesAlgemeen({ stem: e.target.checked });

$("algUit").onclick = () => {
  const linkEl = maak("a");
  linkEl.href = URL.createObjectURL(new Blob([maakAlgemeenBestand(stand.algemeen)], { type: "application/json" }));
  linkEl.download = "softwarefabriek-instellingen.json";
  linkEl.click();
  URL.revokeObjectURL(linkEl.href);
  $("algMelding").textContent = "Bewaard. Deel dit bestand met niemand.";
};
$("algIn").onclick = () => $("algBestand").click();
$("algBestand").onchange = async () => {
  const bestand = $("algBestand").files[0];
  if (!bestand) return;
  const nieuw = leesAlgemeenBestand(await bestand.text(), stand.algemeen);
  $("algBestand").value = "";
  if (!nieuw) {
    $("algMelding").textContent = "Dit bestand klopt niet. Er is niets veranderd.";
    return;
  }
  bewaar({ ...stand, algemeen: nieuw });
  pasAlgemeenToe();
  vulInstellingen();
  $("algMelding").textContent = "Instellingen gelezen.";
};

pasAlgemeenToe();
try {
  const res = await fetch("../apps/overzicht.json", { cache: "no-cache" });
  if (res.ok) apps = (await res.json()).filter((a) => a.id !== "launcher");
} catch {
  // teken() toont de melding
}
teken();
