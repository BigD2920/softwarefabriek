// Fail-closed IPC-client voor de Tauri v2 updater in launcher/native (#672, Stap 2A).
// Bevat uitsluitend de openbare minisign-sleutel (nooit geheime sleutels) en het vaste HTTPS-endpoint.
// Installeert nooit zonder expliciete gebruikersbevestiging en weigert downgrades of onverifieerde payloads.

export const UPDATER_KEY_ID = "D95982211EC0CC5E";

export const UPDATER_PUBKEY_B64 =
  "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEQ5NTk4MjIxMUVDMENDNUUKUldSZXpNQWVJWUpaMmZZQzgxSlJjK1VDc0hPcGh3MXJiNk1YNkpDVjZlaVNQYmJoT0hqQzhTSFoK";

export const UPDATER_ENDPOINTS = Object.freeze([
  "https://github.com/BigD2920/softwarefabriek/releases/latest/download/latest.json"
]);

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function leesSemver(raw) {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const m = SEMVER_RE.exec(raw);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Vergelijkt twee strikte x.y.z-versies. Geeft 1 als doel nieuwer is, 0 bij gelijk, -1 bij ouder, of null bij ongeldig. */
export function vergelijkSemver(huidig, doel) {
  const a = leesSemver(huidig);
  const b = leesSemver(doel);
  if (!a || !b) return null;
  for (let i = 0; i < 3; i++) {
    if (b[i] > a[i]) return 1;
    if (b[i] < a[i]) return -1;
  }
  return 0;
}

function schoneNotitie(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim().slice(0, 600);
}

/** Valideert de respons van Rust `check_native_update` fail-closed. */
export function valideerUpdateMelding(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.available !== "boolean") return null;
  if (!leesSemver(raw.currentVersion)) return null;

  if (!raw.available) {
    return Object.freeze({
      status: "actueel",
      currentVersion: raw.currentVersion,
      version: raw.currentVersion,
      notes: ""
    });
  }

  if (raw.signatureVerified !== true) return null;
  if (vergelijkSemver(raw.currentVersion, raw.version) !== 1) return null;

  return Object.freeze({
    status: "beschikbaar",
    currentVersion: raw.currentVersion,
    version: raw.version,
    notes: schoneNotitie(raw.notes)
  });
}

export async function controleerNativeUpdate(invoke) {
  if (typeof invoke !== "function") {
    return Object.freeze({
      status: "niet-gekoppeld",
      currentVersion: null,
      version: null,
      notes: ""
    });
  }
  try {
    const raw = await invoke("check_native_update");
    const geldig = valideerUpdateMelding(raw);
    if (!geldig) {
      return Object.freeze({
        status: "fout",
        currentVersion: null,
        version: null,
        notes: ""
      });
    }
    return geldig;
  } catch {
    return Object.freeze({
      status: "fout",
      currentVersion: null,
      version: null,
      notes: ""
    });
  }
}

export async function installeerNativeUpdate(invoke, { version, bevestigd } = {}) {
  if (typeof invoke !== "function") {
    return Object.freeze({ status: "niet-gekoppeld", version: null, restarted: false });
  }
  if (bevestigd !== true || !leesSemver(version)) {
    return Object.freeze({ status: "geweigerd", version: null, restarted: false });
  }
  try {
    const res = await invoke("install_native_update", { expectedVersion: version });
    if (!res || res.installed !== true) {
      return Object.freeze({ status: "fout", version, restarted: false });
    }
    return Object.freeze({
      status: "geinstalleerd",
      version,
      restarted: res.restarted === true
    });
  } catch {
    return Object.freeze({ status: "fout", version, restarted: false });
  }
}

export function maakUpdaterStatus(resultaat) {
  if (!resultaat || typeof resultaat !== "object") {
    return "Updatestatus onbekend.";
  }
  switch (resultaat.status) {
    case "niet-gekoppeld":
      return "Automatische updater is nog niet gekoppeld op dit toestel.";
    case "actueel":
      return `Je gebruikt de nieuwste versie (v${resultaat.currentVersion}).`;
    case "beschikbaar":
      return `Ondertekende update beschikbaar: v${resultaat.version} (huidige versie v${resultaat.currentVersion}).`;
    case "geinstalleerd":
      return resultaat.restarted
        ? `Update v${resultaat.version} geïnstalleerd; de app start opnieuw op.`
        : `Update v${resultaat.version} geïnstalleerd; herstart de app om de nieuwe versie te gebruiken.`;
    case "geweigerd":
      return "Update niet gestart: expliciete bevestiging en geldige versie vereist.";
    default:
      return "Updatecontrole of installatie mislukt; je huidige versie en gegevens blijven ongewijzigd.";
  }
}
