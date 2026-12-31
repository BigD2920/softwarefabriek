// Klein servertje voor de launcher. Alleen op deze computer, alleen deze twee mappen.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png" };
const TOEGELATEN = new Set([
  "launcher/index.html", "launcher/scherm.mjs", "launcher/kern.mjs", "launcher/gsm.mjs", "launcher/gsm-kern.mjs",
  "launcher/brug.mjs", "launcher/kader.mjs", "launcher/studio-brug.js", "launcher/studio-brug-nep.js",
  "launcher/sw.mjs", "launcher/manifest.webmanifest", "launcher/icoon-192.png", "launcher/icoon-512.png",
  "apps/overzicht.json",
]);
const poort = Number(process.env.PORT ?? 4173);

const server = http.createServer((req, res) => {
  const pad = new URL(req.url, "http://localhost").pathname.slice(1);
  if (pad === "" || pad === "launcher" || pad === "launcher/") {
    if (pad !== "launcher/") return res.writeHead(302, { Location: "/launcher/" }).end();
  }
  const bestand = pad === "launcher/" ? "launcher/index.html" : pad;
  if (!TOEGELATEN.has(bestand)) return res.writeHead(404).end("Niet gevonden");
  const koppen = { "Content-Type": TYPES[path.extname(bestand)], "X-Content-Type-Options": "nosniff" };
  if (bestand === "launcher/sw.mjs") koppen["Cache-Control"] = "no-cache";
  res.writeHead(200, koppen);
  fs.createReadStream(path.join(root, bestand)).pipe(res);
});
server.listen(poort, "127.0.0.1", () => console.log(`Launcher: http://localhost:${server.address().port}/launcher/`));
