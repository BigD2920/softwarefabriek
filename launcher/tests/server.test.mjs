import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const start = fileURLToPath(new URL("../start.mjs", import.meta.url));

async function startServer(t, script) {
  const proces = spawn(process.execPath, [script], { env: { ...process.env, PORT: "0" } });
  t.after(async () => { if (proces.exitCode === null && proces.signalCode === null) { proces.kill(); await once(proces, "exit"); } });
  const [regel] = await once(proces.stdout, "data");
  const adres = String(regel).match(/http:\/\/localhost:(\d+)\/launcher\//);
  assert.ok(adres, "launcher meldt het gekozen poortnummer");
  return "http://127.0.0.1:" + adres[1];
}

test("lokale launcher: alleen GET/HEAD en toegelaten bestanden", { timeout: 10000 }, async (t) => {
  const basis = await startServer(t, start);
  const redirect = await fetch(basis + "/", { redirect: "manual" });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("location"), "/launcher/");
  const antwoord = await fetch(basis + "/launcher/");
  assert.equal(antwoord.status, 200);
  assert.match(antwoord.headers.get("content-type"), /^text\/html/);
  assert.equal(antwoord.headers.get("x-content-type-options"), "nosniff");
  const inhoud = await antwoord.text();
  assert.match(inhoud, /De Softwarefabriek/);
  const head = await fetch(basis + "/launcher/", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("content-length"), antwoord.headers.get("content-length"));
  const post = await fetch(basis + "/apps/overzicht.json", { method: "POST" });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("allow"), "GET, HEAD");
  assert.equal((await fetch(basis + "/launcher/README.md")).status, 404);
  assert.equal((await fetch(basis + "/.git/config")).status, 404);
});

test("ontbrekend bestand geeft 404; server blijft werken", { timeout: 10000 }, async (t) => {
  const map = await mkdtemp(join(tmpdir(), "sf-server-test-"));
  t.after(() => rm(map, { recursive: true, force: true }));
  await mkdir(join(map, "launcher"));
  await writeFile(join(map, "launcher", "start.mjs"), await readFile(start));
  await writeFile(join(map, "launcher", "index.html"), "test");
  const basis = await startServer(t, join(map, "launcher", "start.mjs"));
  assert.equal((await fetch(basis + "/launcher/kern.mjs")).status, 404);
  assert.equal((await fetch(basis + "/launcher/")).status, 200);
});
