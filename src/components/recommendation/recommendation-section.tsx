"use client";

import { Lightbulb, ChevronDown } from "lucide-react";
import { RecommendationCard, type RecommendationActions } from "@/components/recommendation/recommendation-card";
import type { TaskRecommendation, Category } from "@/types";

interface RecommendationSectionProps extends RecommendationActions {
  recommendations: TaskRecommendation[];
  categories: Category[];
}

export function RecommendationSection({
  recommendations, categories, onAccept, onDismiss,
}: RecommendationSectionProps) {
  return (
    <details hidden={recommendations.length === 0} className="group mx-4 mb-2 rounded-lg bg-primary-soft px-3">
      <summary className="flex min-h-11 list-none items-center gap-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        <Lightbulb size={16} aria-hidden="true" className="shrink-0 text-primary-dark" />
        完了履歴からの提案（{recommendations.length}件）
        <ChevronDown size={16} aria-hidden="true" className="ml-auto shrink-0 group-open:rotate-180" />
      </summary>
      <p className="text-xs text-muted">スキップすると、指定した期間は家族全員にこの提案が表示されません。</p>
      <ul className="divide-y divide-border">
        {recommendations.map((rec) => (
          <RecommendationCard
            key={rec.normalized_title}
            recommendation={rec}
            categories={categories}
            onAccept={onAccept}
            onDismiss={onDismiss}
          />
        ))}
      </ul>
    </details>
  );
}
