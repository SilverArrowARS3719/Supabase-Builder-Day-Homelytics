import assert from "node:assert/strict";
import { DemoRepository } from "../src/lib/data/demo/demo-repository";
import { addDays, startOfWeek, todayString } from "../src/lib/dates";

async function rejects(p: Promise<unknown>, code: string, label: string) {
  try { await p; } catch (e: any) { assert.equal(e.code, code, `${label}: expected ${code}, got ${e.code} (${e.message})`); console.log("ok  ", label); return; }
  assert.fail(`${label}: expected ${code} but it succeeded`);
}
const ok = (label: string) => console.log("ok  ", label);

(async () => {
  const r = new DemoRepository();
  const P = "m_maya", NOOR = "m_noor", KAI = "m_kai", ARI = "m_ari";

  // balances derive from the ledger
  assert.equal(await r.getBalance(NOOR), 95); ok("seed balance = ledger sum");

  // withhold needs a reason
  await rejects(r.decideCompletion({ completionId: "cp_seed_1", kind: "withhold" }, P), "REASON_REQUIRED", "withhold without reason blocked");
  await rejects(r.decideCompletion({ completionId: "cp_seed_1", kind: "withhold", reason: "   " }, P), "REASON_REQUIRED", "withhold with blank reason blocked");
  // child cannot decide
  await rejects(r.decideCompletion({ completionId: "cp_seed_1", kind: "award" }, NOOR), "FORBIDDEN", "child cannot award");

  // award once, then never again
  await r.decideCompletion({ completionId: "cp_seed_1", kind: "award" }, P);
  assert.equal(await r.getBalance(NOOR), 100); ok("award adds chore points (+5)");
  await rejects(r.decideCompletion({ completionId: "cp_seed_1", kind: "award" }, P), "DUPLICATE_AWARD", "second award blocked");
  assert.equal(await r.getBalance(NOOR), 100); ok("balance unchanged after duplicate attempt");

  // withhold -> history event with reason -> appeal -> approve awards exactly once
  const a = (await r.listAssignments()).find((x) => x.choreId === "ch_dishwasher" && x.assigneeId === ARI)!;
  const c = await r.submitCompletion({ assignmentId: a.id, checkedItemIds: [] }, ARI);
  await r.decideCompletion({ completionId: c.id, kind: "withhold", reason: "Cups were left on the bottom rack." }, P);
  const wh = await r.listLedger({ onlyWithheldOrDeducted: true });
  assert.equal(wh.length, 1); assert.equal(wh[0].reason, "Cups were left on the bottom rack."); ok("withheld event recorded with reason");
  await rejects(r.submitAppeal({ completionId: c.id, kind: "review", message: "x" }, NOOR), "FORBIDDEN", "other child cannot appeal");
  const ap = await r.submitAppeal({ completionId: c.id, kind: "review", message: "I did put them on top" }, ARI);
  await rejects(r.submitAppeal({ completionId: c.id, kind: "redo", message: "again" }, ARI), "INVALID_STATE", "one open appeal at a time");
  await rejects(r.resolveAppeal({ appealId: ap.id, outcome: "maintained", explanation: "" }, P), "REASON_REQUIRED", "maintaining needs an explanation");
  const before = await r.getBalance(ARI);
  await r.resolveAppeal({ appealId: ap.id, outcome: "approved", explanation: "You're right, thanks!" }, P);
  assert.equal((await r.getBalance(ARI)) - before, 15); ok("approved appeal awards once");
  await rejects(r.resolveAppeal({ appealId: ap.id, outcome: "approved", explanation: "" }, P), "INVALID_STATE", "appeal can't be resolved twice");

  // deductions / adjustments
  await rejects(r.adjustPoints({ memberId: NOOR, delta: -10, reason: "" }, P), "REASON_REQUIRED", "deduction needs reason");
  await rejects(r.adjustPoints({ memberId: NOOR, delta: -9999, reason: "oops" }, P), "INSUFFICIENT_POINTS", "can't go below zero");
  await r.adjustPoints({ memberId: NOOR, delta: -10, reason: "Broke a lamp (agreed)" }, P);
  assert.equal(await r.getBalance(NOOR), 90); ok("deduction recorded, balance consistent");
  const ledgerSum = (await r.listLedger({ memberId: NOOR })).reduce((s, e) => s + e.pointsDelta, 0);
  assert.equal(ledgerSum, await r.getBalance(NOOR)); ok("balance == sum(ledger)");

  // eligibility: Kai (6) must never get the bathroom chore (age 12+), Ari (14) can
  await rejects(r.assignChore({ choreId: "ch_bathroom", assigneeId: KAI, dueDate: todayString() }, P), "NOT_ELIGIBLE", "ineligible assignment blocked");
  const week = startOfWeek(todayString());
  const res = await r.planWeek(week, P);
  const all = await r.listAssignments({ from: week, to: addDays(week, 6) });
  const chores = await r.listChores();
  for (const x of all.filter((y) => y.assigneeId === KAI)) {
    const ch = chores.find((cc) => cc.id === x.choreId)!;
    assert.ok(!ch.eligibility.suggestedMinAge || ch.eligibility.suggestedMinAge <= 6 || ch.eligibility.allowedMemberIds.includes(KAI), `Kai got ineligible chore ${ch.name}`);
  }
  ok(`planWeek never assigns ineligible chores (${res.created.length} created)`);
  const again = await r.planWeek(week, P);
  assert.equal(again.created.length, 0); ok("planWeek is idempotent (no duplicates)");
  const keys = all.map((x) => `${x.choreId}|${x.dueDate}`);
  assert.equal(new Set(keys).size, keys.length); ok("no duplicate chore/day pairs");

  // fixed assignments stay
  const fixedBefore = all.filter((x) => x.fixed).map((x) => `${x.id}:${x.assigneeId}`);
  await r.planWeek(week, P);
  const fixedAfter = (await r.listAssignments({ from: week, to: addDays(week, 6) })).filter((x) => x.fixed).map((x) => `${x.id}:${x.assigneeId}`);
  assert.deepEqual(fixedAfter, fixedBefore); ok("pinned chores stay pinned");

  // rewards: custom request -> accept with target -> child can't change
  const rq = await r.requestReward({ title: "Trampoline day", description: "" }, NOOR);
  await rejects(r.decideRewardRequest({ requestId: rq.id, decision: "accept" }, P), "VALIDATION", "accept needs a points target");
  await rejects(r.decideRewardRequest({ requestId: rq.id, decision: "accept", targetPoints: 250 }, NOOR), "FORBIDDEN", "child can't decide requests");
  await rejects(r.decideRewardRequest({ requestId: rq.id, decision: "reject" }, P), "REASON_REQUIRED", "reject needs a reason");
  const dec = await r.decideRewardRequest({ requestId: rq.id, decision: "accept", targetPoints: 250 }, P);
  assert.equal(dec.targetPoints, 250);
  await rejects(r.updateReward(dec.rewardId!, { pointsCost: 1 }, NOOR), "TARGET_LOCKED", "child can't change target");
  await rejects(r.decideRewardRequest({ requestId: rq.id, decision: "accept", targetPoints: 5 }, P), "INVALID_STATE", "can't re-decide a request");
  ok("custom reward accepted with parent target 250");

  // redemption: insufficient, then single spend
  await rejects(r.requestRedemption(dec.rewardId!, NOOR), "INSUFFICIENT_POINTS", "redeem needs enough points");
  const noorBefore = await r.getBalance(NOOR);
  const rd = await r.requestRedemption("rw_dinner", NOOR); // 80
  await rejects(r.requestRedemption("rw_dinner", NOOR), "INVALID_STATE", "duplicate open redemption blocked");
  await rejects(r.decideRedemption({ redemptionId: rd.id, decision: "fulfil" }, P), "INVALID_STATE", "can't fulfil before approval");
  await r.decideRedemption({ redemptionId: rd.id, decision: "approve" }, P);
  assert.equal(await r.getBalance(NOOR), noorBefore - 80); ok("points spent exactly once on approval");
  await rejects(r.decideRedemption({ redemptionId: rd.id, decision: "approve" }, P), "INVALID_STATE", "double approval can't spend twice");
  await r.decideRedemption({ redemptionId: rd.id, decision: "fulfil" }, P);
  await rejects(r.decideRedemption({ redemptionId: rd.id, decision: "fulfil" }, P), "INVALID_STATE", "can't fulfil twice");
  assert.equal(await r.getBalance(NOOR), noorBefore - 80); ok("balance correct after fulfil");

  // extra chores + rules toggle
  const ex = await r.requestExtraChore({ message: "I can vacuum" , preferredChoreId: "ch_vacuum" }, NOOR);
  await rejects(r.decideExtraChore({ requestId: ex.id, decision: "approve", choreId: "ch_bathroom" }, P), "NOT_ELIGIBLE", "extra chore must be eligible");
  const exd = await r.decideExtraChore({ requestId: ex.id, decision: "approve", choreId: "ch_vacuum", dueDate: addDays(week, 14) }, P);
  assert.ok(exd.assignmentId); ok("extra chore approved -> normal assignment");
  await r.updateRules({ allowExtraChoreRequests: false, allowCustomRewardRequests: false }, P);
  await rejects(r.requestExtraChore({ message: "more" }, NOOR), "RULE_DISABLED", "rules enforced: extra requests off");
  await rejects(r.requestReward({ title: "x", description: "" }, NOOR), "RULE_DISABLED", "rules enforced: reward requests off");

  // evidence required
  await r.updateRules({ allowExtraChoreRequests: true }, P);
  const bath = await r.assignChore({ choreId: "ch_bathroom", assigneeId: ARI, dueDate: addDays(todayString(), 3) }, P).catch(() => null);
  const bathA = bath ?? (await r.listAssignments()).find((x) => x.choreId === "ch_bathroom" && x.assigneeId === ARI)!;
  await rejects(r.submitCompletion({ assignmentId: bathA.id, checkedItemIds: [] }, ARI), "VALIDATION", "evidence-required chore needs evidence");
  await rejects(r.submitCompletion({ assignmentId: bathA.id, checkedItemIds: [] }, NOOR), "FORBIDDEN", "can't submit someone else's chore");

  console.log("\nALL RULE CHECKS PASSED");
})().catch((e) => { console.error("FAILED:", e); process.exit(1); });
