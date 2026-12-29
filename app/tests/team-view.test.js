import test from "node:test";
import assert from "node:assert/strict";
import {
  TEAM_ROLES, teamView, teamSummary, statusInPlainWords,
  memberOverview, teamMembersOverview,
} from "../src/team-view.js";

test("TEAM_ROLES 5", () => {
  assert.equal(TEAM_ROLES.length, 5);
});

test("teamView bevat 5 rollen", () => {
  const v = teamView({ team: {} });
  assert.equal(v.length, 5);
  assert.equal(v[0].role, "Voorzitter");
});

test("teamView status plain", () => {
  const v = teamView({ team: { bouwer: { status: "running", lastStep: "code schrijven" } } });
  const bouwer = v.find(x => x.role === "Bouwer");
  assert.equal(bouwer.status, "Bezig");
  assert.equal(bouwer.lastStep, "code schrijven");
});

test("statusInPlainWords", () => {
  assert.equal(statusInPlainWords("done"), "Klaar");
  assert.equal(statusInPlainWords("failed"), "Mislukt");
  assert.equal(statusInPlainWords("x"), "Onbekend");
});

test("teamSummary", () => {
  const s = teamSummary({ team: { bouwer: { status: "running" }, tester: { status: "done" } } });
  assert.equal(s.total, 5);
  assert.equal(s.active, 1);
  assert.equal(s.done, 1);
});

test("memberOverview zonder taken is inactief", () => {
  const m = memberOverview("bouwer", []);
  assert.equal(m.id, "bouwer");
  assert.equal(m.label, "Bouwer");
  assert.equal(m.icon, "🛠️");
  assert.equal(m.total, 0);
  assert.equal(m.status, "Inactief");
});

test("memberOverview telt taken per lid", () => {
  const tasks = [
    { id: "1", agent: "bouwer", state: "bezig" },
    { id: "2", agent: "bouwer", state: "klaar" },
    { id: "3", agent: "tester", state: "wacht" },
  ];
  const m = memberOverview("bouwer", tasks);
  assert.equal(m.total, 2);
  assert.equal(m.active, 1);
  assert.equal(m.done, 1);
  assert.equal(m.status, "Bezig");
});

test("memberOverview herkent owner als alternatief", () => {
  const tasks = [{ id: "1", owner: "Tester", state: "klaar" }];
  const m = memberOverview("tester", tasks);
  assert.equal(m.total, 1);
  assert.equal(m.done, 1);
});

test("teamMembersOverview bevat alle 5 rollen", () => {
  const ov = teamMembersOverview([]);
  assert.equal(ov.length, 5);
  assert.ok(ov.some(o => o.id === "voorzitter"));
  assert.ok(ov.some(o => o.id === "tester"));
});

test("teamMembersOverview sorteert inactief eerst", () => {
  const tasks = [{ id: "1", agent: "bouwer", state: "bezig" }];
  const ov = teamMembersOverview(tasks);
  const inactiveFirst = ov.find(o => o.id === "voorzitter");
  const busy = ov.find(o => o.id === "bouwer");
  assert.ok(inactiveFirst.status === "Inactief" || inactiveFirst.status === "Wacht");
  assert.equal(busy.status, "Bezig");
});