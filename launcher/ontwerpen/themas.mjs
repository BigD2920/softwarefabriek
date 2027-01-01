// Zuivere 5-thema's (A-D uit JobHunter ontwerpen + E Lola) en privacyveilige ontwerpoverdracht.
// Geen DOM, geen netwerk, geen Firebase/sleutels, geen persoonlijke gegevens of vrije tekst in de export.

export const OVERDRACHT_SCHEMA = "softwarefabriek.ontwerpoverdracht.v1";

export const THEMA_BESLISSINGEN = Object.freeze([
  "nieuw",
  "bewaren",
  "meer_zoals_dit",
  "verfijnen",
  "afwijzen",
  "goedkeuren_voor_bouw"
]);

const SCHAAL_GROOTTE = Object.freeze({
  sm: "14.5px",
  md: "15.5px",
  lg: "17px"
});

const SERIF_KOP = "Georgia, 'Times New Roman', serif";
const SANS_KOP = "system-ui, -apple-system, 'Segoe UI', sans-serif";

const vriesThema = t => Object.freeze({
  ...t,
  swatch: Object.freeze([...t.swatch]),
  tokens: Object.freeze({ ...t.tokens })
});

export const THEMAS = Object.freeze([
  vriesThema({
    id: "folio",
    code: "A",
    label: "A — Folio Focus",
    shortLabel: "Folio",
    tagline: "Licht redactioneel papier met donkere smalle iconenrail en terracotta accent.",
    sourceRef: "apps/jobhunter/ontwerpen/index.html (theme=folio)",
    isDark: false,
    supportsMascot: false,
    radiusPx: 15,
    swatch: ["#f4ede3", "#16191d", "#963f2d"],
    tokens: {
      bgCanvas: "#f4ede3",
      bgSurface: "#fffaf4",
      bgElevated: "#ebdfd0",
      borderSubtle: "#cdbeb0",
      borderStrong: "#b09d8b",
      textPrimary: "#30251e",
      textSecondary: "#4d3f35",
      textMuted: "#66594e",
      accent: "#963f2d",
      accentHover: "#7c3223",
      accentSoft: "#f1d8cc",
      accentFg: "#fffaf4",
      accentSecondary: "#c76c47",
      railBg: "#16191d",
      railInk: "#b9c0c8",
      railActive: "#ffbf8f",
      railActiveBg: "rgba(255, 191, 143, 0.14)",
      radiusCard: "15px",
      radiusControl: "10px",
      headingFont: SERIF_KOP
    }
  }),
  vriesThema({
    id: "signal",
    code: "B",
    label: "B — Signal Terminal",
    shortLabel: "Signal",
    tagline: "Donker mat houtskool met strakke 7px hoeken, functioneel oranje en rustig ritme.",
    sourceRef: "apps/jobhunter/ontwerpen/index.html (theme=signal)",
    isDark: true,
    supportsMascot: false,
    radiusPx: 7,
    swatch: ["#171a1d", "#202529", "#ff9e50"],
    tokens: {
      bgCanvas: "#171a1d",
      bgSurface: "#202529",
      bgElevated: "#282e32",
      borderSubtle: "#384046",
      borderStrong: "#495157",
      textPrimary: "#f4f3ef",
      textSecondary: "#d4d9dd",
      textMuted: "#b4bdc4",
      accent: "#ff9e50",
      accentHover: "#ffb273",
      accentSoft: "#4b3324",
      accentFg: "#22150b",
      accentSecondary: "#ffb870",
      railBg: "#121518",
      railInk: "#9aa4ac",
      railActive: "#ff9e50",
      railActiveBg: "rgba(255, 158, 80, 0.16)",
      radiusCard: "7px",
      radiusControl: "6px",
      headingFont: SANS_KOP
    }
  }),
  vriesThema({
    id: "nordic",
    code: "C",
    label: "C — Nordic Lola",
    shortLabel: "Nordic",
    tagline: "Licht bosgroen en crème met zachte 22px hoeken en optionele Keeshond-accentuering.",
    sourceRef: "apps/jobhunter/ontwerpen/index.html (theme=nordic)",
    isDark: false,
    supportsMascot: true,
    radiusPx: 22,
    swatch: ["#eef0e5", "#fcf9ef", "#2f5c46"],
    tokens: {
      bgCanvas: "#eef0e5",
      bgSurface: "#fcf9ef",
      bgElevated: "#dce4d6",
      borderSubtle: "#b7c5b7",
      borderStrong: "#96ab99",
      textPrimary: "#253930",
      textSecondary: "#3b5247",
      textMuted: "#52665a",
      accent: "#2f5c46",
      accentHover: "#234735",
      accentSoft: "#d8e6d9",
      accentFg: "#fffdf1",
      accentSecondary: "#4c8066",
      railBg: "#1b2922",
      railInk: "#b1c4b7",
      railActive: "#a7d4b6",
      railActiveBg: "rgba(167, 212, 182, 0.16)",
      radiusCard: "22px",
      radiusControl: "14px",
      headingFont: SERIF_KOP
    }
  }),
  vriesThema({
    id: "lounge",
    code: "D",
    label: "D — Lounge Ink",
    shortLabel: "Lounge",
    tagline: "Donker aubergine en gedempt roze met warme serif-titels en optionele Keeshond.",
    sourceRef: "apps/jobhunter/ontwerpen/index.html (theme=lounge)",
    isDark: true,
    supportsMascot: true,
    radiusPx: 13,
    swatch: ["#251a27", "#342639", "#f0a3b8"],
    tokens: {
      bgCanvas: "#251a27",
      bgSurface: "#342639",
      bgElevated: "#412f45",
      borderSubtle: "#5c4559",
      borderStrong: "#73586f",
      textPrimary: "#fff3ec",
      textSecondary: "#e5d1e2",
      textMuted: "#ccb4c9",
      accent: "#f0a3b8",
      accentHover: "#f5b8c9",
      accentSoft: "#5e3a51",
      accentFg: "#2a1726",
      accentSecondary: "#d98fa7",
      railBg: "#1a121c",
      railInk: "#c1a8be",
      railActive: "#f0a3b8",
      railActiveBg: "rgba(240, 163, 184, 0.16)",
      radiusCard: "13px",
      radiusControl: "9px",
      headingFont: SERIF_KOP
    }
  }),
  vriesThema({
    id: "lola",
    code: "E",
    label: "E — Lola Basis",
    shortLabel: "Lola",
    tagline: "Donkerblauw hoofdthema met teal, violet en optionele Keeshond.",
    sourceRef: "apps/hey-lola/docs/ontwerp/ONTWERP.md",
    isDark: true,
    supportsMascot: true,
    radiusPx: 16,
    swatch: ["#0b1220", "#111a2b", "#2dd4bf"],
    tokens: {
      bgCanvas: "#0b1220",
      bgSurface: "#111a2b",
      bgElevated: "#16213a",
      borderSubtle: "#22304d",
      borderStrong: "#34476e",
      textPrimary: "#e8edf7",
      textSecondary: "#c1cee4",
      textMuted: "#93a4c3",
      accent: "#2dd4bf",
      accentHover: "#5eead4",
      accentSoft: "rgba(45, 212, 191, 0.14)",
      accentFg: "#071b19",
      accentSecondary: "#8b7cf6",
      railBg: "#080e1a",
      railInk: "#8fa3c4",
      railActive: "#2dd4bf",
      railActiveBg: "rgba(45, 212, 191, 0.14)",
      radiusCard: "16px",
      radiusControl: "10px",
      headingFont: SANS_KOP
    }
  })
]);

