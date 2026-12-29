// Hoofdstijl (Lola) en de tien thema's van het themabord, met dezelfde namen en kleuren als Hey Lola.
export const THEMA_SLEUTEL = "softwarefabriek-thema-v1";
export const STANDAARD_THEMA = "lola";

const stipPatroon = (kleur) => `radial-gradient(${kleur} 1px, transparent 1px)`;
const roosterPatroon = (kleur) =>
  `linear-gradient(to right, ${kleur} 1px, transparent 1px), linear-gradient(to bottom, ${kleur} 1px, transparent 1px)`;

export const THEMAS = Object.freeze([
  {
    id: "lola",
    nummer: "00",
    name: "Lola",
    naam: "Lola",
    group: "style",
    description: "Standaard donkerblauw met teal en zacht violet",
    isLight: false,
    flowStyle: "standard",
    vars: {
      bg: "#0B1220",
      surface: "#16213A",
      surfaceAlt: "#1D2B4B",
      border: "rgba(148, 163, 184, 0.18)",
      text: "#F1F5F9",
      textMuted: "#94A3B8",
      accent: "#2DD4BF",
      accentContrast: "#042F2E",
      secondary: "#8B7CF6",
      radius: "14px",
      pattern: "none",
    },
  },
  {
    id: "kalmthoutse-natuur",
    nummer: "01",
    name: "Kalmthoutse Natuur",
    naam: "Kalmthoutse Natuur",
    group: "style",
    description: "Diep heide- en bosgroen met natuurlijk pad in Stroom",
    isLight: false,
    flowStyle: "nature",
    vars: {
      bg: "#0D1913",
      surface: "#15271E",
      surfaceAlt: "#1C3428",
      border: "rgba(134, 239, 172, 0.16)",
      text: "#ECFDF5",
      textMuted: "#9AC0AE",
      accent: "#4ADE80",
      accentContrast: "#052E16",
      secondary: "#A3E635",
      radius: "18px",
      pattern: stipPatroon("rgba(74, 222, 128, 0.06)"),
    },
  },
  {
    id: "cosmic-nebula",
    nummer: "02",
    name: "Cosmic Nebula",
    naam: "Cosmic Nebula",
    group: "style",
    description: "Diepe nachtruimte met sterrennevel en helder lila",
    isLight: false,
    flowStyle: "standard",
    vars: {
      bg: "#090A1A",
      surface: "#141733",
      surfaceAlt: "#1C2047",
      border: "rgba(167, 139, 250, 0.2)",
      text: "#F5F3FF",
      textMuted: "#A5A3C7",
      accent: "#A78BFA",
      accentContrast: "#1E103D",
      secondary: "#38BDF8",
      radius: "16px",
      pattern: stipPatroon("rgba(196, 181, 253, 0.08)"),
    },
  },
  {
    id: "premium-obsidian",
    nummer: "03",
    name: "Premium Obsidian",
    naam: "Premium Obsidian",
    group: "style",
    description: "Diepzwart obsidiaan met warm geborsteld goud",
    isLight: false,
    flowStyle: "deco",
    vars: {
      bg: "#0A0A0C",
      surface: "#151518",
      surfaceAlt: "#1E1E22",
      border: "rgba(234, 179, 8, 0.2)",
      text: "#FAFAFA",
      textMuted: "#A1A1AA",
      accent: "#EAB308",
      accentContrast: "#1C1402",
      secondary: "#FDE047",
      radius: "10px",
      pattern: "none",
    },
  },
  {
    id: "frosted-glass",
    nummer: "04",
    name: "Frosted Glass",
    naam: "Frosted Glass",
    group: "style",
    description: "Helder matglas met hoog contrast en koele tint",
    isLight: true,
    flowStyle: "standard",
    vars: {
      bg: "#EDF2F7",
      surface: "#FFFFFF",
      surfaceAlt: "#E2E8F0",
      border: "rgba(15, 23, 42, 0.12)",
      text: "#0F172A",
      textMuted: "#475569",
      accent: "#0369A1",
      accentContrast: "#FFFFFF",
      secondary: "#0EA5E9",
      radius: "16px",
      pattern: "none",
    },
  },
  {
    id: "cyberpunk-hud",
    nummer: "05",
    name: "Cyberpunk HUD",
    naam: "Cyberpunk HUD",
    group: "style",
    description: "Strakke nachtinterface met helder HUD-cyaan",
    isLight: false,
    flowStyle: "hud",
    vars: {
      bg: "#080B12",
      surface: "#111827",
      surfaceAlt: "#192236",
      border: "rgba(34, 211, 238, 0.24)",
      text: "#ECFEFF",
      textMuted: "#8FB2BE",
      accent: "#22D3EE",
      accentContrast: "#042F38",
      secondary: "#F472B6",
      radius: "6px",
      pattern: roosterPatroon("rgba(34, 211, 238, 0.04)"),
    },
  },
  {
    id: "nordic-minimalist",
    nummer: "06",
    name: "Nordic Minimalist",
    naam: "Nordic Minimalist",
    group: "style",
    description: "Zacht licht hout en papier met rustige lijnen",
    isLight: true,
    flowStyle: "standard",
    vars: {
      bg: "#F6F3EC",
      surface: "#FFFFFF",
      surfaceAlt: "#ECE7DC",
      border: "rgba(68, 64, 60, 0.14)",
      text: "#1C1917",
      textMuted: "#57534E",
      accent: "#0F766E",
      accentContrast: "#FFFFFF",
      secondary: "#B45309",
      radius: "12px",
      pattern: "none",
    },
  },
  {
    id: "eco-tech",
    nummer: "07",
    name: "Eco-Tech",
    naam: "Eco-Tech",
    group: "style",
    description: "Donker leisteen met energiezuinig smaragdgroen",
    isLight: false,
    flowStyle: "nature",
    vars: {
      bg: "#0C1615",
      surface: "#142422",
      surfaceAlt: "#1B312E",
      border: "rgba(16, 185, 129, 0.2)",
      text: "#F0FDF9",
      textMuted: "#92B8B0",
      accent: "#10B981",
      accentContrast: "#032419",
      secondary: "#2DD4BF",
      radius: "14px",
      pattern: "none",
    },
  },
  {
    id: "retro-futuristisch",
    nummer: "08",
    name: "Retro-Futuristisch",
    naam: "Retro-Futuristisch",
    group: "style",
    description: "Warm analoog donkerbruin met klassiek amber",
    isLight: false,
    flowStyle: "hud",
    vars: {
      bg: "#1A1512",
      surface: "#261F1A",
      surfaceAlt: "#332922",
      border: "rgba(245, 158, 11, 0.22)",
      text: "#FEF3C7",
      textMuted: "#C7B299",
      accent: "#F59E0B",
      accentContrast: "#241402",
      secondary: "#FB7185",
      radius: "8px",
      pattern: "none",
    },
  },
  {
    id: "sci-fi-operator",
    nummer: "09",
    name: "Sci-Fi Operator",
    naam: "Sci-Fi Operator",
    group: "style",
    description: "Commandocentrum met koel instrumentenblauw",
    isLight: false,
    flowStyle: "hud",
    vars: {
      bg: "#07111A",
      surface: "#0F2130",
      surfaceAlt: "#163046",
      border: "rgba(56, 189, 248, 0.22)",
      text: "#E0F2FE",
      textMuted: "#89AFC9",
      accent: "#38BDF8",
      accentContrast: "#042233",
      secondary: "#818CF8",
      radius: "8px",
      pattern: roosterPatroon("rgba(56, 189, 248, 0.04)"),
    },
  },
  {
    id: "art-deco",
    nummer: "10",
    name: "Art Deco",
    naam: "Art Deco",
    group: "style",
    description: "Diep smaragdgroen met geometrisch messing",
    isLight: false,
    flowStyle: "deco",
    vars: {
      bg: "#091A16",
      surface: "#112A24",
      surfaceAlt: "#183A32",
      border: "rgba(212, 175, 55, 0.26)",
      text: "#F7F5EE",
      textMuted: "#A7BEB7",
      accent: "#D4AF37",
      accentContrast: "#1A1403",
      secondary: "#34D399",
      radius: "6px",
      pattern: "none",
    },
  },
]);

