import { installeerBridge, beschermPriveBackup, vergrendelPriveBackup } from "./native-bridge.mjs";
const bridge = installeerBridge(window, document);
if (bridge.mode !== "native") {
  const melding = document.getElementById("melding");
  if (melding) melding.textContent = "Native app-bridge niet beschikbaar; apps openen is uitgeschakeld.";
}
const backupSlot = vergrendelPriveBackup(document);
let veilig = false;
try {
  await import("./scherm.mjs");
  veilig = beschermPriveBackup(window, document);
} finally { backupSlot(veilig); }