export const STANDAARD_VOORKEUR = Object.freeze({
  themeId: "folio",
  fontScale: "md",
  showMascot: true
});

// Expliciete openbare app-ID's uit apps/overzicht.json. Geen willekeurige slug of privé-app.
// 'softwarefabriek' is de publieke ontwerpalias voor launcher; TeamPulse en plan-only apps zijn uitgesloten.
const OPENBARE_APP_IDS = Object.freeze(["hey-lola", "the-council", "launcher", "softwarefabriek", "jobhunter", "studybuddy", "sneakpeak", "webshop-projectplanner"]);
const geldigAppId = v => typeof v === "string" && OPENBARE_APP_IDS.includes(v);
const MAX_BEOORDELINGEN = 50;
const PRIVACY_GARANTIE = "Bevat uitsluitend thematokens en gestructureerde scores — geen persoonsgegevens, vrije tekst of vacatures.";
const record = v => v !== null && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const eigenWaarde = (v, k) => {
  if (v === null || typeof v !== "object") return undefined;
  const d = Object.getOwnPropertyDescriptor(v, k);
  return d && Object.hasOwn(d, "value") ? d.value : undefined;
};
const geldigeDatum = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const geldigeScore = n => Number.isInteger(n) && n >= 0 && n <= 5 ? n : 0;

export function themaOpId(id) {
  return THEMAS.find(t => t.id === id) ?? THEMAS[0];
}