export function statusKleurenVan(thema) {
  return thema.isLight
    ? { wacht: "#92400E", goed: "#065F46" }
    : { wacht: "#FBBF24", goed: "#34D399" };
}

export function themaVan(id) {
  if (typeof id !== "string") return THEMAS[0];
  return THEMAS.find((t) => t.id === id) ?? THEMAS[0];
}

export function leesThemaId(opslagWaarde) {
  if (typeof opslagWaarde !== "string") return STANDAARD_THEMA;
  const schoon = opslagWaarde.trim();
  return THEMAS.some((t) => t.id === schoon) ? schoon : STANDAARD_THEMA;
}

export function ontleedKleur(kleur, achtergrond = "#0B1220") {
  const bron = String(kleur ?? "").trim();
  const hex6 = /^#([0-9a-f]{6})$/i.exec(bron);
  if (hex6) {
    const h = hex6[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }
  const hex3 = /^#([0-9a-f]{3})$/i.exec(bron);
  if (hex3) {
    const [r, g, b] = hex3[1].split("").map((c) => parseInt(c + c, 16));
    return { r, g, b };
  }
  const rgba = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(bron);
  if (rgba) {
    const r = Number(rgba[1]);
    const g = Number(rgba[2]);
    const b = Number(rgba[3]);
    const a = rgba[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(rgba[4])));
    if (a >= 1) return { r, g, b };
    const onder = ontleedKleur(achtergrond);
    return {
      r: Math.round(r * a + onder.r * (1 - a)),
      g: Math.round(g * a + onder.g * (1 - a)),
      b: Math.round(b * a + onder.b * (1 - a)),
    };
  }
  throw new Error(`Onbekende kleurwaarde: ${bron}`);
}

