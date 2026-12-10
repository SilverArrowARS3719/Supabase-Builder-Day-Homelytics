import type {
  Appeal,
  Chore,
  ChoreAssignment,
  Completion,
  ExtraChoreRequest,
  Household,
  HouseholdRules,
  LedgerEvent,
  Member,
  Redemption,
  Reward,
  RewardRequest,
} from "../../contracts/types";
import { addDays, startOfWeek, todayString } from "../../dates";

/**
 * DEMO DATA ONLY. This seed is mocked data for the in-memory DemoRepository.
 * Nothing here is saved to a server.
 */
export interface DemoState {
  version: 1;
  counter: number;
  household: Household;
  members: Member[];
  rules: HouseholdRules;
  chores: Chore[];
  assignments: ChoreAssignment[];
  completions: Completion[];
  appeals: Appeal[];
  ledger: LedgerEvent[];
  rewards: Reward[];
  rewardRequests: RewardRequest[];
  redemptions: Redemption[];
  extraRequests: ExtraChoreRequest[];
}

export type SeedMode = "demo-family" | "blank";

export interface SeedOptions {
  householdName?: string;
  mode?: SeedMode;
  /** Add starter chores + catalogue rewards (also in blank mode). */
  starters?: boolean;
}

const H = "hh_demo";
const nowIso = () => new Date().toISOString();

function checklist(prefix: string, items: string[]) {
  return items.map((text, i) => ({ id: `${prefix}_c${i + 1}`, text }));
}

function chore(
  id: string,
  p: {
    name: string;
    description: string;
    room: string;
    effort: number;
    reward: number;
    minutes: number | null;
    minAge: number | null;
    allowed?: string[];
    blocked?: string[];
    items: string[];
    kind?: Chore["recurrence"]["kind"];
    days?: number[];
    review?: boolean;
    evidence?: boolean;
  },
  startsOn: string,
  createdById: string,
): Chore {
  return {
    id,
    householdId: H,
    name: p.name,
    description: p.description,
    room: p.room,
    effortPoints: p.effort,
    rewardPoints: p.reward,
    estimatedMinutes: p.minutes,
    eligibility: {
      suggestedMinAge: p.minAge,
      allowedMemberIds: p.allowed ?? [],
      blockedMemberIds: p.blocked ?? [],
    },
    checklist: checklist(id, p.items),
    recurrence: {
      kind: p.kind ?? "none",
      days: p.days ?? [],
      status: "active",
      startsOn,
      endsOn: null,
    },
    requiresReview: p.review ?? true,
    evidenceRequired: p.evidence ?? false,
    archived: false,
    createdById,
    createdAt: nowIso(),
  };
}

export function starterChores(createdById: string): Chore[] {
  const start = startOfWeek(todayString());
  return [
    chore("ch_table", {
      name: "Set the table",
      description: "Get the table ready before dinner.",
      room: "Kitchen",
      effort: 2,
      reward: 10,
      minutes: 5,
      minAge: 5,
      items: ["Plates for everyone", "Cups and cutlery", "Napkins out"],
      kind: "days",
      days: [1, 2, 3, 4, 5],
      review: false,
    }, start, createdById),
    chore("ch_dishwasher", {
      name: "Load the dishwasher",
      description: "Rinse and load dishes after dinner.",
      room: "Kitchen",
      effort: 3,
      reward: 15,
      minutes: 15,
      minAge: 8,
      items: ["Scrape plates into the bin", "Bowls and plates on the bottom rack", "Cups on the top rack", "Dishwasher door closed"],
      kind: "daily",
    }, start, createdById),
    chore("ch_trash", {
      name: "Take out the trash",
      description: "Bins from the kitchen and bathroom to the outside bin.",
      room: "Outdoors",
      effort: 3,
      reward: 15,
      minutes: 10,
      minAge: 10,
      items: ["Kitchen bin emptied", "New bag in the bin", "Bag in the outside bin"],
      kind: "days",
      days: [2, 5],
    }, start, createdById),
    chore("ch_plants", {
      name: "Water the plants",
      description: "A small splash for each plant.",
      room: "Living room",
      effort: 1,
      reward: 5,
      minutes: 5,
      minAge: null,
      items: ["Every pot checked", "No spills on the floor"],
      kind: "weekly",
      days: [0],
      review: false,
    }, start, createdById),
    chore("ch_bathroom", {
      name: "Wipe the bathroom sink & mirror",
      description: "Quick clean so the bathroom is fresh for everyone.",
      room: "Bathroom",
      effort: 5,
      reward: 25,
      minutes: 20,
      minAge: 12,
      items: ["Sink wiped and dry", "Mirror streak-free", "Counter cleared", "Cloth rinsed and hung"],
      kind: "weekly",
      days: [6],
      evidence: true,
    }, start, createdById),
    chore("ch_bedroom", {
      name: "Tidy your bedroom",
      description: "Floor clear, bed made, clothes put away.",
      room: "Bedroom",
      effort: 2,
      reward: 10,
      minutes: 10,
      minAge: null,
      items: ["Bed made", "Clothes in the hamper or put away", "Floor clear"],
      kind: "daily",
    }, start, createdById),
    chore("ch_vacuum", {
      name: "Vacuum the living room",
      description: "Vacuum the floor and under the sofa edges.",
      room: "Living room",
      effort: 4,
      reward: 20,
      minutes: 20,
      minAge: 10,
      items: ["Toys and cushions moved", "Whole floor vacuumed", "Vacuum put away"],
      kind: "weekly",
      days: [6],
    }, start, createdById),
    chore("ch_fish", {
      name: "Feed the fish",
      description: "One pinch of food, no more.",
      room: "Living room",
      effort: 1,
      reward: 5,
      minutes: 2,
      minAge: null,
      items: ["One pinch of food", "Lid closed"],
      kind: "daily",
      review: false,
    }, start, createdById),
  ];
}

