// Eén set werkstroom-gegevens voor de launcher. Alle weergaven (skins) krijgen
// alleen deze gegevens; ze bedenken of veranderen niets zelf.
export const STAPPEN = [
  { id: "jij", naam: "Jij", doet: "jezelf", wat: "Bepaal wat er moet gebeuren en start de stap." },
  { id: "lola", naam: "Lola", doet: "de AI-assistent", wat: "Helpt met ideeën, fouten en opdrachten." },
  { id: "leiding", naam: "Leiding", doet: "de eigenaar", wat: "Geeft goedkeuring en prioriteit." },
  { id: "bouwers", naam: "Bouwers", doet: "de AI's", wat: "Bouwt en test de code." },
  { id: "controle", naam: "Controle", doet: "een andere AI", wat: "Kijkt kritisch naar het resultaat." },
  { id: "klaar", naam: "Klaar", doet: "iedereen", wat: "De stap is afgerond en opgeleverd." }
];

export const STATUSEN = ["klaar", "begon", "wacht op jou", "wachtend"];

export const leesWerkstroom = () => {
  const lokaal = {};
  try {
    const ruw = JSON.parse(localStorage.getItem("softwarefabriek-werkstroom-v1") || "{}");
    for (const s of STAPPEN) {
      const st = ruw[s.id];
      if (st && STATUSEN.includes(st.status)) lokaal[s.id] = { ...s, status: st.status };
      else lokaal[s.id] = { ...s, status: "wachtend" };
    }
  } catch {
    for (const s of STAPPEN) lokaal[s.id] = { ...s, status: "wachtend" };
  }
  return lokaal;
};

export const bewaarWerkstroom = (werkstroom) => {
  try {
    localStorage.setItem("softwarefabriek-werkstroom-v1", JSON.stringify(werkstroom));
  } catch {
    // Geen opslag: de launcher werkt, maar onthoudt de status niet.
  }
};

export const zetStatus = (werkstroom, id, status) => {
  if (!STATUSEN.includes(status)) return werkstroom;
  const nieuw = { ...werkstroom, [id]: { ...werkstroom[id], status } };
  bewaarWerkstroom(nieuw);
  return nieuw;
};