function kanaalLineair(kanaal) {
  const v = kanaal / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function relatieveLuminantie(kleur, achtergrond) {
  const { r, g, b } = ontleedKleur(kleur, achtergrond);
  return 0.2126 * kanaalLineair(r) + 0.7152 * kanaalLineair(g) + 0.0722 * kanaalLineair(b);
}

export function contrastVerhouding(voorgrond, achtergrond) {
  const lAchter = relatieveLuminantie(achtergrond);
  const lVoor = relatieveLuminantie(voorgrond, achtergrond);
  return (Math.max(lVoor, lAchter) + 0.05) / (Math.min(lVoor, lAchter) + 0.05);
}

export function contrastParenVan(thema) {
  const { bg, surface, surfaceAlt, text, textMuted, accent, accentContrast } = thema.vars;
  const { wacht, goed } = statusKleurenVan(thema);
  const paren = [
    ["tekst op achtergrond", text, bg],
    ["tekst op kaart", text, surface],
    ["tekst op paneel", text, surfaceAlt],
    ["zachte tekst op achtergrond", textMuted, bg],
    ["zachte tekst op kaart", textMuted, surface],
    ["zachte tekst op paneel", textMuted, surfaceAlt],
    ["accent op achtergrond", accent, bg],
    ["accent op kaart", accent, surface],
    ["knoptekst op accent", accentContrast, accent],
    ["wacht-status op achtergrond", wacht, bg],
    ["wacht-status op kaart", wacht, surface],
    ["wacht-status op paneel", wacht, surfaceAlt],
    ["goed-status op achtergrond", goed, bg],
    ["goed-status op kaart", goed, surface],
    ["goed-status op paneel", goed, surfaceAlt],
  ];
  return paren.map(([naam, voorgrond, achtergrond]) => ({
    naam,
    voorgrond,
    achtergrond,
    verhouding: contrastVerhouding(voorgrond, achtergrond),
  }));
}

export function pasThemaToe(doc, id, { voorbeeld = false } = {}) {
  const thema = themaVan(id);
  const { bg, surface, surfaceAlt, border, text, textMuted, accent, accentContrast, secondary, radius, pattern } = thema.vars;
  const { wacht, goed } = statusKleurenVan(thema);
  const root = doc?.documentElement;
  if (!root) return thema;
  const schema = thema.isLight ? "light" : "dark";
  const vars = [
    ["--bg", bg],
    ["--kaart", surface],
    ["--paneel", surfaceAlt],
    ["--rand", border],
    ["--tekst", text],
    ["--zacht", textMuted],
    ["--teal", accent],
    ["--accent-tekst", accentContrast],
    ["--violet", secondary],
    ["--straal", radius],
    ["--patroon", pattern],
    ["--wacht", wacht],
    ["--goed", goed],
    ["--lola-bg", bg],
    ["--lola-surface", surface],
    ["--lola-surface-alt", surfaceAlt],
    ["--lola-border", border],
    ["--lola-text", text],
    ["--lola-text-muted", textMuted],
    ["--lola-accent", accent],
    ["--lola-accent-contrast", accentContrast],
    ["--lola-secondary", secondary],
    ["--lola-radius", radius],
    ["--lola-pattern", pattern],
  ];
  for (const [sleutel, waarde] of vars) root.style.setProperty(sleutel, waarde);
  root.style.colorScheme = schema;
  root.setAttribute("data-theme", thema.id);
  root.setAttribute("data-flow-style", thema.flowStyle);
  root.setAttribute("data-color-scheme", schema);
  root.setAttribute("data-voorbeeld", voorbeeld ? "ja" : "nee");

  const metaKleur = doc.querySelector?.('meta[name="theme-color"]');
  if (metaKleur) metaKleur.setAttribute("content", bg);
  const metaSchema = doc.querySelector?.('meta[name="color-scheme"]');
  if (metaSchema) metaSchema.setAttribute("content", schema);
  return thema;
}
