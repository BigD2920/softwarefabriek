import { installeerBridge } from "./native-bridge.mjs";
const bridge = installeerBridge(window, document);
if (bridge.mode !== "native") {
  const melding = document.getElementById("melding");
  if (melding) melding.textContent = "Native app-bridge niet beschikbaar; apps openen is uitgeschakeld.";
}
await import("./scherm.mjs");
