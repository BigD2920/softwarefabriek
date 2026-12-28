import { SLEUTEL, adresVan, gebruikt, leesStand, legeStand, sorteer, veiligAdres } from "./kern.mjs";

const $ = (id) => document.getElementById(id);
let stand = legeStand();
try {
  stand = leesStand(localStorage.getItem(SLEUTEL)) ?? stand;
} catch {
  // Geen opslag beschikbaar: de launcher werkt, maar onthoudt niets.
}
let apps = [];
let gekozen = null;

function bewaar(nieuw) {
  stand = nieuw;
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(stand));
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

function teken() {
  const zoek = $("zoek").value.trim().toLowerCase();
  const lijst = sorteer(apps, stand).filter((a) => `${a.naam} ${a.wat} ${a.groep}`.toLowerCase().includes(zoek));
  $("tegels").replaceChildren(
    ...lijst.map((app) => {
      const adres = adresVan(app, stand);
      const li = maak("li", adres ? "tegel" : "tegel leeg");
      const open = maak("button", "open");
      open.type = "button";
      open.append(maak("span", "letter", app.naam[0]), maak("span", "naam", app.naam), maak("span", "wat", app.wat), maak("span", "stand", adres ? "Openen" : app.stand === "plan" ? "Nog een plan" : "Adres instellen"));
      open.onclick = () => {
        if (!adres) return vraagAdres(app);
        bewaar(gebruikt(stand, app.id));
        window.open(adres, "_blank", "noopener,noreferrer");
        teken();
      };
      const instel = maak("button", "instel", "⚙");
      instel.type = "button";
      instel.setAttribute("aria-label", `Adres van ${app.naam} instellen`);
      instel.onclick = () => vraagAdres(app);
      li.append(open, instel);
      return li;
    })
  );
  if (!lijst.length) $("tegels").append(maak("li", "", apps.length ? "Geen app gevonden." : "De lijst met apps kon niet laden."));
}

function vraagAdres(app) {
  gekozen = app;
  $("titel").textContent = app.naam;
  $("uitleg").textContent = "Plak het adres waarmee jij deze app opent. Het blijft op dit toestel. Leegmaken wist het.";
  $("adres").value = stand.adressen[app.id] ?? "";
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
  const adressen = { ...stand.adressen };
  if (adres) adressen[gekozen.id] = adres;
  else delete adressen[gekozen.id];
  bewaar({ ...stand, adressen });
  teken();
};

$("zoek").oninput = teken;
$("uit").onclick = () => {
  const link = maak("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(stand, null, 2)], { type: "application/json" }));
  link.download = "softwarefabriek-adressen.json";
  link.click();
  URL.revokeObjectURL(link.href);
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
  bewaar({ ...stand, adressen: { ...nieuw.adressen, ...stand.adressen } });
  $("melding").textContent = `${Object.keys(nieuw.adressen).length} adressen gelezen.`;
  teken();
};

try {
  const res = await fetch("../apps/overzicht.json", { cache: "no-cache" });
  if (res.ok) apps = (await res.json()).filter((a) => a.id !== "launcher");
} catch {
  // teken() toont de melding
}
teken();
