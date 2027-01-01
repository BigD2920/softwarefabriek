import test from "node:test";
import assert from "node:assert/strict";
import {
  UPDATER_ENDPOINTS,
  UPDATER_KEY_ID,
  UPDATER_PUBKEY_B64,
  vergelijkSemver,
  valideerUpdateMelding,
  controleerNativeUpdate,
  installeerNativeUpdate,
  maakUpdaterStatus
} from "../web/updater-client.mjs";

test("publieke sleutel en pinned GitHub Releases endpoint zijn geldig en HTTPS-only", () => {
  assert.equal(UPDATER_KEY_ID, "D95982211EC0CC5E");
  const decoded = Buffer.from(UPDATER_PUBKEY_B64, "base64").toString("utf8");
  assert.ok(decoded.startsWith(`untrusted comment: minisign public key: ${UPDATER_KEY_ID}`));
  const lines = decoded.trim().split(/\r?\n/);
  const keyBytes = Buffer.from(lines[1], "base64");
  assert.equal(keyBytes.length, 42);
  assert.equal(keyBytes.subarray(0, 2).toString("utf8"), "Ed");
  assert.deepEqual(UPDATER_ENDPOINTS, [
    "https://github.com/BigD2920/softwarefabriek/releases/latest/download/latest.json"
  ]);
});

test("vergelijkSemver herkent alleen strikte vooruitgang en weigert downgrade of ongeldig", () => {
  assert.equal(vergelijkSemver("0.1.0", "0.1.1"), 1);
  assert.equal(vergelijkSemver("0.1.1", "0.2.0"), 1);
  assert.equal(vergelijkSemver("0.1.1", "0.1.1"), 0);
  assert.equal(vergelijkSemver("0.2.0", "0.1.9"), -1);
  assert.equal(vergelijkSemver("0.1.0", "v0.1.1"), null);
  assert.equal(vergelijkSemver("0.1.0", "../0.1.1"), null);
});

test("valideerUpdateMelding weigert downgrade, zelfde versie of onverifieerde payload", () => {
  const geldig = valideerUpdateMelding({
    available: true,
    currentVersion: "0.1.0",
    version: "0.1.1",
    signatureVerified: true,
    notes: "Bugfixes"
  });
  assert.equal(geldig.status, "beschikbaar");
  assert.equal(geldig.version, "0.1.1");

  // Downgrade of gelijke versie wordt geweigerd (fail-closed)
  assert.equal(valideerUpdateMelding({
    available: true,
    currentVersion: "0.2.0",
    version: "0.1.9",
    signatureVerified: true
  }), null);
  assert.equal(valideerUpdateMelding({
    available: true,
    currentVersion: "0.1.1",
    version: "0.1.1",
    signatureVerified: true
  }), null);
  // Zonder bevestigde handtekening nooit als beschikbaar accepteren
  assert.equal(valideerUpdateMelding({
    available: true,
    currentVersion: "0.1.0",
    version: "0.1.1",
    signatureVerified: false
  }), null);
});

test("controleerNativeUpdate valt fail-closed terug zonder bridge of bij fout", async () => {
  const zonderBridge = await controleerNativeUpdate(null);
  assert.equal(zonderBridge.status, "niet-gekoppeld");

  const bijFout = await controleerNativeUpdate(async () => { throw new Error("offline"); });
  assert.equal(bijFout.status, "fout");

  const actueel = await controleerNativeUpdate(async (cmd) => {
    assert.equal(cmd, "check_native_update");
    return { available: false, currentVersion: "0.1.0", version: "0.1.0", signatureVerified: true };
  });
  assert.equal(actueel.status, "actueel");

  const nieuw = await controleerNativeUpdate(async () => ({
    available: true,
    currentVersion: "0.1.0",
    version: "0.1.1",
    signatureVerified: true,
    notes: "Eerste ondertekende update"
  }));
  assert.equal(nieuw.status, "beschikbaar");
  assert.equal(nieuw.version, "0.1.1");
});

test("installeerNativeUpdate vereist expliciete gebruikersbevestiging en geldige versie", async () => {
  const calls = [];
  const invoke = async (...args) => { calls.push(args); return { installed: true, restarted: true }; };

  const nietBevestigd = await installeerNativeUpdate(invoke, { version: "0.1.1", bevestigd: false });
  assert.equal(nietBevestigd.status, "geweigerd");
  assert.equal(calls.length, 0);

  const fouteVersie = await installeerNativeUpdate(invoke, { version: "bad", bevestigd: true });
  assert.equal(fouteVersie.status, "geweigerd");
  assert.equal(calls.length, 0);

  const ok = await installeerNativeUpdate(invoke, { version: "0.1.1", bevestigd: true });
  assert.equal(ok.status, "geinstalleerd");
  assert.deepEqual(calls, [["install_native_update", { expectedVersion: "0.1.1" }]]);

  const statusTekst = maakUpdaterStatus(ok);
  assert.match(statusTekst, /0\.1\.1/);
});
