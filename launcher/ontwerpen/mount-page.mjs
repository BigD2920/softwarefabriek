// Loopback fallback only. Native host imports the same mount explicitly.
import { monteerOntwerpbibliotheek } from "./mount.mjs";
let opslag=null;
try{const local=window.localStorage;opslag={getItem:k=>local.getItem(k),setItem:(k,v)=>local.setItem(k,v)};}catch{}
const mount=monteerOntwerpbibliotheek(document.getElementById("stijlcontainer"),{opslag});
window.addEventListener("pagehide",e=>{if(!e.persisted)mount.vernietig();});
