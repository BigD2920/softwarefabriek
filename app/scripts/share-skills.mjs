#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function loadProfileSkills() {
  // Placeholder: reads profile.skills fields from local data / workspace state.
  return [];
}

export function shareSkillList(sourceMemberId, targetMemberId) {
  const sourceSkills = loadProfileSkills().filter(s => s.includes(sourceMemberId));
  const targetSkills = loadProfileSkills().filter(s => s.includes(targetMemberId));
  const merged = [...targetSkills, ...sourceSkills];
  const json = JSON.stringify({ sharedSkills: merged, timestamp: new Date().toISOString() });
  const outPath = path.join(REPO_ROOT, "scripts", "shared-skills.json");
  fs.writeFileSync(outPath, json);
  console.log(`Shared skills copied to ${targetMemberId}: ${merged.join(", ")}`);
}
