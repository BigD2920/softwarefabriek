// "Eerst nabootsen, dan pas oplossen": een bugtaak hoort te beginnen met wat je verwacht, wat je
// krijgt en een test die op de oude code faalt. Zonder dat bewijs weet niemand of de fix iets oplost.
const BUG_RE = /(?<![\p{L}\p{N}])(bugs?|bugfix|fix(?:t|en)?|kapot|crash(?:t|es)?|regressie|foutmelding|defect|werkt niet(?: meer)?|loopt vast|loopt steeds vast|doet niets)(?![\p{L}\p{N}])/iu;

/** Gaat deze opdracht over iets dat stuk is (en dus niet over een nieuwe functie)? */
export function isBugTask(text) {
  return BUG_RE.test(String(text || ""));
}

const field = name => new RegExp(`(?:^|\\n)[\\s>*#\\-\\d.]*${name}[*_]*\\s*:[*_]*[ \\t]*\\S`, "i");
const FIELDS = [["verwacht", field("Verwacht")], ["gekregen", field("Gekregen")], ["een test die nu faalt", field("Falende test")]];

/** Welke bewijsregels ontbreken in het plan? Leeg = compleet. */
export function missingRepro(plan) {
  return FIELDS.filter(([, re]) => !re.test(String(plan || ""))).map(([name]) => name);
}

/** Waarschuwing bij de goedkeuring, of "" als er niets aan de hand is. De eigenaar beslist zelf. */
export function reproWarning(task, plan) {
  if (!plan || !isBugTask(task)) return "";
  const missing = missingRepro(plan);
  return missing.length ? `Dit lijkt een bug, maar het plan bootst hem niet na. Ontbreekt: ${missing.join(", ")}.` : "";
}

export const reproPlanRules = task => isBugTask(task) ? `

Dit is een bug. Begin je plan met deze drie regels, elk op een eigen regel:
Verwacht: wat er hoort te gebeuren
Gekregen: wat er nu gebeurt, met bestand en functie waar het misgaat
Falende test: testbestand en testnaam die op de huidige code faalt en na de fix slaagt
Kan je de oorzaak niet aanwijzen, zeg dat dan en stel geen fix voor.` : "";

export const reproRunRules = task => isBugTask(task) ? `
7. Dit is een bug: schrijf eerst de regressietest uit het plan en daarna pas de fix. Leg in het overzicht uit waarom die test op de oude code faalt. Je hebt hem niet gedraaid: zeg dat er ook bij.` : "";
