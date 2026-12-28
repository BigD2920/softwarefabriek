import test from "node:test";
import assert from "node:assert/strict";
import { limieten, bezetDoor, overdrachtTekst } from "./ai-overdracht.mjs";

const c = (created_at, body, author_association = "OWNER") => ({ created_at, body, author_association });
const now = Date.parse("2026-12-28T00:30:00Z");
const melding = c("2026-12-28T00:10:00Z", "limiet: antigravity tot 2026-12-30T05:04Z");

test("limiet telt tot de einddatum, tot 'voorbij', en alleen van vertrouwde schrijvers", () => {
  assert.equal(limieten([melding], now).get("antigravity").tot, Date.parse("2026-12-30T05:04Z"));
  assert.equal(limieten([melding], Date.parse("2026-12-30T05:05Z")).size, 0);
  assert.equal(limieten([melding, c("2026-12-28T00:20:00Z", "limiet: antigravity voorbij")], now).size, 0);
  assert.equal(limieten([{ ...melding, author_association: "NONE" }], now).size, 0);
  assert.equal(limieten([c("2026-12-28T00:10:00Z", "limiet: antigravity tot straks")], now).size, 0);
});

test("de laatste bezig- of vrij-regel bepaalt wie de taak heeft", () => {
  const bezig = c("2026-12-25T03:13:17Z", "bezig: Antigravity (deel 1)");
  assert.equal(bezetDoor([bezig]).naam, "antigravity");
  assert.equal(bezetDoor([bezig, c("2026-12-27T19:18:12Z", "**Vrij om over te nemen (controle).** ...")]), null);
  assert.equal(bezetDoor([c("2026-12-27T20:00:00Z", "bezig: kilo, punt 1"), bezig]).naam, "kilo");
});

test("een taak van een AI zonder verbruik komt één keer vrij, die van een ander niet", () => {
  const issue = { number: 402 };
  const limiet = limieten([melding], now);
  const bezig = c("2026-12-25T03:13:17Z", "bezig: antigravity");
  const tekst = overdrachtTekst(issue, [bezig], limiet);
  assert.match(tekst, /#402/);
  assert.match(tekst, /30 december 2026.*06:04/);
  const bot = { ...c("2026-12-28T00:20:00Z", tekst, "NONE"), user: { login: "github-actions[bot]" } };
  assert.equal(overdrachtTekst(issue, [bezig, bot], limiet), null);
  assert.equal(overdrachtTekst(issue, [bezig, { ...bot, body: tekst.replace("Vrij om", "Beschikbaar om") }], limiet), null);
  assert.equal(overdrachtTekst(issue, [c("2026-12-27T20:00:00Z", "bezig: kilo")], limiet), null);
  assert.equal(overdrachtTekst(issue, [c("2026-12-28T00:15:00Z", "bezig: antigravity")], limiet), null);
});
