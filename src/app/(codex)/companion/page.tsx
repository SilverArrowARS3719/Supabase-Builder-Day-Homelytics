"use client";

import { useState } from "react";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { useQuery } from "@/lib/data/hooks";
import { useMe } from "@/lib/session/session";

const companions = [
  { name: "Fern", kind: "Fox", emoji: "🦊", hello: "Curious, clever, and always ready to explore.", voice: { pitch: 1.25, rate: 1.05, text: "Hi there! I'm Fern, your curious fox friend. Let's explore one little helpful thing together!" } },
  { name: "Clover", kind: "Bear", emoji: "🐻", hello: "A cozy friend who loves helping at home.", voice: { pitch: 0.78, rate: 0.82, text: "Hello, friend. I'm Clover. We can take things one cozy step at a time." } },
  { name: "Pip", kind: "Penguin", emoji: "🐧", hello: "Cool-headed encouragement for any day.", voice: { pitch: 1.65, rate: 1.18, text: "Pip here! Ready for a tiny mission? You can do it at your own pace!" } },
  { name: "Sunny", kind: "Cat", emoji: "🐱", hello: "Brings a little sunshine to small steps.", voice: { pitch: 1.38, rate: 1.12, text: "Hey sunshine! I'm Sunny. Every little bit of help brightens the day." } },
  { name: "Moss", kind: "Turtle", emoji: "🐢", hello: "A gentle reminder that your own pace is great.", voice: { pitch: 0.92, rate: 0.68, text: "No rush, little leaf. I'm Moss. Your own pace is a lovely pace." } },
  { name: "Skye", kind: "Unicorn", emoji: "🦄", hello: "Makes room for imagination and kindness.", voice: { pitch: 1.82, rate: 0.96, text: "Greetings, stargazer! I'm Skye. Let's add a little sparkle to today." } },
  { name: "Peaches", kind: "Bunny", emoji: "🐰", hello: "A soft-hearted pal who cheers every try.", voice: { pitch: 1.52, rate: 0.88, text: "Hi, sweet friend. I'm Peaches. Trying is something to be proud of." } },
  { name: "Sprout", kind: "Frog", emoji: "🐸", hello: "Hops into the day with fresh-start energy.", voice: { pitch: 1.08, rate: 1.28, text: "Ribbit! Sprout here. Fresh start, fresh hop. What feels doable today?" } },
  { name: "Bubbles", kind: "Axolotl", emoji: "🦎", hello: "A one-of-a-kind buddy who celebrates you.", voice: { pitch: 1.94, rate: 0.76, text: "Bloop bloop! I'm Bubbles. Just being you is pretty wonderful." } },
  { name: "Maple", kind: "Owl", emoji: "🦉", hello: "Thoughtful, warm, and happy to listen.", voice: { pitch: 0.7, rate: 0.92, text: "Good day, thoughtful one. Maple here. I'm always ready to listen." } },
];

const cheer = [
  "You showed up and gave it a go. That matters.",
  "One small step can make a big difference at home.",
  "Your effort is something to feel proud of.",
  "Taking a break is okay. You can start again whenever you are ready.",
];

export default function CompanionPage() {
  const me = useMe();
  const assignments = useQuery((r) => r.listAssignments({ memberId: me.id }));
  const balance = useQuery((r) => r.getBalance(me.id));
  const storageKey = `homelytics.companion.${me.id}`;
  // Client-only page (inside <AppFrame>), so localStorage can be read in the initializer.
  const [selected, setSelected] = useState(() => {
    const stored = window.localStorage.getItem(storageKey);
    const index = stored ? companions.findIndex((item) => item.name === stored) : -1;
    return index >= 0 ? index : 0;
  });
  const [messageIndex, setMessageIndex] = useState(0);
  const [mood, setMood] = useState("😊");
  const [speaking, setSpeaking] = useState(false);
  const ready = true;

  const pet = companions[selected];
  const done = assignments.status === "ready" ? assignments.data.filter((a) => a.status === "awarded").length : 0;
  const points = balance.status === "ready" ? balance.data : null;

  function choose(index: number) {
    setSelected(index);
    window.localStorage.setItem(storageKey, companions[index].name);
  }

  function speak() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(pet.voice.text);
    utterance.pitch = pet.voice.pitch;
    utterance.rate = pet.voice.rate;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  if (me.role !== "child") {
    return (
      <>
        <PageHeader title="Companion" subtitle="Each child can keep a friendly sidekick. Companions never scold, expire, or take points away." />
        <Card>
          <p className="text-sm text-ink-soft">Switch to a child profile to pick a companion. Parents can look, but the choice belongs to the child.</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Your companion" subtitle="Pick a friendly sidekick. Encouragement only — no streaks, guilt, or penalties." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="flex flex-col items-center bg-gradient-to-b from-indigo-700 to-indigo-950 text-center">
          <button
            type="button"
            onClick={() => setMood(mood === "😊" ? "🥰" : mood === "🥰" ? "😴" : "😊")}
            aria-label="Tap your companion to change its mood"
            className="relative grid size-40 place-items-center rounded-[42%] bg-raised text-7xl shadow-pop transition duration-200 ease-snap hover:scale-105 active:scale-95"
          >
            <span aria-hidden>{pet.emoji}</span>
            <span className="absolute -right-1 top-4 grid size-10 place-items-center rounded-full bg-gold-500 text-xl" aria-hidden>{mood}</span>
          </button>
          <h2 className="mt-4 text-2xl font-extrabold text-heading">{pet.name} the {pet.kind}</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-ink-soft">{pet.hello}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button onClick={speak}>{speaking ? "Speaking…" : `Hear ${pet.name}`}</Button>
            <Button variant="secondary" onClick={() => window.speechSynthesis?.cancel()}>Stop</Button>
          </div>
          <p aria-live="polite" className="mt-3 text-sm font-semibold text-celadon-100">{pet.voice.text}</p>
          <button type="button" onClick={() => setMessageIndex((messageIndex + 1) % cheer.length)} className="mt-2 text-sm font-bold text-gold-400">
            Another kind note
          </button>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">{cheer[messageIndex]}</p>
        </Card>

        <div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-heading">The collection</h2>
              <p className="mt-1 text-sm text-ink-muted">Ten friends, each with a different voice.</p>
            </div>
            <Badge tone="brand">{companions.length} available</Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {companions.map((companion, index) => {
              const on = selected === index;
              return (
                <button
                  key={companion.name}
                  type="button"
                  onClick={() => choose(index)}
                  aria-pressed={on}
                  className={`rounded-card border p-3 text-left transition duration-150 ease-snap hover:-translate-y-0.5 ${on ? "border-gold-500 bg-indigo-700 ring-2 ring-gold-500/40" : "border-line bg-surface hover:border-celadon-600"}`}
                >
                  <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-raised text-2xl" aria-hidden>{companion.emoji}</span>
                  <span className="block text-sm font-extrabold text-heading">{companion.name}</span>
                  <span className="text-xs text-ink-muted">{companion.kind}</span>
                  <span className="mt-2 block text-[10px] font-extrabold uppercase tracking-wide text-gold-400">{on ? "Selected" : "Tap to choose"}</span>
                </button>
              );
            })}
          </div>
          <Card className="mt-4">
            <p className="text-lg font-extrabold text-heading">{me.name}’s progress</p>
            <p className="mt-1 text-sm text-ink-muted">{done} chores celebrated · {points === null ? "…" : points} points</p>
            <p className="mt-2 text-xs text-ink-muted">{ready ? "This choice stays on this device." : "Loading your companion…"} Companions celebrate effort. They never punish a missed day.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
