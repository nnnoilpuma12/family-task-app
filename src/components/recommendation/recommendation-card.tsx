"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CategoryPicker } from "@/components/task/category-picker";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format-number";
import type { Category, TaskRecommendation } from "@/types";

export interface RecommendationActions {
  onAccept: (rec: TaskRecommendation, categoryId: string) => Promise<boolean | void>;
  onDismiss: (normalizedTitle: string, medianDays: number) => Promise<void>;
}

interface RecommendationCardProps extends RecommendationActions {
  recommendation: TaskRecommendation;
  categories: Category[];
  busy?: boolean;
  onSaving?: (rec: TaskRecommendation | null) => void;
  onSaved?: () => void;
}

export function RecommendationCard({
  recommendation, categories, onAccept, onDismiss, busy = false, onSaving, onSaved,
}: RecommendationCardProps) {
  const [choice, setChoice] = useState<string | null>(null);
  const [error, setError] = useState("");
  const original = categories.find((cat) => cat.id === recommendation.latest_category_id);
  const destination = original ?? categories.find((cat) => cat.id === choice);
  const days = recommendation.median_interval_days;

  const run = async (action: "add" | "dismiss") => {
    if (busy) return;
    setError("");
    onSaving?.(recommendation);
    try {
      if (action === "dismiss") {
        await onDismiss(recommendation.normalized_title, days);
      } else if (destination) {
        const success = await onAccept(recommendation, destination.id);
        if (success === false) {
          setError("追加できませんでした。もう一度お試しください。");
          return;
        }
      }
      onSaved?.();
    } catch {
      const message = action === "dismiss" ? "提案をスキップできませんでした" : "タスクを追加できませんでした";
      setError(message);
      toast.error(message);
    } finally {
      onSaving?.(null);
    }
  };

  return (
    <li className="space-y-2 py-3 [overflow-wrap:anywhere]">
      <div>
        <p className="text-sm font-semibold text-foreground">{recommendation.latest_title}</p>
        <p className="mt-0.5 text-xs text-muted">
          前回の完了から{formatNumber(recommendation.days_since_last)}日 · 約{formatNumber(days)}日ごと
        </p>
      </div>
      {original ? (
        <p className="flex items-center gap-1.5 text-sm text-foreground">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: original.color }} />
          追加先　{original.name}
        </p>
      ) : (
        <CategoryPicker
          label="追加先を選択"
          categories={categories}
          selectedId={destination?.id ?? null}
          onChange={setChoice}
        />
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-1">
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => run("dismiss")}>
          {formatNumber(days)}日間スキップ
        </Button>
        <Button variant="secondary" size="sm" disabled={!destination || busy} onClick={() => run("add")}>
          {destination && destination.name.length <= 8 ? `${destination.name}に追加` : "タスクに追加"}
        </Button>
      </div>
    </li>
  );
}
