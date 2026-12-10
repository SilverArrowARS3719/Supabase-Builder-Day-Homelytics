import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BonusChallenge,
  Chore,
  ChoreAssignment,
  Completion,
  Decision,
  HouseholdRules,
  LedgerEvent,
  Member,
  QualityCriterion,
} from "../../contracts/types";
import type {
  AdjustPointsInput,
  AssignmentFilter,
  CreateBonusChallengeInput,
  CreateChoreInput,
  CreateMemberInput,
  CreateRewardInput,
  DecideBonusChallengeInput,
  DecideCompletionInput,
  DecideCompletionResult,
  DecideExtraChoreInput,
  DecideRedemptionInput,
  DecideRewardRequestInput,
  HomelyticsRepository,
  LedgerFilter,
  PlanWeekInput,
  RequestExtraChoreInput,
  RequestRedemptionInput,
  RequestRewardInput,
  ResolveAppealInput,
  SubmitAppealInput,
  SubmitCompletionInput,
  UpdateChoreInput,
  UpdateHouseholdRulesInput,
  UpdateMemberInput,
  UploadEvidenceInput,
} from "../repository";
import { allocateWeek } from "../../domain/allocation";
import { resolveAppeal as resolveAppealRule, submitAppeal as submitAppealRule } from "../../domain/appeals";
import { addDays, assertIsoDate, assertMonday, assertRecurrence, weekEnd } from "../../domain/dates";
import { assertPrivateEvidencePath, assertEvidenceAllowed } from "../../domain/evidence";
import { DomainError } from "../../domain/errors";
import { assertExtraNote, decideExtraChore as decideExtraChoreRule } from "../../domain/extra-chores";
import { summarizeFairness as summarizeFairnessRule } from "../../domain/fairness";
import {
  adjustMemberPoints,
  awardForChallenge,
  decideCompletionPoints,
  ledgerDraft,
  withholdForChallenge,
} from "../../domain/ledger";
import { decideRewardRequest as decideRewardRequestRule, requestRedemption as requestRedemptionRule, transitionRedemption } from "../../domain/rewards";
import {
  assertCanRequestExtra,
  assertCanRequestReward,
  assertCanUpdateRules,
  assertHouseholdRulesShape,
  assertMemberProfile,
  assertParent,
  assertWholePoints,
  isEligible,
} from "../../domain/rules";
import {
  mapAppeal,
  mapAssignment,
  mapChallenge,
  mapChore,
  mapCompletion,
  mapDecision,
  mapExtra,
  mapHousehold,
  mapLedger,
  mapMember,
  mapRedemption,
  mapReward,
  mapRewardRequest,
  mapRules,
  type AppealRow,
  type AssignmentRow,
  type ChallengeRow,
  type ChoreRow,
  type CompletionRow,
  type DecisionRow,
  type ExtraRow,
  type HouseholdRow,
  type LedgerRow,
  type MemberRow,
  type RedemptionRow,
  type RewardRequestRow,
  type RewardRow,
  type RulesRow,
} from "./mappers";

interface DbError {
  message: string;
  code?: string;
}

function raiseDb(error: DbError, what: string): never {
  if (error.code === "23505" || /duplicate key/i.test(error.message)) {
    throw new DomainError("That action was already recorded.");
  }
  if (/requires a reason|append-only|reward target/i.test(error.message)) {
    throw new DomainError(error.message);
  }
  throw new Error(`${what}: ${error.message}`);
}

function sameHousehold(actor: Member, householdId: string): void {
  if (actor.householdId !== householdId) {
    throw new DomainError("That profile is not in this household.");
  }
}

function cleanCriteria(items: QualityCriterion[] | undefined): QualityCriterion[] {
  return (items ?? []).flatMap((item) => {
    const label = item.label.trim();
    if (!label) return [];
    return [{ id: item.id.trim() || crypto.randomUUID(), label }];
  });
}

function stamp(): string {
  return new Date().toISOString();
}

/**
 * Supabase implementation of HomelyticsRepository.
 * The service role bypasses RLS, so every mutation checks the acting member here.
 * listLedger is the only activity stream.
 */
