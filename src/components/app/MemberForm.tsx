"use client";

import { useState } from "react";
import type { Member, Role } from "@/lib/contracts/types";
import type { NewMemberInput } from "@/lib/data/repository";
import { AVATARS, Avatar, Button, MEMBER_COLORS, SegmentedControl, TextField, cn } from "@/components/ui";

/** Create / edit a family member. We only ask for name, role, age and an avatar. */
export function MemberForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  lockRole,
}: {
  initial?: Member;
  submitLabel: string;
  onSubmit: (v: NewMemberInput) => Promise<void>;
  onCancel?: () => void;
  lockRole?: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState<Role>(initial?.role ?? "child");
  const [age, setAge] = useState(initial?.age ? String(initial.age) : "");
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0]);
  const [color, setColor] = useState(initial?.color ?? MEMBER_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Please enter a name.");
    const n = Number(age);
    if (role === "child" && (!Number.isFinite(n) || n < 1 || n > 19)) return setError("Enter the child's age (1–19).");
    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), role, age: role === "child" ? n : null, avatar, color });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex items-center gap-3">
        <Avatar member={{ name: name || "New member", avatar, color }} size="lg" />
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} className="flex-1" autoComplete="off" />
      </div>
      {!lockRole && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-forest-900">Role</span>
          <SegmentedControl label="Role" value={role} onChange={setRole} options={[{ value: "child", label: "Child" }, { value: "parent", label: "Parent" }]} />
        </div>
      )}
      {role === "child" && (
        <TextField
          label="Age"
          type="number"
          inputMode="numeric"
          min={1}
          max={19}
          value={age}
          onChange={(e) => setAge(e.target.value)}
          hint="Used only as a hint for which chores suit them. You decide what's suitable."
        />
      )}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-forest-900">Avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button key={a} type="button" aria-pressed={avatar === a} aria-label={`Avatar ${a}`} onClick={() => setAvatar(a)} className={cn("size-11 rounded-full border text-2xl", avatar === a ? "border-forest-900 bg-sun-100 ring-2 ring-sun-500" : "border-line bg-raised hover:bg-forest-50")}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-forest-900">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {MEMBER_COLORS.map((c) => (
            <button key={c} type="button" aria-pressed={color === c} aria-label={`Colour ${c}`} onClick={() => setColor(c)} className={cn("rounded-full p-0.5", color === c && "ring-2 ring-gold-500 ring-offset-2 ring-offset-indigo-900")}>
              <Avatar member={{ name: c, avatar: "", color: c }} size="sm" />
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}
