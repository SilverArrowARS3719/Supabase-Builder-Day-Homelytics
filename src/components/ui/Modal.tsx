"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";

/** Native <dialog>: focus trapping + Esc handled by the browser. */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="modal-title"
      className="sheet m-auto w-[min(32rem,calc(100vw-1.5rem))] rounded-card border border-line bg-surface p-0 text-ink shadow-pop"
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <span aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-indigo-500 sm:hidden" />
          <div className="overflow-y-auto p-5 sm:p-6">
            <h2 id="modal-title" className="mb-3 text-xl font-bold text-forest-900">
              {title}
            </h2>
            {children}
          </div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-cream-50 p-4 pb-[calc(1rem+var(--sab))] sm:pb-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

/** Confirm step with an explicit Cancel (AGENTS.md: parent can cancel before confirming). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "accent";
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : tone === "accent" ? "accent" : "primary"}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description && <div className="text-ink-soft">{description}</div>}
      {children}
    </Modal>
  );
}
