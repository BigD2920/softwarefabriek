// Klein servertje voor de launcher. Alleen op deze computer, alleen deze twee mappen.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8" };
const TOEGELATEN = new Set(["launcher/index.html", "launcher/scherm.mjs", "launcher/kern.mjs", "apps/overzicht.json"]);
const poort = Number(process.env.PORT ?? 4173);
// Gallery is an optional section of this launcher, not a second app. Load its
// adapter only for its literal route; missing module/corpus must never stop apps.
let ontwerpAdapter;

const server = http.createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.writeHead(405, { Allow: "GET, HEAD" }).end("Methode niet toegelaten");
  }
  if (typeof req.url === "string" && (req.url === "/launcher/ontwerpen" || req.url.startsWith("/launcher/ontwerpen/"))) {
    try {
      ontwerpAdapter ??= import("./ontwerpen/http-adapter.mjs").then(m=>m.maakOntwerpHttpAdapter({projectRoot:root}));
      const behandel=await ontwerpAdapter;
      if(await behandel(req,res,server.address()?.port))return;
    } catch {
      return res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}).end(req.method==="HEAD"?undefined:"Ontwerpbibliotheek niet beschikbaar");
    }
  }
  let pad;
  try {
    pad = new URL(req.url, "http://localhost").pathname.slice(1);
  } catch {
    return res.writeHead(400).end("Ongeldige aanvraag");
  }
  if (pad === "" || pad === "launcher" || pad === "launcher/") {
    if (pad !== "launcher/") return res.writeHead(302, { Location: "/launcher/" }).end();
  }
  const bestand = pad === "launcher/" ? "launcher/index.html" : pad;
  if (!TOEGELATEN.has(bestand)) return res.writeHead(404).end("Niet gevonden");
  let inhoud;
  try {
    inhoud = await fs.promises.readFile(path.join(root, bestand));
  } catch (fout) {
    // Een ontbrekend/onleesbaar bestand mag de hele launcher niet stoppen.
    return res.writeHead(fout.code === "ENOENT" ? 404 : 500).end("Bestand niet beschikbaar");
  }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(bestand)], "X-Content-Type-Options": "nosniff", "Content-Length": inhoud.length, "Cache-Control": "no-store" });
  res.end(req.method === "HEAD" ? undefined : inhoud);
});
server.listen(poort, "127.0.0.1", () => console.log(`Launcher: http://localhost:${server.address().port}/launcher/`));
