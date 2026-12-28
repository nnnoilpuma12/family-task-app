"use client";

export const PRESET_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#22c55e",
  "#3b82f6", "#6366f1", "#a855f7", "#ec4899",
];

const COLOR_NAMES = ["赤", "オレンジ", "黄", "緑", "青", "藍", "紫", "ピンク"];

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div role="group" aria-label="カテゴリの色" className="grid grid-cols-[repeat(auto-fit,minmax(2.5rem,1fr))] gap-1">
      {PRESET_COLORS.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={COLOR_NAMES[i]}
          title={COLOR_NAMES[i]}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className="flex size-10 items-center justify-center justify-self-center rounded-lg hover:bg-surface-strong"
        >
          <span
            className={`size-6 rounded-full ${value === c ? "ring-2 ring-foreground ring-offset-2" : ""}`}
            style={{ backgroundColor: c }}
          />
        </button>
      ))}
    </div>
  );
}
