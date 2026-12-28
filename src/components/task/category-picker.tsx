"use client";

import { Check } from "lucide-react";
import type { Category } from "@/types";

interface CategoryPickerProps {
  categories: Category[];
  selectedId: string | null;
  onChange: (id: string | null) => void;
  showNone?: boolean;
  label?: string;
}

export function CategoryPicker({
  categories,
  selectedId,
  onChange,
  showNone = false,
  label,
}: CategoryPickerProps) {
  return (
    <fieldset>
      {label && <legend className="field-label">{label}</legend>}
      <div className="flex flex-wrap gap-1.5">
        {showNone && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-pressed={selectedId === null}
            className="inline-flex min-h-10 items-center gap-1 rounded-full bg-surface-strong px-3 text-sm"
          >
            {selectedId === null && <Check size={14} aria-hidden="true" />}
            なし
          </button>
        )}
        {categories.map((cat) => {
          const selected = selectedId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChange(cat.id)}
              aria-pressed={selected}
              className={`inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-left text-sm transition-colors ${
                selected ? "font-semibold text-foreground" : "bg-surface-strong text-muted"
              }`}
              style={selected ? { backgroundColor: `${cat.color}20` } : undefined}
            >
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
              <span className="[overflow-wrap:anywhere]">{cat.name}</span>
              {selected && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