export function createSupabaseRepository(client: SupabaseClient): HomelyticsRepository {
  async function many<T>(
    query: PromiseLike<{ data: T[] | null; error: DbError | null }>,
    what: string,
  ): Promise<T[]> {
    const { data, error } = await query;
    if (error) raiseDb(error, what);
    return data ?? [];
  }

  async function optional<T>(
    query: PromiseLike<{ data: T | null; error: DbError | null }>,
    what: string,
  ): Promise<T | null> {
    const { data, error } = await query;
    if (error) raiseDb(error, what);
    return data;
  }

  async function required<T>(
    query: PromiseLike<{ data: T | null; error: DbError | null }>,
    what: string,
  ): Promise<T> {
    const row = await optional(query, what);
    if (!row) throw new DomainError("That record was not found.");
    return row;
  }

  async function appendEvent(householdId: string, draft: ReturnType<typeof ledgerDraft>): Promise<LedgerEvent> {
    const row = await required<LedgerRow>(
      client
        .from("ledger_events")
        .insert({
          household_id: householdId,
          member_id: draft.memberId,
          actor_member_id: draft.actorMemberId,
          type: draft.type,
          status: draft.status,
          points_delta: draft.pointsDelta,
          chore_id: draft.choreId,
          assignment_id: draft.assignmentId,
          completion_id: draft.completionId,
          reward_id: draft.rewardId,
          reward_request_id: draft.rewardRequestId,
          redemption_id: draft.redemptionId,
          extra_chore_request_id: draft.extraChoreRequestId,
          challenge_id: draft.challengeId,
          reason: draft.reason,
          evidence_path: draft.evidencePath,
          metadata: draft.metadata,
        })
        .select("*")
        .single(),
      "ledger",
    );
    return mapLedger(row);
  }

  async function loadMember(memberId: string): Promise<Member | null> {
    const row = await optional<MemberRow>(
      client.from("members").select("*").eq("id", memberId).maybeSingle(),
      "getMember",
    );
    return row ? mapMember(row) : null;
  }

  async function requireActor(memberId: string): Promise<Member> {
    const member = await loadMember(memberId);
    if (!member) throw new DomainError("That profile was not found.");
    return member;
  }

  async function loadChore(choreId: string): Promise<Chore> {
    const row = await required<ChoreRow>(
      client.from("chores").select("*").eq("id", choreId).maybeSingle(),
      "chore",
    );
    return mapChore(row);
  }

  async function loadRules(householdId: string): Promise<HouseholdRules> {
    const row = await optional<RulesRow>(
      client.from("household_rules").select("*").eq("household_id", householdId).maybeSingle(),
      "getHouseholdRules",
    );
    if (!row) throw new DomainError("Household rules were not found.");
    return mapRules(row);
  }

  async function listAssignmentRows(householdId: string, filter?: AssignmentFilter): Promise<ChoreAssignment[]> {
    let query = client.from("chore_assignments").select("*").eq("household_id", householdId);
    if (filter?.memberId) query = query.eq("member_id", filter.memberId);
    if (filter?.status) query = query.eq("status", filter.status);
    if (filter?.weekStart) {
      assertMonday(filter.weekStart);
      query = query.gte("due_on", filter.weekStart).lte("due_on", weekEnd(filter.weekStart));
    }
    const data = await many<AssignmentRow>(query.order("due_on", { ascending: true }), "listAssignments");
    return data.map(mapAssignment);
  }

  async function applyCompletionDecision(
    actor: Member,
    completion: Completion,
    input: DecideCompletionInput,
    automatic = false,
  ): Promise<DecideCompletionResult> {
    if (!automatic) assertParent(actor.role, "decide a completion");
    sameHousehold(actor, completion.householdId);
    const assignment = mapAssignment(
      await required<AssignmentRow>(
        client.from("chore_assignments").select("*").eq("id", completion.assignmentId).maybeSingle(),
        "assignment",
      ),
    );
    if (assignment.householdId !== completion.householdId) {
      throw new DomainError("That completion is not in this household.");
    }
    const chore = await loadChore(assignment.choreId);
    const decisions = (
      await many<DecisionRow>(
        client.from("decisions").select("*").eq("completion_id", completion.id),
        "decisions",
      )
    ).map(mapDecision);
    const awards = await many<{ id: string }>(
      client.from("ledger_events").select("id").eq("completion_id", completion.id).eq("type", "points_awarded"),
      "awards",
    );
    const withhold = decisions.find((decision) => decision.kind === "withhold");
    let appealApproved = false;
    if (withhold) {
      const approved = await many<{ id: string }>(
        client.from("appeals").select("id").eq("decision_id", withhold.id).eq("status", "approved"),
        "appeals",
      );
      appealApproved = approved.length > 0;
    }
    assertPrivateEvidencePath(input.evidencePath, false);
    const draft = decideCompletionPoints({
      kind: input.kind,
      points: chore.points,
      reason: input.reason,
      alreadyAwarded: awards.length > 0 || decisions.some((decision) => decision.kind === "award"),
      existingDecisionKind: decisions.some((decision) => decision.kind === "award")
        ? "award"
        : withhold
          ? "withhold"
          : null,
      appealApproved,
      memberId: completion.memberId,
      actorMemberId: actor.id,
      completionId: completion.id,
      assignmentId: assignment.id,
      choreId: chore.id,
      evidencePath: input.evidencePath,
    });
    const { data, error } = await client.rpc("apply_completion_decision", {
      p_household_id: completion.householdId,
      p_completion_id: completion.id,
      p_assignment_id: assignment.id,
      p_actor_member_id: actor.id,
      p_kind: input.kind,
      p_points_delta: draft.pointsDelta,
      p_reason: draft.reason,
      p_feedback_criterion_ids: input.feedbackCriterionIds ?? [],
      p_evidence_path: input.evidencePath ?? null,
      p_event_type: draft.type,
      p_member_id: completion.memberId,
      p_chore_id: chore.id,
      p_assignment_status: input.kind === "award" ? "approved" : "withheld",
    });
    if (error) raiseDb(error, "decideCompletion");
    const payload = (typeof data === "string" ? JSON.parse(data) : data) as {
      decision_id: string;
      event_id: string;
    };
    const decision = mapDecision(
      await required<DecisionRow>(
        client.from("decisions").select("*").eq("id", payload.decision_id).maybeSingle(),
        "decision",
      ),
    );
    const event = mapLedger(
      await required<LedgerRow>(
        client.from("ledger_events").select("*").eq("id", payload.event_id).maybeSingle(),
        "ledger",
      ),
    );
    return { decision, event };
  }

  return {
    async getHousehold(householdId) {
      const row = await optional<HouseholdRow>(
        client.from("households").select("*").eq("id", householdId).maybeSingle(),
        "getHousehold",
      );
      return row ? mapHousehold(row) : null;
    },

    async listMembers(householdId) {
      const data = await many<MemberRow>(
        client.from("members").select("*").eq("household_id", householdId),
        "listMembers",
      );
      return data
        .map(mapMember)
        .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "parent" ? -1 : 1));
    },

    getMember: loadMember,

    async createMember(actorMemberId, input: CreateMemberInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "add a family member");
      sameHousehold(actor, input.householdId);
      const age = input.age ?? null;
      assertMemberProfile({ role: input.role, age, name: input.name });
      const row = await required<MemberRow>(
        client
          .from("members")
          .insert({
            household_id: input.householdId,
            name: input.name.trim(),
            role: input.role,
            age,
          })
          .select("*")
          .single(),
        "createMember",
      );
      return mapMember(row);
    },

    async updateMember(actorMemberId, memberId, input: UpdateMemberInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "edit a family member");
      const current = await requireActor(memberId);
      sameHousehold(actor, current.householdId);
      const name = input.name ?? current.name;
      const age = input.age === undefined ? current.age : input.age;
      assertMemberProfile({ role: current.role, age, name });
      const row = await required<MemberRow>(
        client.from("members").update({ name: name.trim(), age }).eq("id", memberId).select("*").single(),
        "updateMember",
      );
      return mapMember(row);
    },

    getHouseholdRules: loadRules,

    async updateHouseholdRules(actorMemberId, input: UpdateHouseholdRulesInput) {
      const actor = await requireActor(actorMemberId);
      assertCanUpdateRules(actor.role);
      sameHousehold(actor, input.householdId);
      assertHouseholdRulesShape(input);
      await loadRules(input.householdId);
      const row = await required<RulesRow>(
        client
          .from("household_rules")
          .update({
            completion_requires_approval: input.completionRequiresApproval,
            children_can_request_extra_chores: input.childrenCanRequestExtraChores,
            children_can_request_custom_rewards: input.childrenCanRequestCustomRewards,
            bonus_challenges_enabled: input.bonusChallengesEnabled,
            overdue_policy: input.overduePolicy,
            updated_at: stamp(),
          })
          .eq("household_id", input.householdId)
          .select("*")
          .single(),
        "updateHouseholdRules",
      );
      await appendEvent(
        input.householdId,
        ledgerDraft({
          type: "household_rules_changed",
          pointsDelta: 0,
          actorMemberId: actor.id,
          status: "updated",
          metadata: {
            completionRequiresApproval: input.completionRequiresApproval,
            childrenCanRequestExtraChores: input.childrenCanRequestExtraChores,
            childrenCanRequestCustomRewards: input.childrenCanRequestCustomRewards,
            bonusChallengesEnabled: input.bonusChallengesEnabled,
            overduePolicy: input.overduePolicy,
          },
        }),
      );
      return mapRules(row);
    },

    async listChores(householdId) {
      const data = await many<ChoreRow>(
        client.from("chores").select("*").eq("household_id", householdId).order("name", { ascending: true }),
        "listChores",
      );
      return data.map(mapChore);
    },

    async createChore(actorMemberId, input: CreateChoreInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "create a chore");
      sameHousehold(actor, input.householdId);
      const chore = await insertChore(client, actor, input, appendEvent);
      return chore;
    },

    async updateChore(actorMemberId, choreId, patch: UpdateChoreInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "edit a chore");
      const existing = await loadChore(choreId);
      sameHousehold(actor, existing.householdId);
      const next = mergeChore(existing, patch);
      if (next.fixedMemberId) {
        const fixed = await requireActor(next.fixedMemberId);
        sameHousehold(fixed, existing.householdId);
        if (!isEligible(next, fixed)) {
          throw new DomainError("That chore is not eligible for the fixed member.");
        }
      }
      const row = await required<ChoreRow>(
        client
          .from("chores")
          .update(choreToRow(next))
          .eq("id", choreId)
          .select("*")
          .single(),
        "updateChore",
      );
      const saved = mapChore(row);
      await appendEvent(
        saved.householdId,
        ledgerDraft({
          type: "chore_updated",
          pointsDelta: 0,
          actorMemberId: actor.id,
          choreId: saved.id,
          status: saved.status,
          metadata: { name: saved.name },
        }),
      );
      return saved;
    },

    async planWeek(actorMemberId, input: PlanWeekInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "plan the week");
      sameHousehold(actor, input.householdId);
      assertMonday(input.weekStart);
      const end = weekEnd(input.weekStart);
      const lookback = addDays(input.weekStart, -56);
      const [members, chores, assignmentRows] = await Promise.all([
        many<MemberRow>(client.from("members").select("*").eq("household_id", input.householdId), "members"),
        many<ChoreRow>(client.from("chores").select("*").eq("household_id", input.householdId), "chores"),
        many<AssignmentRow>(
          client
            .from("chore_assignments")
            .select("*")
            .eq("household_id", input.householdId)
            .gte("due_on", lookback)
            .lte("due_on", end),
          "assignments",
        ),
      ]);
      const mappedAssignments = assignmentRows.map(mapAssignment);
      const planned = allocateWeek({
        weekStart: input.weekStart,
        members: members.map(mapMember).map((member) => ({
          id: member.id,
          name: member.name,
          role: member.role,
          age: member.age,
        })),
        chores: chores.map(mapChore).map((chore) => ({
          id: chore.id,
          name: chore.name,
          difficultyPoints: chore.difficultyPoints,
          minAge: chore.minAge,
          eligibleMemberIds: chore.eligibleMemberIds,
          fixedMemberId: chore.fixedMemberId,
          recurrence: chore.recurrence,
          status: chore.status,
          undesirable: chore.undesirable,
        })),
        existing: mappedAssignments
          .filter((row) => row.dueOn >= input.weekStart)
          .map((row) => ({
            choreId: row.choreId,
            memberId: row.memberId,
            dueOn: row.dueOn,
            source: row.source,
          })),
        history: mappedAssignments
          .filter((row) => row.dueOn < input.weekStart)
          .map((row) => ({
            choreId: row.choreId,
            memberId: row.memberId,
            dueOn: row.dueOn,
            source: row.source,
          })),
        overrides: input.overrides,
      });
      if (planned.assignments.length > 0) {
        const assignmentPayload = planned.assignments.map((row) => ({
          id: crypto.randomUUID(),
          household_id: input.householdId,
          chore_id: row.choreId,
          member_id: row.memberId,
          due_on: row.dueOn,
          source: row.source,
          status: "assigned",
          explanation: row.explanation,
        }));
        const eventPayload = assignmentPayload.map((row) => ({
          household_id: input.householdId,
          member_id: row.member_id,
          actor_member_id: actor.id,
          type: "chore_assigned",
          status: "assigned",
          points_delta: 0,
          chore_id: row.chore_id,
          assignment_id: row.id,
          reason: null,
          metadata: { explanation: row.explanation, dueOn: row.due_on, source: row.source },
        }));
        const { error } = await client.rpc("record_week_plan", {
          p_assignments: assignmentPayload,
          p_events: eventPayload,
        });
        if (error) raiseDb(error, "planWeek");
      }
      return listAssignmentRows(input.householdId, { weekStart: input.weekStart });
    },

    listAssignments: listAssignmentRows,

    async submitCompletion(actorMemberId, input: SubmitCompletionInput) {
      const actor = await requireActor(actorMemberId);
      const assignment = mapAssignment(
        await required<AssignmentRow>(
          client.from("chore_assignments").select("*").eq("id", input.assignmentId).maybeSingle(),
          "assignment",
        ),
      );
      sameHousehold(actor, assignment.householdId);
      if (actor.id !== assignment.memberId) {
        throw new DomainError("This chore is assigned to someone else.");
      }
      if (assignment.status !== "assigned" && assignment.status !== "redo") {
        throw new DomainError("This chore is not open for submission.");
      }
      const open = await many<{ id: string }>(
        client.from("completions").select("id").eq("assignment_id", assignment.id).eq("status", "submitted"),
        "completions",
      );
      if (open.length > 0) throw new DomainError("This chore is already waiting for review.");
      const chore = await loadChore(assignment.choreId);
      const rules = await loadRules(assignment.householdId);
      assertPrivateEvidencePath(input.evidencePath, chore.evidenceRequired);
      const completion = mapCompletion(
        await required<CompletionRow>(
          client
            .from("completions")
            .insert({
              household_id: assignment.householdId,
              assignment_id: assignment.id,
              member_id: actor.id,
              checked_criterion_ids: input.checkedCriterionIds ?? [],
              note: input.note?.trim() || null,
              evidence_path: input.evidencePath ?? null,
              status: "submitted",
            })
            .select("*")
            .single(),
          "submitCompletion",
        ),
      );
      await appendEvent(
        assignment.householdId,
        ledgerDraft({
          type: "completion_submitted",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          choreId: chore.id,
          assignmentId: assignment.id,
          completionId: completion.id,
          status: "submitted",
          evidencePath: input.evidencePath ?? null,
        }),
      );
      const needsReview = chore.reviewRequired || rules.completionRequiresApproval;
      if (!needsReview) {
        await applyCompletionDecision(actor, completion, { completionId: completion.id, kind: "award" }, true);
        const decided = await required<CompletionRow>(
          client.from("completions").select("*").eq("id", completion.id).maybeSingle(),
          "completion",
        );
        return mapCompletion(decided);
      }
      await required(
        client.from("chore_assignments").update({ status: "submitted" }).eq("id", assignment.id).select("id").single(),
        "assignment",
      );
      return completion;
    },

    async decideCompletion(actorMemberId, input: DecideCompletionInput) {
      const actor = await requireActor(actorMemberId);
      const completion = mapCompletion(
        await required<CompletionRow>(
          client.from("completions").select("*").eq("id", input.completionId).maybeSingle(),
          "completion",
        ),
      );
      return applyCompletionDecision(actor, completion, input, false);
    },

    async submitAppeal(actorMemberId, input: SubmitAppealInput) {
      const actor = await requireActor(actorMemberId);
      const decision = mapDecision(
        await required<DecisionRow>(
          client.from("decisions").select("*").eq("id", input.decisionId).maybeSingle(),
          "decision",
        ),
      );
      sameHousehold(actor, decision.householdId);
      const completion = mapCompletion(
        await required<CompletionRow>(
          client.from("completions").select("*").eq("id", decision.completionId).maybeSingle(),
          "completion",
        ),
      );
      const pending = await many<{ id: string }>(
        client.from("appeals").select("id").eq("decision_id", decision.id).eq("status", "pending"),
        "appeals",
      );
      const message = submitAppealRule({
        actorRole: actor.role,
        actorId: actor.id,
        completionMemberId: completion.memberId,
        message: input.message,
        pendingExists: pending.length > 0,
      });
      const appeal = mapAppeal(
        await required<AppealRow>(
          client
            .from("appeals")
            .insert({
              household_id: decision.householdId,
              decision_id: decision.id,
              member_id: actor.id,
              message,
              status: "pending",
            })
            .select("*")
            .single(),
          "submitAppeal",
        ),
      );
      await appendEvent(
        decision.householdId,
        ledgerDraft({
          type: "appeal_submitted",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          completionId: completion.id,
          assignmentId: completion.assignmentId,
          status: "pending",
          reason: message,
        }),
      );
      return appeal;
    },

    async resolveAppeal(actorMemberId, input: ResolveAppealInput) {
      const actor = await requireActor(actorMemberId);
      const appeal = mapAppeal(
        await required<AppealRow>(
          client.from("appeals").select("*").eq("id", input.appealId).maybeSingle(),
          "appeal",
        ),
      );
      sameHousehold(actor, appeal.householdId);
      const resolution = resolveAppealRule({
        actorRole: actor.role,
        status: appeal.status,
        resolution: input.resolution,
        note: input.note,
      });
      const saved = mapAppeal(
        await required<AppealRow>(
          client
            .from("appeals")
            .update({
              status: resolution.status,
              resolution_note: resolution.note,
              resolved_by_member_id: actor.id,
              resolved_at: stamp(),
            })
            .eq("id", appeal.id)
            .select("*")
            .single(),
          "resolveAppeal",
        ),
      );
      if (resolution.status === "redo") {
        const decision = mapDecision(
          await required<DecisionRow>(
            client.from("decisions").select("*").eq("id", appeal.decisionId).maybeSingle(),
            "decision",
          ),
        );
        const completion = mapCompletion(
          await required<CompletionRow>(
            client.from("completions").select("*").eq("id", decision.completionId).maybeSingle(),
            "completion",
          ),
        );
        await required(
          client
            .from("chore_assignments")
            .update({ status: "redo" })
            .eq("id", completion.assignmentId)
            .select("id")
            .single(),
          "assignment",
        );
      }
      await appendEvent(
        appeal.householdId,
        ledgerDraft({
          type: "appeal_resolved",
          pointsDelta: 0,
          memberId: appeal.memberId,
          actorMemberId: actor.id,
          status: resolution.status,
          reason: resolution.note,
        }),
      );
      return saved;
    },

    async listRewards(householdId) {
      const data = await many<RewardRow>(
        client.from("rewards").select("*").eq("household_id", householdId).order("name", { ascending: true }),
        "listRewards",
      );
      return data.map(mapReward);
    },

    async createReward(actorMemberId, input: CreateRewardInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "add a reward");
      sameHousehold(actor, input.householdId);
      const name = input.name.trim();
      if (!name) throw new DomainError("A reward needs a name.");
      if (input.cataloguePoints != null) {
        assertWholePoints(input.cataloguePoints, "Catalogue price");
        if (input.cataloguePoints <= 0) throw new DomainError("A catalogue reward needs a point price.");
      }
      const row = await required<RewardRow>(
        client
          .from("rewards")
          .insert({
            household_id: input.householdId,
            name,
            description: input.description?.trim() ?? "",
            catalogue_points: input.cataloguePoints ?? null,
          })
          .select("*")
          .single(),
        "createReward",
      );
      return mapReward(row);
    },

    async requestReward(actorMemberId, input: RequestRewardInput) {
      const actor = await requireActor(actorMemberId);
      const rules = await loadRules(actor.householdId);
      assertCanRequestReward(rules, actor.role);
      const proposedName = input.proposedName.trim();
      if (!proposedName) throw new DomainError("A reward request needs a name.");
      const row = await required<RewardRequestRow>(
        client
          .from("reward_requests")
          .insert({
            household_id: actor.householdId,
            member_id: actor.id,
            proposed_name: proposedName,
            proposed_description: input.proposedDescription?.trim() ?? "",
            status: "pending",
          })
          .select("*")
          .single(),
        "requestReward",
      );
      const request = mapRewardRequest(row);
      await appendEvent(
        actor.householdId,
        ledgerDraft({
          type: "reward_requested",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          rewardRequestId: request.id,
          status: "pending",
          metadata: { name: proposedName },
        }),
      );
      return request;
    },

    async listRewardRequests(householdId) {
      const data = await many<RewardRequestRow>(
        client.from("reward_requests").select("*").eq("household_id", householdId).order("created_at", { ascending: false }),
        "listRewardRequests",
      );
      return data.map(mapRewardRequest);
    },

    async decideRewardRequest(actorMemberId, input: DecideRewardRequestInput) {
      const actor = await requireActor(actorMemberId);
      const current = mapRewardRequest(
        await required<RewardRequestRow>(
          client.from("reward_requests").select("*").eq("id", input.requestId).maybeSingle(),
          "reward request",
        ),
      );
      sameHousehold(actor, current.householdId);
      const decision = decideRewardRequestRule({
        actorRole: actor.role,
        status: current.status,
        accept: input.accept,
        targetPoints: input.targetPoints,
        rejectionReason: input.rejectionReason,
        currentTarget: current.targetPoints,
      });
      const { error } = await client.rpc("apply_reward_decision", {
        p_request_id: current.id,
        p_status: decision.status,
        p_target_points: decision.targetPoints,
        p_conditions: input.conditions?.trim() || null,
        p_rejection_reason: decision.rejectionReason,
        p_actor: actor.id,
        p_event_type: decision.status === "accepted" ? "reward_accepted" : "reward_rejected",
      });
      if (error) raiseDb(error, "decideRewardRequest");
      return mapRewardRequest(
        await required<RewardRequestRow>(
          client.from("reward_requests").select("*").eq("id", current.id).maybeSingle(),
          "reward request",
        ),
      );
    },

    async requestRedemption(actorMemberId, input: RequestRedemptionInput) {
      const actor = await requireActor(actorMemberId);
      if (Boolean(input.rewardRequestId) === Boolean(input.rewardId)) {
        throw new DomainError("A redemption points at one reward.");
      }
      const existing = (
        await many<RedemptionRow>(
          client.from("redemptions").select("*").eq("member_id", actor.id),
          "redemptions",
        )
      ).map(mapRedemption);
      const reservedPoints = existing
        .filter((row) => row.status === "requested")
        .reduce((sum, row) => sum + row.pointsCost, 0);
      let targetPoints: number | null = null;
      let accepted = false;
      let rewardRequestId: string | null = null;
      let rewardId: string | null = null;
      if (input.rewardRequestId) {
        const request = mapRewardRequest(
          await required<RewardRequestRow>(
            client.from("reward_requests").select("*").eq("id", input.rewardRequestId).maybeSingle(),
            "reward request",
          ),
        );
        sameHousehold(actor, request.householdId);
        if (request.memberId !== actor.id) {
          throw new DomainError("This reward belongs to someone else.");
        }
        targetPoints = request.targetPoints;
        accepted = request.status === "accepted";
        rewardRequestId = request.id;
      } else if (input.rewardId) {
        const reward = mapReward(
          await required<RewardRow>(
            client.from("rewards").select("*").eq("id", input.rewardId).maybeSingle(),
            "reward",
          ),
        );
        sameHousehold(actor, reward.householdId);
        targetPoints = reward.cataloguePoints;
        accepted = reward.cataloguePoints != null;
        rewardId = reward.id;
      }
      const active = existing.some((row) => {
        if (row.status !== "requested" && row.status !== "approved" && row.status !== "fulfilled") return false;
        if (rewardRequestId) return row.rewardRequestId === rewardRequestId;
        return row.rewardId === rewardId && row.rewardRequestId == null;
      });
      const { pointsCost } = requestRedemptionRule({
        actorRole: actor.role,
        accepted,
        targetPoints,
        balance: await getBalance(actor.householdId, actor.id),
        reservedPoints,
        hasActiveRedemption: active,
      });
      const redemption = mapRedemption(
        await required<RedemptionRow>(
          client
            .from("redemptions")
            .insert({
              household_id: actor.householdId,
              member_id: actor.id,
              reward_request_id: rewardRequestId,
              reward_id: rewardId,
              points_cost: pointsCost,
              status: "requested",
            })
            .select("*")
            .single(),
          "requestRedemption",
        ),
      );
      await appendEvent(
        actor.householdId,
        ledgerDraft({
          type: "redemption_requested",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          rewardId,
          rewardRequestId,
          redemptionId: redemption.id,
          status: "requested",
        }),
      );
      return redemption;
    },

    async decideRedemption(actorMemberId, input: DecideRedemptionInput) {
      const actor = await requireActor(actorMemberId);
      const redemption = mapRedemption(
        await required<RedemptionRow>(
          client.from("redemptions").select("*").eq("id", input.redemptionId).maybeSingle(),
          "redemption",
        ),
      );
      sameHousehold(actor, redemption.householdId);
      if (input.action === "cancel" && actor.role === "child" && actor.id !== redemption.memberId) {
        throw new DomainError("A child can only cancel their own redemption.");
      }
      const deducted = await many<{ id: string }>(
        client
          .from("ledger_events")
          .select("id")
          .eq("redemption_id", redemption.id)
          .eq("type", "redemption_approved"),
        "redemption ledger",
      );
      const transition = transitionRedemption({
        actorRole: actor.role,
        status: redemption.status,
        action: input.action,
        pointsCost: redemption.pointsCost,
        alreadyDeducted: deducted.length > 0,
        reason: input.reason,
      });
      const { error } = await client.rpc("apply_redemption_decision", {
        p_redemption_id: redemption.id,
        p_status: transition.status,
        p_reason: transition.ledger?.reason ?? input.reason ?? null,
        p_actor: actor.id,
        p_event_type: transition.ledger?.type ?? null,
        p_points_delta: transition.ledger?.pointsDelta ?? 0,
      });
      if (error) raiseDb(error, "decideRedemption");
      return mapRedemption(
        await required<RedemptionRow>(
          client.from("redemptions").select("*").eq("id", redemption.id).maybeSingle(),
          "redemption",
        ),
      );
    },

    async listRedemptions(householdId, memberId) {
      let query = client.from("redemptions").select("*").eq("household_id", householdId);
      if (memberId) query = query.eq("member_id", memberId);
      const data = await many<RedemptionRow>(query.order("created_at", { ascending: false }), "listRedemptions");
      return data.map(mapRedemption);
    },

    async requestExtraChore(actorMemberId, input: RequestExtraChoreInput) {
      const actor = await requireActor(actorMemberId);
      const rules = await loadRules(actor.householdId);
      assertCanRequestExtra(rules, actor.role);
      const note = assertExtraNote(input.note);
      const row = await required<ExtraRow>(
        client
          .from("extra_chore_requests")
          .insert({
            household_id: actor.householdId,
            member_id: actor.id,
            note,
            status: "pending",
          })
          .select("*")
          .single(),
        "requestExtraChore",
      );
      const request = mapExtra(row);
      await appendEvent(
        actor.householdId,
        ledgerDraft({
          type: "extra_chore_requested",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          extraChoreRequestId: request.id,
          status: "pending",
          reason: note,
        }),
      );
      return request;
    },

    async decideExtraChore(actorMemberId, input: DecideExtraChoreInput) {
      const actor = await requireActor(actorMemberId);
      const request = mapExtra(
        await required<ExtraRow>(
          client.from("extra_chore_requests").select("*").eq("id", input.requestId).maybeSingle(),
          "extra chore request",
        ),
      );
      sameHousehold(actor, request.householdId);
      const child = await requireActor(request.memberId);
      let chore: Chore | null = null;
      if (input.choreId) {
        chore = await loadChore(input.choreId);
        if (chore.householdId !== request.householdId) {
          throw new DomainError("That chore is not in this household.");
        }
      }
      const assigning = input.action !== "reject" && (input.action === "assign" || Boolean(input.choreId));
      if (assigning && !input.dueOn) throw new DomainError("Assigning an extra chore needs a due date.");
      if (input.dueOn) assertIsoDate(input.dueOn, "Due date");
      const decision = decideExtraChoreRule({
        actorRole: actor.role,
        status: request.status,
        action: input.action === "reject" ? "reject" : assigning ? "assign" : "approve",
        reason: input.reason,
        chore: chore
          ? {
              id: chore.id,
              minAge: chore.minAge,
              eligibleMemberIds: chore.eligibleMemberIds,
              fixedMemberId: chore.fixedMemberId,
            }
          : null,
        member: child,
      });
      let assignmentId: string | null = null;
      if (decision.choreId && input.dueOn) {
        const clash = await optional<{ id: string }>(
          client
            .from("chore_assignments")
            .select("id")
            .eq("chore_id", decision.choreId)
            .eq("due_on", input.dueOn)
            .maybeSingle(),
          "assignment",
        );
        if (clash) throw new DomainError("That chore is already assigned that day.");
        const created = mapAssignment(
          await required<AssignmentRow>(
            client
              .from("chore_assignments")
              .insert({
                household_id: request.householdId,
                chore_id: decision.choreId,
                member_id: child.id,
                due_on: input.dueOn,
                source: "extra",
                status: "assigned",
                explanation: "Approved as an extra chore.",
              })
              .select("*")
              .single(),
            "assignment",
          ),
        );
        assignmentId = created.id;
        await appendEvent(
          request.householdId,
          ledgerDraft({
            type: "chore_assigned",
            pointsDelta: 0,
            memberId: child.id,
            actorMemberId: actor.id,
            choreId: decision.choreId,
            assignmentId: created.id,
            extraChoreRequestId: request.id,
            status: "assigned",
            metadata: { source: "extra", dueOn: input.dueOn },
          }),
        );
      }
      const saved = mapExtra(
        await required<ExtraRow>(
          client
            .from("extra_chore_requests")
            .update({
              status: decision.status,
              assigned_chore_id: decision.choreId,
              assignment_id: assignmentId,
              rejection_reason: decision.rejectionReason,
              decided_by_member_id: actor.id,
              decided_at: stamp(),
            })
            .eq("id", request.id)
            .select("*")
            .single(),
          "decideExtraChore",
        ),
      );
      await appendEvent(
        request.householdId,
        ledgerDraft({
          type: decision.status === "rejected" ? "extra_chore_rejected" : "extra_chore_approved",
          pointsDelta: 0,
          memberId: child.id,
          actorMemberId: actor.id,
          choreId: decision.choreId,
          assignmentId,
          extraChoreRequestId: request.id,
          status: decision.status,
          reason: decision.rejectionReason,
        }),
      );
      return saved;
    },

    async listExtraChoreRequests(householdId) {
      const data = await many<ExtraRow>(
        client.from("extra_chore_requests").select("*").eq("household_id", householdId).order("created_at", { ascending: false }),
        "listExtraChoreRequests",
      );
      return data.map(mapExtra);
    },

    async listLedger(householdId, filter?: LedgerFilter) {
      let query = client.from("ledger_events").select("*").eq("household_id", householdId);
      if (filter?.memberId) query = query.eq("member_id", filter.memberId);
      if (filter?.withheldOrDeductedOnly) {
        query = query.in("type", ["points_withheld", "points_deducted"]);
      } else if (filter?.types && filter.types.length > 0) {
        query = query.in("type", filter.types);
      }
      const limit = Math.min(Math.max(filter?.limit ?? 100, 1), 500);
      const data = await many<LedgerRow>(
        query.order("created_at", { ascending: false }).limit(limit),
        "listLedger",
      );
      return data.map(mapLedger);
    },

    async getBalance(householdId, memberId) {
      return getBalance(householdId, memberId);
    },

    async adjustPoints(actorMemberId, input: AdjustPointsInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "adjust points");
      const member = await requireActor(input.memberId);
      sameHousehold(actor, member.householdId);
      assertPrivateEvidencePath(input.evidencePath, false);
      const draft = adjustMemberPoints({
        memberId: member.id,
        actorMemberId: actor.id,
        pointsDelta: input.pointsDelta,
        reason: input.reason,
        evidencePath: input.evidencePath,
      });
      return appendEvent(member.householdId, draft);
    },

    async summarizeFairness(householdId, weekStart) {
      assertMonday(weekStart);
      const [members, assignments, chores] = await Promise.all([
        many<MemberRow>(client.from("members").select("*").eq("household_id", householdId), "members"),
        listAssignmentRows(householdId, { weekStart }),
        many<{ id: string; difficulty_points: number }>(
          client.from("chores").select("id, difficulty_points").eq("household_id", householdId),
          "chores",
        ),
      ]);
      const effort = new Map(chores.map((chore) => [chore.id, chore.difficulty_points]));
      return summarizeFairnessRule({
        weekStart,
        members: members.map(mapMember).map((member) => ({
          id: member.id,
          name: member.name,
          role: member.role,
        })),
        rows: assignments.map((assignment) => ({
          memberId: assignment.memberId,
          dueOn: assignment.dueOn,
          difficultyPoints: effort.get(assignment.choreId) ?? 0,
          completed: assignment.status === "approved",
        })),
      });
    },

    async createBonusChallenge(actorMemberId, input: CreateBonusChallengeInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "create a bonus challenge");
      sameHousehold(actor, input.householdId);
      const rules = await loadRules(input.householdId);
      if (!rules.bonusChallengesEnabled) {
        throw new DomainError("Bonus challenges are turned off for this household.");
      }
      const title = input.title.trim();
      const objective = input.objective.trim();
      if (!title || !objective) throw new DomainError("A challenge needs a title and an objective.");
      assertWholePoints(input.points, "Challenge");
      if (input.points <= 0) throw new DomainError("A challenge award has to be more than zero points.");
      if (input.deadline) assertIsoDate(input.deadline, "Deadline");
      const members = (
        await many<MemberRow>(client.from("members").select("*").eq("household_id", input.householdId), "members")
      ).map(mapMember);
      const children = new Set(members.filter((member) => member.role === "child").map((member) => member.id));
      for (const memberId of input.eligibleMemberIds ?? []) {
        if (!children.has(memberId)) {
          throw new DomainError("A challenge can only include children in this household.");
        }
      }
      const row = await required<ChallengeRow>(
        client
          .from("bonus_challenges")
          .insert({
            household_id: input.householdId,
            title,
            objective,
            points: input.points,
            deadline: input.deadline ?? null,
            eligible_member_ids: input.eligibleMemberIds ?? [],
            status: "open",
            created_by_member_id: actor.id,
          })
          .select("*")
          .single(),
        "createBonusChallenge",
      );
      const challenge = mapChallenge(row);
      await appendEvent(
        input.householdId,
        ledgerDraft({
          type: "bonus_challenge_created",
          pointsDelta: 0,
          actorMemberId: actor.id,
          challengeId: challenge.id,
          status: "open",
          metadata: { title, points: input.points },
        }),
      );
      return challenge;
    },

    async submitBonusChallenge(actorMemberId, challengeId) {
      const actor = await requireActor(actorMemberId);
      if (actor.role !== "child") throw new DomainError("A child submits a bonus challenge.");
      const challenge = mapChallenge(
        await required<ChallengeRow>(
          client.from("bonus_challenges").select("*").eq("id", challengeId).maybeSingle(),
          "challenge",
        ),
      );
      sameHousehold(actor, challenge.householdId);
      if (challenge.status !== "open") throw new DomainError("This challenge is not open.");
      if (challenge.eligibleMemberIds.length > 0 && !challenge.eligibleMemberIds.includes(actor.id)) {
        throw new DomainError("This challenge is not open to that child.");
      }
      const today = stamp().slice(0, 10);
      if (challenge.deadline && today > challenge.deadline) {
        throw new DomainError("This challenge's deadline has passed.");
      }
      const row = await required<ChallengeRow>(
        client
          .from("bonus_challenges")
          .update({ status: "submitted", submitted_by_member_id: actor.id })
          .eq("id", challenge.id)
          .select("*")
          .single(),
        "submitBonusChallenge",
      );
      const saved = mapChallenge(row);
      await appendEvent(
        challenge.householdId,
        ledgerDraft({
          type: "bonus_challenge_submitted",
          pointsDelta: 0,
          memberId: actor.id,
          actorMemberId: actor.id,
          challengeId: challenge.id,
          status: "submitted",
        }),
      );
      return saved;
    },

    async decideBonusChallenge(actorMemberId, input: DecideBonusChallengeInput) {
      const actor = await requireActor(actorMemberId);
      assertParent(actor.role, "decide a bonus challenge");
      const challenge = mapChallenge(
        await required<ChallengeRow>(
          client.from("bonus_challenges").select("*").eq("id", input.challengeId).maybeSingle(),
          "challenge",
        ),
      );
      sameHousehold(actor, challenge.householdId);
      if (!challenge.submittedByMemberId) {
        throw new DomainError("This challenge has not been submitted.");
      }
      const awards = await many<{ id: string }>(
        client
          .from("ledger_events")
          .select("id")
          .eq("challenge_id", challenge.id)
          .eq("type", "bonus_challenge_completed"),
        "challenge awards",
      );
      const draft =
        input.kind === "award"
          ? awardForChallenge({
              memberId: challenge.submittedByMemberId,
              actorMemberId: actor.id,
              challengeId: challenge.id,
              points: challenge.points,
              alreadyAwarded: awards.length > 0,
            })
          : withholdForChallenge({
              memberId: challenge.submittedByMemberId,
              actorMemberId: actor.id,
              challengeId: challenge.id,
              reason: input.reason,
            });
      if (input.kind === "award" && challenge.status !== "submitted" && challenge.status !== "withheld") {
        throw new DomainError("This challenge is not waiting for a decision.");
      }
      if (input.kind === "withhold" && challenge.status !== "submitted") {
        throw new DomainError("This challenge is not waiting for a decision.");
      }
      const { error } = await client.rpc("apply_challenge_decision", {
        p_challenge_id: challenge.id,
        p_status: input.kind === "award" ? "completed" : "withheld",
        p_actor: actor.id,
        p_member_id: challenge.submittedByMemberId,
        p_event_type: draft.type,
        p_points_delta: draft.pointsDelta,
        p_reason: draft.reason,
      });
      if (error) raiseDb(error, "decideBonusChallenge");
      return mapChallenge(
        await required<ChallengeRow>(
          client.from("bonus_challenges").select("*").eq("id", challenge.id).maybeSingle(),
          "challenge",
        ),
      );
    },

    async uploadEvidence(actorMemberId, input: UploadEvidenceInput) {
      const actor = await requireActor(actorMemberId);
      sameHousehold(actor, input.householdId);
      assertEvidenceAllowed(input.contentType, input.bytes.byteLength);
      const safe = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 80) || "evidence";
      const path = `${input.householdId}/${actor.id}/${crypto.randomUUID()}-${safe}`;
      const { error } = await client.storage.from("evidence").upload(path, input.bytes, {
        contentType: input.contentType,
        upsert: false,
      });
      if (error) throw new Error(`uploadEvidence: ${error.message}`);
      return { path };
    },
  };

  async function getBalance(householdId: string, memberId: string): Promise<number> {
    const member = await loadMember(memberId);
    if (!member || member.householdId !== householdId) {
      throw new DomainError("That profile is not in this household.");
    }
    const { data, error } = await client.rpc("member_balance", { hid: householdId, mid: memberId });
    if (error) raiseDb(error, "getBalance");
    const value = Number(data);
    if (!Number.isFinite(value)) throw new Error("getBalance: unexpected result");
    return value;
  }
}

