// Automatische overloop van vrije AI's naar andere projecten als Hey Lola < 2 vrije taken heeft (#594).
// Respecteert altijd de geheugenrem, PERPOT-limiet en het niet-dubbel-claimen (`bezig: <naam>`).

export const LOLA_OVERLOOP_DREMPEL = 2;

/**
 * Kiest het volgende werk voor één vrije AI.
 * - Als de geheugenrem actief is of er geen vrije sloten zijn: pauzeer.
 * - Als Hey Lola >= 2 vrije taken heeft: blijf op Hey Lola (overloop: false).
 * - Als Hey Lola 1 vrije taak heeft: geef die taak uit én markeer overloop: true voor overige AI's.
 * - Als Hey Lola 0 vrije taken heeft: schakel direct over op de vaste volgorde van overige projecten.
 */
export function kiesProjectMetOverloop({
  lolaVrij = [],
  overigeBouw = [],
  isVrij = () => true,
  vrijeSloten = 1,
  geheugenOk = true,
} = {}) {
  if (!geheugenOk) return { soort: 'pauze', reden: 'geheugenrem', overloop: false, taak: null };
  if (Number(vrijeSloten) <= 0) return { soort: 'pauze', reden: 'perpot-limiet', overloop: false, taak: null };

  const vrijLola = lolaVrij.filter(x => x && isVrij(x.t ?? x));
  const vrijOverig = overigeBouw.filter(x => x != null && isVrij(x));
  const overloopNodig = vrijLola.length < LOLA_OVERLOOP_DREMPEL;

  if (vrijLola.length > 0) {
    return {
      soort: 'hey-lola',
      overloop: overloopNodig,
      taak: vrijLola[0],
      overloopKandidaten: overloopNodig ? vrijOverig : [],
    };
  }
  if (vrijOverig.length > 0) {
    return {
      soort: 'overloop',
      overloop: true,
      taak: vrijOverig[0],
      overloopKandidaten: vrijOverig.slice(1),
    };
  }
  return { soort: 'geen', overloop: overloopNodig, taak: null, overloopKandidaten: [] };
}

/**
 * Verdeelt vrije taken over meerdere vrije AI's zonder dubbel te claimen.
 * Zodra Hey Lola < 2 vrije taken heeft, stromen de overige vrije AI's direct door naar
 * De Softwarefabriek, StudyBuddy en JobHunter in de vaste volgorde.
 */
export function verdeelOverVrijeAis({
  vrijeAis = [],
  lolaVrij = [],
  overigeBouw = [],
  perPotLimiet = 1,
  geheugenOk = true,
  bezigIds = new Set(),
} = {}) {
  if (!geheugenOk || Number(perPotLimiet) <= 0) return [];

  const bezet = new Set([...bezigIds].map(String));
  const toewijzingen = [];
  const aantalPerAi = new Map();

  for (const ai of vrijeAis) {
    const huidig = aantalPerAi.get(ai) || 0;
    const vrijeSloten = perPotLimiet - huidig;
    if (vrijeSloten <= 0) continue;

    const keuze = kiesProjectMetOverloop({
      lolaVrij,
      overigeBouw,
      isVrij: (t) => !bezet.has(String(t)),
      vrijeSloten,
      geheugenOk,
    });
    if (!keuze.taak) continue;

    const sleutel = String(keuze.taak.t ?? keuze.taak);
    bezet.add(sleutel);
    aantalPerAi.set(ai, huidig + 1);
    toewijzingen.push({
      ai,
      soort: keuze.soort,
      taak: keuze.taak,
      overloop: keuze.overloop,
    });
  }

  return toewijzingen;
}