export function normaliseerThemaVoorkeur(ruw) {
  if (!ruw || typeof ruw !== "object") return { ...STANDAARD_VOORKEUR };
  const themeId = THEMAS.some(t => t.id === ruw.themeId) ? ruw.themeId : STANDAARD_VOORKEUR.themeId;
  const fontScale = typeof ruw.fontScale === "string" && Object.hasOwn(SCHAAL_GROOTTE, ruw.fontScale)
    ? ruw.fontScale
    : STANDAARD_VOORKEUR.fontScale;
  const showMascot = typeof ruw.showMascot === "boolean" ? ruw.showMascot : STANDAARD_VOORKEUR.showMascot;
  return { themeId, fontScale, showMascot };
}

export function cssVariabelenVoor(ruwVoorkeur) {
  const voorkeur = normaliseerThemaVoorkeur(ruwVoorkeur);
  const t = themaOpId(voorkeur.themeId).tokens;
  return {
    "--bg-canvas": t.bgCanvas,
    "--bg-surface": t.bgSurface,
    "--bg-elevated": t.bgElevated,
    "--border-subtle": t.borderSubtle,
    "--border-strong": t.borderStrong,
    "--text-primary": t.textPrimary,
    "--text-secondary": t.textSecondary,
    "--text-muted": t.textMuted,
    "--accent": t.accent,
    "--accent-hover": t.accentHover,
    "--accent-soft": t.accentSoft,
    "--accent-fg": t.accentFg,
    "--accent-secondary": t.accentSecondary,
    "--rail-bg": t.railBg,
    "--rail-ink": t.railInk,
    "--rail-active": t.railActive,
    "--rail-active-bg": t.railActiveBg,
    "--radius-card": t.radiusCard,
    "--radius-control": t.radiusControl,
    "--font-display": t.headingFont,
    "--font-size-root": SCHAAL_GROOTTE[voorkeur.fontScale]
  };
}

/**
 * Bouwt een privacyveilig overdrachtspakket voor andere AI's.
 * Stript alle vrije tekst, vacatures, profiel- of accountvelden en behoudt uitsluitend
 * canonieke thematokens en gestructureerde beoordelingsvelden.
 */
export function bouwOntwerpOverdracht(invoer = {}) {
  try {
    if (!record(invoer)) return null;
    const appId = eigenWaarde(invoer, "appId"), datum = eigenWaarde(invoer, "datum");
    if (!geldigAppId(appId) || !geldigeDatum(datum)) return null;
    const voorkeur = eigenWaarde(invoer, "voorkeur");
    const schoonVoorkeur = normaliseerThemaVoorkeur({
      themeId: eigenWaarde(voorkeur, "themeId"),
      fontScale: eigenWaarde(voorkeur, "fontScale"),
      showMascot: eigenWaarde(voorkeur, "showMascot")
    });
    const beoordelingen = eigenWaarde(invoer, "beoordelingen") ?? [];
    if (!Array.isArray(beoordelingen) || beoordelingen.length > MAX_BEOORDELINGEN) return null;
    const perThema = new Map();
    for (let i = 0; i < beoordelingen.length; i++) {
      const item = eigenWaarde(beoordelingen, String(i));
      if (!record(item)) continue;
      const themeId = eigenWaarde(item, "themeId");
      if (!THEMAS.some(t => t.id === themeId)) continue;
      const beslissing = eigenWaarde(item, "beslissing");
      perThema.set(themeId, {
        favoriet: eigenWaarde(item, "favoriet") === true,
        scores: {
          helderheid: geldigeScore(eigenWaarde(item, "scoreHelderheid")),
          stijl: geldigeScore(eigenWaarde(item, "scoreStijl")),
          gemak: geldigeScore(eigenWaarde(item, "scoreGemak"))
        },
        // Een beoordelingslabel is uitsluitend een ontwerpvoorstel, geen productievrijgave.
        beslissing: THEMA_BESLISSINGEN.includes(beslissing) ? beslissing : "nieuw"
      });
    }
    return {
      schemaVersion: OVERDRACHT_SCHEMA,
      appId,
      gegenereerdOp: datum,
      gekozenThema: schoonVoorkeur.themeId,
      lettergrootte: schoonVoorkeur.fontScale,
      keeshondMascotteAan: schoonVoorkeur.showMascot && themaOpId(schoonVoorkeur.themeId).supportsMascot,
      privacyGarantie: PRIVACY_GARANTIE,
      themas: THEMAS.map(t => ({
        id: t.id,
        code: t.code,
        label: t.label,
        isDark: t.isDark,
        supportsMascot: t.supportsMascot,
        radiusPx: t.radiusPx,
        sourceRef: t.sourceRef,
        tokens: { ...t.tokens },
        beoordeling: perThema.get(t.id) ?? {
          favoriet: false,
          scores: { helderheid: 0, stijl: 0, gemak: 0 },
          beslissing: "nieuw"
        }
      }))
    };
  } catch {
    return null;
  }
}

