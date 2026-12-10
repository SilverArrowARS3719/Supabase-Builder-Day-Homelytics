"use client";

import { useId } from "react";
import { Field } from "@/components/ui";

/**
 * DEMO evidence picker: records only the chosen file's NAME as a reference
 * (`demo-evidence:<name>`). Nothing is uploaded. Production evidence must go to
 * private storage with validated type/size and authorized access (AGENTS.md s16).
 */
export function EvidenceField({ value, onChange, label = "Photo or evidence (optional)", required }: { value: string | null; onChange: (ref: string | null) => void; label?: string; required?: boolean }) {
  const id = useId();
  return (
    <Field label={required ? `${label} (required)` : label} htmlFor={id} hint="Demo mode: only the file name is saved. Nothing is uploaded.">
      <input
        id={id}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return onChange(null);
          if (!f.type.startsWith("image/")) return onChange(null);
          if (f.size > 5 * 1024 * 1024) return onChange(null);
          onChange(`demo-evidence:${f.name}`);
        }}
        className="block w-full min-h-11 rounded-control border border-line bg-raised px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-forest-100 file:px-3 file:py-1.5 file:font-semibold file:text-forest-900"
      />
      {value && <span className="text-xs font-medium text-success">Attached: {value.replace("demo-evidence:", "")}</span>}
    </Field>
  );
}
