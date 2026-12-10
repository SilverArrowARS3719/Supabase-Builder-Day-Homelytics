"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "homelytics.installHint.dismissed";
const noop = () => () => {};

function detect() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const dismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
  return standalone || dismissed ? "none" : ios ? "ios" : "other";
}

/** "Add Homelytics to your Home Screen": iOS shows the Share-sheet steps; Android/desktop gets the native install prompt. */
export function InstallHint() {
  const mode = useSyncExternalStore(noop, detect, () => "none");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden || mode === "none" || (mode === "other" && !deferred)) return null;
  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setHidden(true);
  };

  return (
    <aside aria-label="Install Homelytics" className="flex w-full items-center gap-3 rounded-card border border-gold-500/40 bg-gold-faint p-3 text-left">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold text-heading">Get the Homelytics app</p>
        {mode === "ios" ? (
          <p className="text-ink-soft">
            Tap <span aria-label="the Share button" className="font-semibold text-gold-400">Share ⬆︎</span>, then <span className="font-semibold text-gold-400">Add to Home Screen</span>.
          </p>
        ) : (
          <p className="text-ink-soft">Install it for a full-screen app that works offline.</p>
        )}
      </div>
      {mode === "other" && deferred && (
        <Button size="sm" onClick={async () => { await deferred.prompt(); setDeferred(null); }}>Install</Button>
      )}
      <button type="button" onClick={dismiss} aria-label="Dismiss install tip" className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-indigo-700 hover:text-heading">✕</button>
    </aside>
  );
}