async function insertChore(
  client: SupabaseClient,
  actor: Member,
  input: CreateChoreInput,
  appendEvent: (householdId: string, draft: ReturnType<typeof ledgerDraft>) => Promise<LedgerEvent>,
): Promise<Chore> {
  const name = input.name.trim();
  if (!name) throw new DomainError("A chore needs a name.");
  assertWholePoints(input.difficultyPoints, "Difficulty");
  if (input.difficultyPoints <= 0) throw new DomainError("Difficulty has to be a positive whole number.");
  const points = input.points ?? input.difficultyPoints;
  assertWholePoints(points, "Chore points");
  if (points < 0) throw new DomainError("Chore points cannot be negative.");
  const recurrence = input.recurrence ?? { kind: "none" as const };
  assertRecurrence(recurrence);
  const minAge = input.minAge ?? null;
  const eligibleMemberIds = input.eligibleMemberIds === undefined ? null : input.eligibleMemberIds;
  if (input.fixedMemberId) {
    const { data, error } = await client.from("members").select("*").eq("id", input.fixedMemberId).maybeSingle();
    if (error) raiseDb(error, "member");
    if (!data) throw new DomainError("That profile was not found.");
    const fixed = mapMember(data as MemberRow);
    sameHousehold(fixed, input.householdId);
    if (!isEligible({ minAge, eligibleMemberIds }, fixed)) {
      throw new DomainError("That chore is not eligible for the fixed member.");
    }
  }
  const { data, error } = await client
    .from("chores")
    .insert({
      household_id: input.householdId,
      name,
      description: input.description?.trim() ?? "",
      room: input.room ?? null,
      difficulty_points: input.difficultyPoints,
      estimated_minutes: input.estimatedMinutes ?? null,
      min_age: minAge,
      suitability_tags: input.suitabilityTags ?? [],
      eligible_member_ids: eligibleMemberIds,
      fixed_member_id: input.fixedMemberId ?? null,
      recurrence,
      status: input.status ?? "active",
      quality_criteria: cleanCriteria(input.qualityCriteria),
      evidence_required: input.evidenceRequired ?? false,
      review_required: input.reviewRequired ?? true,
      undesirable: input.undesirable ?? false,
      points,
    })
    .select("*")
    .single();
  if (error) raiseDb(error, "createChore");
  const chore = mapChore(data as ChoreRow);
  await appendEvent(
    chore.householdId,
    ledgerDraft({
      type: "chore_created",
      pointsDelta: 0,
      actorMemberId: actor.id,
      choreId: chore.id,
      status: chore.status,
      metadata: { name: chore.name },
    }),
  );
  return chore;
}