export function starterRewards(createdById: string): Reward[] {
  const base = { householdId: H, origin: "catalogue" as const, forMemberId: null, conditions: "", active: true, createdById, createdAt: nowIso() };
  return [
    { ...base, id: "rw_movie", title: "Pick the family movie", description: "You choose movie night.", emoji: "🎬", pointsCost: 100 },
    { ...base, id: "rw_icecream", title: "Ice cream outing", description: "A trip to the ice cream shop.", emoji: "🍦", pointsCost: 150 },
    { ...base, id: "rw_screen", title: "30 extra minutes of screen time", description: "Use any day this week.", emoji: "🎮", pointsCost: 60, conditions: "Not on school nights." },
    { ...base, id: "rw_dinner", title: "Choose dinner", description: "Pick what the family eats tonight.", emoji: "🍕", pointsCost: 80 },
    { ...base, id: "rw_lego", title: "New building set", description: "A building set up to a set budget.", emoji: "🧱", pointsCost: 400 },
  ];
}

export function defaultRules(): HouseholdRules {
  return {
    householdId: H,
    requireApproval: true,
    evidenceRequiredChoreIds: [],
    allowExtraChoreRequests: true,
    allowCustomRewardRequests: true,
    allowBonusChallenges: true,
    overdueHandling: "no_penalty_reminder",
    pointsPolicyNote: "Effort counts. If points are withheld you will always see why, and you can ask for a second look.",
    updatedAt: nowIso(),
  };
}

