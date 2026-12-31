// Tauri 2.13.1 CLI template targets API37; current preview runner doesn't offer that SDK.
// Core and opener Android Gradle libraries at pinned versions independently declare compileSdk 36.
// Keep current native core/ACL/security and set only the generated app preview SDK to available API36.
import { readFile,writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
export function androidPreviewGradle(inhoud) {
  let nieuw=inhoud;
  for (const veld of ["compileSdk","targetSdk"]) {
    const re=new RegExp("^([ \\t]*"+veld+"[ \\t]*=[ \\t]*)(36|37)([ \\t]*)$","gm");
    const hits=[...nieuw.matchAll(re)];
    if(hits.length!==1) throw new Error("Android template gewijzigd; SDK handmatig herbeoordelen");
    nieuw=nieuw.replace(re,(_,voor,_sdk,na)=>voor+"36"+na);
  }
  return nieuw;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const pad=fileURLToPath(new URL("../src-tauri/gen/android/app/build.gradle.kts",import.meta.url));
  await writeFile(pad,androidPreviewGradle(await readFile(pad,"utf8")));
  console.log("Generated Android preview: compileSdk=36, targetSdk=36 (no production release)");
}