function mergeChore(existing: Chore, patch: UpdateChoreInput): Chore {
  const next: Chore = {
    ...existing,
    name: patch.name === undefined ? existing.name : patch.name.trim(),
    description: patch.description === undefined ? existing.description : patch.description,
    room: patch.room === undefined ? existing.room : patch.room,
    difficultyPoints: patch.difficultyPoints ?? existing.difficultyPoints,
    estimatedMinutes: patch.estimatedMinutes === undefined ? existing.estimatedMinutes : patch.estimatedMinutes,
    minAge: patch.minAge === undefined ? existing.minAge : patch.minAge,
    suitabilityTags: patch.suitabilityTags ?? existing.suitabilityTags,
    eligibleMemberIds: patch.eligibleMemberIds === undefined ? existing.eligibleMemberIds : patch.eligibleMemberIds,
    fixedMemberId: patch.fixedMemberId === undefined ? existing.fixedMemberId : patch.fixedMemberId,
    recurrence: patch.recurrence ?? existing.recurrence,
    status: patch.status ?? existing.status,
    qualityCriteria: patch.qualityCriteria === undefined ? existing.qualityCriteria : cleanCriteria(patch.qualityCriteria),
    evidenceRequired: patch.evidenceRequired ?? existing.evidenceRequired,
    reviewRequired: patch.reviewRequired ?? existing.reviewRequired,
    undesirable: patch.undesirable ?? existing.undesirable,
    points: patch.points ?? existing.points,
  };
  if (!next.name) throw new DomainError("A chore needs a name.");
  assertWholePoints(next.difficultyPoints, "Difficulty");
  if (next.difficultyPoints <= 0) throw new DomainError("Difficulty has to be a positive whole number.");
  assertWholePoints(next.points, "Chore points");
  if (next.points < 0) throw new DomainError("Chore points cannot be negative.");
  assertRecurrence(next.recurrence);
  return next;
}

function choreToRow(chore: Chore): Record<string, unknown> {
  return {
    name: chore.name,
    description: chore.description,
    room: chore.room,
    difficulty_points: chore.difficultyPoints,
    estimated_minutes: chore.estimatedMinutes,
    min_age: chore.minAge,
    suitability_tags: chore.suitabilityTags,
    eligible_member_ids: chore.eligibleMemberIds,
    fixed_member_id: chore.fixedMemberId,
    recurrence: chore.recurrence,
    status: chore.status,
    quality_criteria: chore.qualityCriteria,
    evidence_required: chore.evidenceRequired,
    review_required: chore.reviewRequired,
    undesirable: chore.undesirable,
    points: chore.points,
  };
}