export function seedState(opts: SeedOptions = {}): DemoState {
  const mode = opts.mode ?? "demo-family";
  const starters = opts.starters ?? true;
  const t = todayString();
  const created = nowIso();

  const household: Household = { id: H, name: opts.householdName?.trim() || "The Sunnyside Family", createdAt: created };

  const members: Member[] =
    mode === "blank"
      ? []
      : [
          { id: "m_maya", householdId: H, name: "Maya", role: "parent", age: null, avatar: "🌻", color: "sun", createdAt: created },
          { id: "m_daniel", householdId: H, name: "Daniel", role: "parent", age: null, avatar: "🌳", color: "leaf", createdAt: created },
          { id: "m_ari", householdId: H, name: "Ari", role: "child", age: 14, avatar: "🦊", color: "coral", createdAt: created },
          { id: "m_noor", householdId: H, name: "Noor", role: "child", age: 10, avatar: "🐼", color: "sky", createdAt: created },
          { id: "m_kai", householdId: H, name: "Kai", role: "child", age: 6, avatar: "🐥", color: "berry", createdAt: created },
        ];

  const parentId = "m_maya";
  const chores = starters ? starterChores(parentId) : [];
  const rewards = starters ? starterRewards(parentId) : [];

  const state: DemoState = {
    version: 1,
    counter: 100,
    household,
    members,
    rules: defaultRules(),
    chores,
    assignments: [],
    completions: [],
    appeals: [],
    ledger: [],
    rewards,
    rewardRequests: [],
    redemptions: [],
    extraRequests: [],
  };

  if (mode === "blank") return state;

  // ---- demo starting balances (clearly labelled as seed data)
  const seedEvent = (id: string, memberId: string, delta: number): LedgerEvent => ({
    id,
    householdId: H,
    memberId,
    type: "points_adjusted",
    status: "adjusted",
    pointsDelta: delta,
    refs: {},
    actorId: parentId,
    reason: "Demo starting balance (seed data)",
    evidenceRef: null,
    summary: `Starting balance of ${delta} points`,
    metadata: { seed: true },
    idempotencyKey: `seed:${id}`,
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
  });
  state.ledger.push(seedEvent("le_seed_ari", "m_ari", 180), seedEvent("le_seed_noor", "m_noor", 95), seedEvent("le_seed_kai", "m_kai", 40));

  // ---- this week's assignments (so the planner + child homes are not empty)
  const assign = (
    id: string,
    choreId: string,
    assigneeId: string,
    dueDate: string,
    note: string,
    fixed = false,
  ): ChoreAssignment => ({
    id,
    householdId: H,
    choreId,
    assigneeId,
    dueDate,
    fixed,
    source: fixed ? "manual" : "allocated",
    status: "assigned",
    allocationNote: note,
    createdById: parentId,
    createdAt: created,
  });

  if (starters) {
    state.assignments.push(
      assign("as_1", "ch_dishwasher", "m_ari", t, "Ari: eligible (age 8+) and the lightest load so far this week."),
      assign("as_2", "ch_table", "m_kai", t, "Kai: eligible (age 5+); simple, short task.", true),
      assign("as_3", "ch_bedroom", "m_noor", t, "Noor: everyone tidies their own room."),
      assign("as_4", "ch_plants", "m_noor", t, "Noor: rotates with Kai each week."),
      assign("as_5", "ch_trash", "m_ari", addDays(t, 1), "Ari: eligible (age 10+); Noor did it last time."),
      assign("as_6", "ch_vacuum", "m_noor", addDays(startOfWeek(t), 5), "Noor: balances Ari's bathroom task (effort 5)."),
      assign("as_7", "ch_bathroom", "m_ari", addDays(startOfWeek(t), 5), "Ari: parent-set age 12+, eligible."),
    );

    // One submission waiting for review so the parent flow is demo-ready.
    const sub: Completion = {
      id: "cp_seed_1",
      householdId: H,
      assignmentId: "as_8",
      choreId: "ch_fish",
      submittedById: "m_noor",
      submittedAt: new Date(Date.now() - 3600000).toISOString(),
      checkedItemIds: ["ch_fish_c1"],
      note: "Fed them this morning.",
      evidenceRef: null,
      status: "submitted",
      decision: null,
    };
    state.assignments.push({ ...assign("as_8", "ch_fish", "m_noor", t, "Noor: daily feeding rotation."), status: "submitted" });
    state.completions.push(sub);
    state.ledger.push({
      id: "le_seed_sub",
      householdId: H,
      memberId: "m_noor",
      type: "chore_submitted",
      status: "submitted",
      pointsDelta: 0,
      refs: { choreId: "ch_fish", assignmentId: "as_8", completionId: "cp_seed_1" },
      actorId: "m_noor",
      reason: "",
      evidenceRef: null,
      summary: "Noor submitted “Feed the fish” for review",
      metadata: {},
      idempotencyKey: null,
      createdAt: sub.submittedAt,
    });

    state.ledger.push({
      id: "le_seed_withhold_dishwasher",
      householdId: H,
      memberId: "m_ari",
      type: "points_withheld",
      status: "withheld",
      pointsDelta: 0,
      refs: { choreId: "ch_dishwasher", assignmentId: "as_1" },
      actorId: parentId,
      reason: "Cups weren't on the top rack, so check 3 isn't met yet.",
      evidenceRef: null,
      summary: "Points withheld for Ari’s “Load the dishwasher”",
      metadata: {},
      idempotencyKey: "withhold:seed:as_1",
      createdAt: new Date(Date.now() - 8 * 60000).toISOString(),
    });

    // Child reward goals: one approved (progress visible) and one pending.
    state.rewards.push({
      id: "rw_headphones",
      householdId: H,
      title: "New headphones",
      description: "Over-ear headphones for music and calls.",
      emoji: "🎧",
      pointsCost: 250,
      origin: "child_request",
      forMemberId: "m_ari",
      conditions: "Keep the weekly chores going.",
      active: true,
      createdById: parentId,
      createdAt: created,
    });
    state.rewardRequests.push(
      {
        id: "rq_headphones",
        householdId: H,
        requestedById: "m_ari",
        title: "New headphones",
        description: "Mine broke and I use them every day.",
        status: "accepted",
        targetPoints: 250,
        conditions: "Keep the weekly chores going.",
        decisionReason: "",
        decidedById: parentId,
        decidedAt: created,
        rewardId: "rw_headphones",
        createdAt: created,
      },
      {
        id: "rq_sleepover",
        householdId: H,
        requestedById: "m_noor",
        title: "Sleepover with two friends",
        description: "Can I earn a sleepover at our house?",
        status: "pending",
        targetPoints: null,
        conditions: "",
        decisionReason: "",
        decidedById: null,
        decidedAt: null,
        rewardId: null,
        createdAt: created,
      },
    );

    state.extraRequests.push({
      id: "ex_seed_1",
      householdId: H,
      requestedById: "m_ari",
      message: "I can wash the car this weekend if that earns points.",
      preferredChoreId: null,
      status: "pending",
      assignmentId: null,
      decisionReason: "",
      decidedById: null,
      createdAt: created,
    });
  }

  return state;
}