// Vergelijk een extern pakket met een opnieuw opgebouwd canoniek exemplaar.
// Alleen exacte eigen datavelden tellen (geen getters, symbols, prototypes of extra vrije velden).
function exactCanoniek(ruw, canon) {
  if (canon === null || typeof canon !== "object") return Object.is(ruw, canon);
  if (Array.isArray(canon)) {
    if (!Array.isArray(ruw) || Object.getPrototypeOf(ruw) !== Array.prototype || ruw.length !== canon.length) return false;
  } else if (!record(ruw)) return false;
  const verwacht = Reflect.ownKeys(canon), werkelijk = Reflect.ownKeys(ruw);
  if (verwacht.length !== werkelijk.length || werkelijk.some(k => !verwacht.includes(k))) return false;
  return verwacht.every(k => {
    const d = Object.getOwnPropertyDescriptor(ruw, k);
    return d && Object.hasOwn(d, "value") && exactCanoniek(d.value, canon[k]);
  });
}

// De renderer leest niet rechtstreeks uit onbetrouwbare labels/tokens/metadata.
function schoonPakket(pakket) {
  if (!record(pakket) || eigenWaarde(pakket, "schemaVersion") !== OVERDRACHT_SCHEMA) return null;
  const themas = eigenWaarde(pakket, "themas");
  if (!Array.isArray(themas) || themas.length !== THEMAS.length) return null;
  const beoordelingen = [];
  for (let i = 0; i < THEMAS.length; i++) {
    const thema = eigenWaarde(themas, String(i));
    const beoordeling = eigenWaarde(thema, "beoordeling"), scores = eigenWaarde(beoordeling, "scores");
    if (!record(thema) || !record(beoordeling) || !record(scores)) return null;
    beoordelingen.push({
      themeId: eigenWaarde(thema, "id"),
      favoriet: eigenWaarde(beoordeling, "favoriet"),
      scoreHelderheid: eigenWaarde(scores, "helderheid"),
      scoreStijl: eigenWaarde(scores, "stijl"),
      scoreGemak: eigenWaarde(scores, "gemak"),
      beslissing: eigenWaarde(beoordeling, "beslissing")
    });
  }
  const schoon = bouwOntwerpOverdracht({
    appId: eigenWaarde(pakket, "appId"),
    datum: eigenWaarde(pakket, "gegenereerdOp"),
    voorkeur: {
      themeId: eigenWaarde(pakket, "gekozenThema"),
      fontScale: eigenWaarde(pakket, "lettergrootte"),
      showMascot: eigenWaarde(pakket, "keeshondMascotteAan")
    },
    beoordelingen
  });
  return schoon && exactCanoniek(pakket, schoon) ? schoon : null;
}

export function formateerOverdrachtMarkdown(ruwPakket) {
  let pakket;
  try { pakket = schoonPakket(ruwPakket); } catch { return ""; }
  if (!pakket) return "";
  const regels = [
    `# De Softwarefabriek — Ontwerpoverdracht (${pakket.appId})`,
    "",
    `- Datum: ${pakket.gegenereerdOp}`,
    `- Gekozen thema: \`${pakket.gekozenThema}\` · Lettergrootte: \`${pakket.lettergrootte}\` · Keeshond-mascotte: ${pakket.keeshondMascotteAan ? "aan" : "uit"}`,
    `- Privacy: ${pakket.privacyGarantie}`,
    "",
    "| Thema | Modus | Radius | Canvas | Accent | Favoriet | Scores (H/S/G) | Beslissing |",
    "|---|---|---|---|---|---|---|---|"
  ];
  for (const t of pakket.themas) {
    const s = t.beoordeling.scores;
    regels.push(
      `| ${t.label} | ${t.isDark ? "donker" : "licht"} | ${t.radiusPx}px | \`${t.tokens.bgCanvas}\` | \`${t.tokens.accent}\` | ${t.beoordeling.favoriet ? "ja" : "nee"} | ${s.helderheid}/${s.stijl}/${s.gemak} | ${t.beoordeling.beslissing} |`
    );
  }
  return regels.join("\n") + "\n";
}
