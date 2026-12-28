"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { useLocalDay } from "@/hooks/use-local-day";
import { getQuickDate } from "@/lib/date";

interface QuickDatePickerProps {
  value: string;
  onChange: (date: string) => void;
}

export function QuickDatePicker({ value, onChange }: QuickDatePickerProps) {
  const id = useId();
  const today = useLocalDay();
  const tomorrow = getQuickDate(1, new Date(`${today}T12:00:00`));
  return (
    <div>
      <label htmlFor={id} className="field-label">期限</label>
      <div className="flex flex-wrap gap-2">
        {[today, tomorrow].map((date, i) => (
          <button
            key={date}
            type="button"
            onClick={() => onChange(date)}
            aria-pressed={value === date}
            className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${
              value === date
                ? "bg-primary-soft text-primary-dark"
                : "bg-surface-strong text-muted hover:bg-border-strong"
            }`}
          >
            {value === date && <Check size={14} aria-hidden="true" />}
            {i === 0 ? "今日" : "明日"}
          </button>
        ))}
        <input
          id={id}
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-10 min-w-0 flex-[1_0_10rem] rounded border border-border-strong bg-surface px-2 text-base text-foreground focus:border-focus focus:ring-2 focus:ring-focus/15"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="min-h-10 px-1.5 text-sm text-muted underline underline-offset-4 hover:text-foreground"
          >
            期限を解除
          </button>
        )}
      </div>
    </div>
  );
}
