"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { RecommendationCard, type RecommendationActions } from "@/components/recommendation/recommendation-card";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format-number";
import type { TaskRecommendation, Category } from "@/types";

interface RecommendationSectionProps extends RecommendationActions {
  pendingCount: number | null;
  recommendations: TaskRecommendation[];
  categories: Category[];
}

export function RecommendationSection({
  pendingCount, recommendations, categories, onAccept, onDismiss,
}: RecommendationSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState<TaskRecommendation | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const canOpen = recommendations.length > 0;

  // 楽観的追加で候補が消えても、保存結果が返るまで選択したカテゴリを保持する。
  const cards = saving && !recommendations.some((rec) => rec.normalized_title === saving.normalized_title)
    ? [saving, ...recommendations]
    : recommendations;

  if (isOpen && cards.length === 0) setIsOpen(false);

  useEffect(() => {
    if (wasOpen.current && !isOpen && !canOpen) {
      headingRef.current?.focus({ preventScroll: true });
    }
    wasOpen.current = isOpen;
  }, [isOpen, canOpen]);

  return (
    <>
      <div className="flex min-h-12 items-center justify-between gap-2 px-4">
        <h2 ref={headingRef} tabIndex={-1} className="text-sm font-semibold text-foreground">
          {pendingCount === null ? (
            <span role="status" className="block h-5 w-20 animate-pulse rounded bg-surface-strong">
              <span className="sr-only">タスクを読み込み中</span>
            </span>
          ) : (
            <>未完了 <span className="text-xs font-medium text-muted">{formatNumber(pendingCount)}件</span></>
          )}
        </h2>
        {canOpen && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setIsOpen(true)}
            className="flex min-h-11 items-center gap-1 rounded text-sm font-medium text-foreground"
          >
            家族への提案 {formatNumber(recommendations.length)}件
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} title="家族への提案">
        <p className="text-xs text-muted">完了履歴からの提案です。スキップすると、指定した期間は家族全員にこの提案が表示されません。</p>
        <ul className="divide-y divide-border">
          {cards.map((rec) => (
            <RecommendationCard
              key={rec.normalized_title}
              recommendation={rec}
              categories={categories}
              busy={saving !== null}
              onAccept={onAccept}
              onDismiss={onDismiss}
              onSaving={setSaving}
              onSaved={() => closeRef.current?.focus({ preventScroll: true })}
            />
          ))}
        </ul>
        <Button ref={closeRef} variant="ghost" onClick={() => setIsOpen(false)} className="w-full">
          閉じる
        </Button>
      </BottomSheet>
    </>
  );
}
