"use client";

import { useState } from "react";
import type { Chore, Member, RecurrenceKind } from "@/lib/contracts/types";
import type { ChoreInput } from "@/lib/data/repository";
import { todayString, weekdayShort } from "@/lib/dates";
import { Button, Card, CardHeader, Select, TextArea, TextField, Toggle, cn } from "@/components/ui";

type Rule = "age" | "allow" | "block";

const ROOMS = ["Kitchen", "Bathroom", "Bedroom", "Living room", "Outdoors", "Laundry", "Pets", "Other"];

/** Create / edit a chore: effort, eligibility, checklist, recurrence, review & evidence. */
export function ChoreForm({
  initial,
  kids,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Chore;
  kids: Member[];
  submitLabel: string;
  onSubmit: (v: ChoreInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [room, setRoom] = useState(initial?.room ?? "Kitchen");
  const [effort, setEffort] = useState(String(initial?.effortPoints ?? 3));
  const [reward, setReward] = useState(String(initial?.rewardPoints ?? initial?.effortPoints ?? 3));
  const [rewardTouched, setRewardTouched] = useState(!!initial);
  const [minutes, setMinutes] = useState(initial?.estimatedMinutes ? String(initial.estimatedMinutes) : "");
  const [minAge, setMinAge] = useState(initial?.eligibility.suggestedMinAge ? String(initial.eligibility.suggestedMinAge) : "");
  const [rules, setRules] = useState<Record<string, Rule>>(() => {
    const out: Record<string, Rule> = {};
    for (const k of kids) {
      out[k.id] = initial?.eligibility.blockedMemberIds.includes(k.id) ? "block" : initial?.eligibility.allowedMemberIds.includes(k.id) ? "allow" : "age";
    }
    return out;
  });
  const [items, setItems] = useState<string[]>(initial?.checklist.map((c) => c.text) ?? ["", ""]);
  const [kind, setKind] = useState<RecurrenceKind>(initial?.recurrence.kind ?? "none");
  const [days, setDays] = useState<number[]>(initial?.recurrence.days ?? [1]);
  const [requiresReview, setRequiresReview] = useState(initial?.requiresReview ?? true);
  const [evidenceRequired, setEvidenceRequired] = useState(initial?.evidenceRequired ?? false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Give the chore a name.");
    const eff = Number(effort);
    if (!Number.isInteger(eff) || eff < 1 || eff > 10) return setError("Effort should be a whole number from 1 to 10.");
    const pts = Number(reward);
    if (!Number.isInteger(pts) || pts < 0) return setError("Points should be a whole number (0 or more).");
    if (kind === "days" && days.length === 0) return setError("Choose at least one day for this schedule.");
    const cleaned = items.map((i) => i.trim()).filter(Boolean);
    if (cleaned.length === 0) return setError("Add at least one quality check so children know what “done well” looks like.");
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        room,
        effortPoints: eff,
        rewardPoints: pts,
        estimatedMinutes: minutes ? Number(minutes) : null,
        eligibility: {
          suggestedMinAge: minAge ? Number(minAge) : null,
          allowedMemberIds: Object.entries(rules).filter(([, r]) => r === "allow").map(([id]) => id),
          blockedMemberIds: Object.entries(rules).filter(([, r]) => r === "block").map(([id]) => id),
        },
        checklist: cleaned.map((text) => ({ text })),
        recurrence: {
          kind,
          days: kind === "daily" ? [] : kind === "weekly" ? days.slice(0, 1) : days,
          status: initial?.recurrence.status ?? "active",
          startsOn: initial?.recurrence.startsOn ?? todayString(),
          endsOn: initial?.recurrence.endsOn ?? null,
        },
        requiresReview,
        evidenceRequired,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Card>
        <CardHeader title="The basics" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Chore name" value={name} onChange={(e) => setName(e.target.value)} className="sm:col-span-2" placeholder="e.g. Load the dishwasher" />
          <TextArea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="sm:col-span-2" rows={2} />
          <Select label="Room / category" value={room} onChange={(e) => setRoom(e.target.value)}>
            {[...new Set([...ROOMS, room])].map((r) => <option key={r}>{r}</option>)}
          </Select>
          <TextField label="Estimated minutes (optional)" type="number" inputMode="numeric" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <TextField label="Effort (1–10)" type="number" inputMode="numeric" min={1} max={10} value={effort} onChange={(e) => { setEffort(e.target.value); if (!rewardTouched) setReward(e.target.value); }} hint="How much work it is. Used for fair sharing across the family." />
          <TextField label="Points awarded" type="number" inputMode="numeric" min={0} value={reward} onChange={(e) => { setReward(e.target.value); setRewardTouched(true); }} hint="What a child earns when you approve it." />
        </div>
      </Card>

      <Card>
        <CardHeader title="Who is it suitable for?" subtitle="Age is only a hint. You decide for each child." />
        <TextField label="Suggested minimum age (optional)" type="number" inputMode="numeric" min={1} max={19} value={minAge} onChange={(e) => setMinAge(e.target.value)} className="mb-3 max-w-xs" />
        {kids.length === 0 ? (
          <p className="text-sm text-ink-muted">Add children in Family to set per-child suitability.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {kids.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{k.name} <span className="font-normal text-ink-muted">(age {k.age})</span></span>
                <Select label={`Suitability for ${k.name}`} value={rules[k.id]} onChange={(e) => setRules((cur) => ({ ...cur, [k.id]: e.target.value as Rule }))} className="w-64 [&>label]:sr-only">
                  <option value="age">Follow the age hint</option>
                  <option value="allow">Always suitable</option>
                  <option value="block">Not suitable</option>
                </Select>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Quality checklist" subtitle="Children see this before they start and when they submit. You review against it." />
        <ul className="flex flex-col gap-2">
          {items.map((text, i) => (
            <li key={i} className="flex items-end gap-2">
              <TextField label={`Check ${i + 1}`} value={text} onChange={(e) => setItems((cur) => cur.map((t, j) => (j === i ? e.target.value : t)))} className="flex-1" placeholder="e.g. Cups on the top rack" />
              <Button variant="ghost" aria-label={`Remove check ${i + 1}`} onClick={() => setItems((cur) => cur.filter((_, j) => j !== i))}>✕</Button>
            </li>
          ))}
        </ul>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setItems((cur) => [...cur, ""])}>+ Add a check</Button>
      </Card>

      <Card>
        <CardHeader title="Schedule" />
        <Select label="Repeats" value={kind} onChange={(e) => setKind(e.target.value as RecurrenceKind)} className="max-w-xs">
          <option value="none">One-off (no repeat)</option>
          <option value="daily">Every day</option>
          <option value="weekly">Weekly</option>
          <option value="days">Selected days</option>
        </Select>
        {(kind === "weekly" || kind === "days") && (
          <fieldset className="mt-3">
            <legend className="mb-1.5 text-sm font-semibold text-forest-900">{kind === "weekly" ? "Which day?" : "Which days?"}</legend>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={days.includes(d)}
                  onClick={() => (kind === "weekly" ? setDays([d]) : toggleDay(d))}
                  className={cn("min-h-11 min-w-12 rounded-control border px-3 text-sm font-semibold transition-[background-color,border-color,transform] duration-150 ease-snap active:scale-95", days.includes(d) ? "border-gold-500 bg-gold-500 text-indigo-900" : "border-line bg-raised text-ink-soft hover:bg-forest-50")}
                >
                  {weekdayShort(d)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </Card>

      <Card>
        <CardHeader title="Review & evidence" />
        <Toggle label="Parent reviews this chore" description="You decide whether to award points after it's submitted." checked={requiresReview} onChange={setRequiresReview} />
        <Toggle label="Photo / evidence required" description="Only for chores where it really helps. Not needed for most." checked={evidenceRequired} onChange={setEvidenceRequired} />
      </Card>

      {error && <p role="alert" className="rounded-control bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" size="lg" loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}
