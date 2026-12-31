import { installeerBridge, beschermPriveBackup, vergrendelPriveBackup } from "./native-bridge.mjs";
import { installeerNativeShell } from "./native-shell.mjs";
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
} catch {
  const melding=document.getElementById("melding");if(melding)melding.textContent="Oude bediening niet volledig geladen; privé-export blijft vergrendeld.";
} finally { backupSlot(veilig); }
// One native studio shell. Canonical controls stay available only under advanced archive.
const oudeMain=document.querySelector("main");
try { installeerNativeShell(window, document, { bridge }); }
catch {
  // Preserve the existing screen as a reversible fallback on a genuine error.
  document.getElementById("sf-native-shell")?.remove();if(oudeMain){document.body.append(oudeMain);oudeMain.hidden=false;}
  const melding=document.getElementById("melding");if(melding)melding.textContent="Nieuwe Studio kon niet worden geladen. Oude bediening als naslag; geen automatische acties.";
}
