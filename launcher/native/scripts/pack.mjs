// Pakketbouw: uitsluitend vaste canonical runtimebestanden, géén repo-tree, gebruikersbestanden of privé-URLs.
import { readFile, writeFile, mkdir, rm, rename, lstat, realpath } from "node:fs/promises";
import { dirname, join, relative, resolve, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const NATIVE = fileURLToPath(new URL("../", import.meta.url));
const VAST = ["launcher/index.html", "launcher/kern.mjs", "launcher/scherm.mjs", "apps/overzicht.json"];
const EXTRA = ["launcher/werkstroom.mjs", "studio-kit/studio-kit.css", "studio-kit/studio-kit.js",
  "launcher/ontwerpen/kern.mjs", "launcher/ontwerpen/galerij.mjs", "launcher/ontwerpen/galerij.css"];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
const HOOK = '<script type="module" src="scherm.mjs"></script>';
const HASH = bytes => createHash("sha256").update(bytes).digest("hex");

async function lees(root, pad, verplicht = true) {
  if (!/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(pad) || pad.split("/").some(d => d === "." || d === "..")) throw new Error("Onveilig pakketpad");
  try {
    let naam = root;
    for (const [i, deel] of pad.split("/").entries()) {
      naam = join(naam, deel);
      const stat = await lstat(naam);
      if (stat.isSymbolicLink() || await realpath(naam) !== naam ||
          (i === pad.split("/").length - 1 ? !stat.isFile() : !stat.isDirectory())) throw new Error("Onveilig pakketbestand");
      if (stat.isFile() && stat.size > 2 * 1024 * 1024) throw new Error("Pakketbestand te groot");
    }
    return await readFile(naam);
  } catch (e) {
    if (!verplicht && e.code === "ENOENT") return null;
    throw e;
  }
}
function controleerGebundeldeImports(bestanden) {
  function vereist(pad,spec) {
    if (!spec.startsWith("./") && !spec.startsWith("../") && !/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(spec)) throw new Error("Onbekend runtime-importpad");
    const doel=posix.normalize(posix.join(posix.dirname(pad),spec));
    if (doel.startsWith("../") || !bestanden.has(doel)) throw new Error("Runtime-import ontbreekt in vaste package-allowlist: "+doel);
  }
  for(const [pad,bytes] of bestanden) {
    if (/\.(?:mjs|js)$/.test(pad)) {
      const source=bytes.toString("utf8");
      for(const m of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"'?#]+)["']/g)) vereist(pad,m[1]);
    } else if(pad==="launcher/index.html") {
      const source=bytes.toString("utf8");
      for(const m of source.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)) vereist(pad,m[1]);
    }
  }
}
function vervangEen(tekst, match, nieuw) {
  const hits = tekst.match(match);
  if (hits?.length !== 1) throw new Error("Canonical launcher-hook gewijzigd: handmatige review vereist");
  return tekst.replace(match, nieuw);
}

export async function bouwPakket(rootIn = ROOT, nativeIn = NATIVE) {
  const root = await realpath(resolve(rootIn));
  const native = await realpath(resolve(nativeIn));
  if (native !== join(root, "launcher", "native")) throw new Error("Pakketlocatie is niet launcher/native");
  const dist = join(native, "dist");
  const tmp = join(native, "dist.tmp");
  for (const pad of [dist, tmp]) {
    const info = await lstat(pad).catch(e => e.code === "ENOENT" ? null : Promise.reject(e));
    if (info && (!info.isDirectory() || info.isSymbolicLink() || await realpath(pad) !== pad)) throw new Error("Onveilige outputmap");
  }
  const bestanden = new Map();
  for (const pad of VAST) bestanden.set(pad, await lees(root, pad));
  for (const pad of EXTRA) {
    const bytes = await lees(root, pad, false);
    if (bytes) bestanden.set(pad, bytes);
  }
  const basis = bestanden.get("launcher/index.html").toString("utf8");
  const scherm = bestanden.get("launcher/scherm.mjs").toString("utf8");
  const galerie = /ontwerpen\/galerij\.(?:mjs|css)/.test(basis + scherm);
  if (galerie) {
    // De geïntegreerde gallery is pas packagebaar wanneer alle reviewed runtime-/assetcontracten in deze checkout staan.
    for (const pad of ["launcher/ontwerpen/kern.mjs", "launcher/ontwerpen/galerij.mjs", "launcher/ontwerpen/galerij.css"]) {
      if (!bestanden.has(pad)) throw new Error("Galerijruntime ontbreekt");
    }
    await lees(root, "launcher/ontwerpen/assetregister.mjs");
    const { maakJobHunterAssetregister, JOBHUNTER_CATALOGUS_PAD } = await import(pathToFileURL(join(root, "launcher/ontwerpen/assetregister.mjs")).href);
    const register = await maakJobHunterAssetregister({ projectRoot: root });
    if (register.appId !== "jobhunter" || JOBHUNTER_CATALOGUS_PAD !== "docs/design/templates/jobhunter" || register.paths.length !== 27) throw new Error("Galerijcontract gewijzigd");
    for (const pad of register.paths) {
      if (!/^(?:index\.json|[a-z0-9-]+\/v[1-9][0-9]*\/(?:manifest\.json|reference\.png))$/.test(pad)) throw new Error("Onveilig gepind assetpad");
      const item = register.zoek(pad);
      if (!item || HASH(item.bytes) !== item.sha256) throw new Error("Assetintegriteit niet bevestigd");
      bestanden.set(JOBHUNTER_CATALOGUS_PAD + "/" + pad, item.bytes);
    }
  }
  let html = vervangEen(basis, /<meta http-equiv="Content-Security-Policy" content="[^"]*">/g,
    '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">');
  html = vervangEen(html, new RegExp(HOOK, "g"), '<script type="module" src="native-entry.mjs"></script>');
  html = vervangEen(html, /<\/header>/g, '</header><p class="wacht" role="status">Geïnstalleerd programma · Lokaal op dit toestel · Synchronisatie nog niet gekoppeld</p>');
  bestanden.set("launcher/index.html", Buffer.from(html));
  for (const naam of ["native-entry.mjs", "native-bridge.mjs"]) bestanden.set("launcher/" + naam, await lees(root, "launcher/native/web/" + naam));
  // Root is één lokale entry; er is geen dev-/runtime-webserver, redirect of internet nodig.
  bestanden.set("index.html", Buffer.from('<!doctype html><html lang="nl"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=launcher/index.html"><title>De Softwarefabriek</title></html>'));
  controleerGebundeldeImports(bestanden);
  const manifest = [...bestanden.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([pad, bytes]) => ({ pad, sha256: HASH(bytes), bytes: bytes.length }));
  bestanden.set("native-build.json", Buffer.from(JSON.stringify({ schemaVersion: 1, galleryMounted: galerie, entries: manifest }, null, 2)));
  await rm(tmp, { recursive: true, force: true });
  await mkdir(tmp);
  try {
    for (const [pad, bytes] of bestanden) {
      const doel = join(tmp, ...pad.split("/"));
      if (relative(tmp, doel).startsWith("..")) throw new Error("Pakketpad ontsnapt");
      await mkdir(dirname(doel), { recursive: true });
      await writeFile(doel, bytes);
    }
    await rm(dist, { recursive: true, force: true });
    await rename(tmp, dist);
  } catch (e) {
    await rm(tmp, { recursive: true, force: true });
    throw e;
  }
  return { galleryMounted: galerie, files: bestanden.size };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await bouwPakket();
  console.log("Native pakket: " + result.files + " bestanden; galerij gemonteerd: " + (result.galleryMounted ? "ja" : "nee"));
}
