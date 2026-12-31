import { installeerBridge, beschermPriveBackup } from "./native-bridge.mjs";
const bridge = installeerBridge(window, document);
if (bridge.mode !== "native") {
  const melding = document.getElementById("melding");
  if (melding) melding.textContent = "Native app-bridge niet beschikbaar; apps openen is uitgeschakeld.";
}
try { await import("./scherm.mjs"); }
finally { beschermPriveBackup(window, document); }
