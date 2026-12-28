// Bronmodule voor de kaartenscherm (JobHunter #446).
// Geen DOM, geen netwerk, alleen pure functies. Testbaar met Node.
'use strict';

const VERZONKEN_GEDEELTE = '';

// Voorbeeldgegevens (alleen verzonnen, nooit echte vacatures of bedrijven).
const VOORBEELD_VACATURES = [
  { id: 'v1', titel: 'Medewerker klantenservice', gemeente: 'Amsterdam', reistijdMin: 22, loonVan: 2300, loonTot: 2800, kanaal: 'Mail', score: 82, deadline: '2027-01-15', bron: 'vacaturebank.nl' },
  { id: 'v2', titel: 'Administratief medewerker', gemeente: 'Utrecht', reistijdMin: 35, loonVan: 2100, loonTot: 2600, kanaal: 'Formulier', score: 76, deadline: '2027-01-10', bron: 'indeed.nl' },
  { id: 'v3', titel: 'Magazijnmedewerker', gemeente: 'Rotterdam', reistijdMin: 18, loonVan: 2050, loonTot: 2450, kanaal: 'Mail', score: 68, deadline: '2027-01-08', bron: 'vacaturebank.nl' },
  { id: 'v4', titel: 'Schoonmaker kantoor', gemeente: 'Den Haag', reistijdMin: 12, loonVan: 1900, loonTot: 2200, kanaal: 'Formulier', score: 71, deadline: '2027-01-20', bron: 'werk.nl' },
  { id: 'v5', titel: 'Chauffeur bezorger', gemeente: 'Eindhoven', reistijdMin: 8, loonVan: 2200, loonTot: 2700, score: 88, deadline: '2027-01-05', bron: 'linkedin.com' },
  { id: 'v6', titel: 'Medewerker receptie', gemeente: 'Amsterdam', reistijdMin: 45, loonVan: 2000, loonTot: 2400, kanaal: 'Mail', score: 59, deadline: '2027-01-12', bron: 'vacaturebank.nl' },
  { id: 'v7', titel: 'Packer nachtdienst', gemeente: 'Tilburg', reistijdMin: 28, loonVan: 2050, loonTot: 2500, kanaal: 'Formulier', score: 63, deadline: '2027-01-09', bron: 'indeed.nl' },
  { id: 'v8', titel: 'Allround werknemer', gemeente: 'Groningen', reistijdMin: 55, loonVan: 1950, loonTot: 2350, kanaal: 'Mail', score: 54, deadline: '2027-01-18', bron: 'werk.nl' },
];

const STATUSSEN = Object.freeze({ nieuw: 'nieuw', goedgekeurd: 'goedgekeurd', afgewezen: 'afgewezen', later: 'later' });

function lees() {
  return VOORBEELD_VACATURES.map((v) => ({ ...v, status: STATUSSEN.nieuw }));
}

function beslis(jobs, id, keuze) {
  if (![STATUSSEN.goedgekeurd, STATUSSEN.afgewezen, STATUSSEN.later].includes(keuze)) throw new Error('Ongeldige keuze: ' + keuze);
  const job = jobs.find((j) => j.id === id);
  if (!job) throw new Error('Vacature niet gevonden: ' + id);
  const kopie = jobs.map((j) => (j.id === id ? { ...j, status: keuze, beslistOp: new Date().toISOString() } : j));
  return kopie;
}

function ongedaanMaken(jobs, id) {
  return jobs.map((j) => (j.id === id ? { ...j, status: STATUSSEN.nieuw, beslistOp: undefined } : j));
}

function filter(jobs, { reistijdMax, loonMin, kanaal }) {
  return jobs.filter((j) => {
    if (reistijdMax != null && j.reistijdMin > reistijdMax) return false;
    if (loonMin != null && (j.loonVan == null || j.loonVan < loonMin)) return false;
    if (kanaal && j.kanaal !== kanaal) return false;
    return true;
  });
}

module.exports = { lees, beslis, ongedaanMaken, filter, STATUSSEN, VOORBEELD_VACATURES };
