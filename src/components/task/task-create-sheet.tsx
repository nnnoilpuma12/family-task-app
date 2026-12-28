"use client";

import { useState, useMemo } from "react";
import { runBackgroundTask } from "@/lib/background-task";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CategoryPicker } from "@/components/task/category-picker";
import { QuickDatePicker } from "@/components/task/quick-date-picker";
import type { Category } from "@/types";

interface TaskCreateSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onReopen: () => void;
  categories: Category[];
  selectedCategoryId: string | null;
  getSuggestions?: (query: string, categoryId?: string | null) => string[];
  onSubmit: (task: {
    title: string;
    category_id?: string | null;
    due_date?: string | null;
    memo?: string | null;
  }) => Promise<{ error: unknown | null } | void>;
}

export function TaskCreateSheet({
  isOpen,
  onClose,
  onReopen,
  categories,
  selectedCategoryId,
  getSuggestions,
  onSubmit,
}: TaskCreateSheetProps) {
  const [title, setTitle] = useState("");
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const categoryId = overrideId ?? selectedCategoryId;
  const hasCategory = categories.some((cat) => cat.id === categoryId);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  const [dueDate, setDueDate] = useState<string>("");
  const [memo, setMemo] = useState("");

  // タイトル変更時にサジェスト候補を算出
  const suggestions = useMemo(() => {
    if (!getSuggestions || !title.trim()) return [];
    const results = getSuggestions(title, categoryId);
    // 完全一致のみの場合はサジェストを表示しない
    if (results.length === 1 && results[0].toLowerCase() === title.trim().toLowerCase()) {
      return [];
    }
    return results;
  }, [title, categoryId, getSuggestions]);

  const handleSelectSuggestion = (suggestion: string) => {
    setTitle(suggestion);
    setSuggestionDismissed(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !hasCategory) return;
    const draft = {
      title: title.trim(), category_id: categoryId,
      due_date: dueDate || null, memo: memo || null,
    };
    setOverrideId(null);
    setTitle("");
    setDueDate("");
    setMemo("");
    setSuggestionDismissed(false);
    onClose();
    void runBackgroundTask(() => onSubmit(draft), () => {
      setTitle(draft.title);
      setOverrideId(draft.category_id);
      setDueDate(draft.due_date ?? "");
      setMemo(draft.memo ?? "");
      onReopen();
    }, "追加できませんでした。入力内容を復元できます");
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="タスクを追加">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <Input
            id="create-task-title"
            label="タスク名"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSuggestionDismissed(false);
            }}
            placeholder="タスク名を入力"
            maxLength={255}
            autoFocus
            autoComplete="off"
          />

          {!suggestionDismissed && suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="min-h-10 max-w-full [overflow-wrap:anywhere] rounded-full bg-primary-soft px-3 py-1.5 text-sm text-primary-dark active:bg-primary-soft/70"
                  onClick={() => handleSelectSuggestion(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <CategoryPicker
          categories={categories}
          selectedId={categoryId}
          label="追加先のカテゴリ"
          onChange={setOverrideId}
        />

        {!hasCategory && <p role="status" className="text-sm text-muted">追加先のカテゴリを選んでください。</p>}

        <QuickDatePicker value={dueDate} onChange={setDueDate} />

        <div>
          <label htmlFor="create-task-memo" className="field-label">メモ（任意）</label>
          <textarea
            id="create-task-memo"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="メモ（任意）"
            maxLength={5000}
            rows={2}
            className="w-full rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none resize-none focus:border-focus focus:ring-2 focus:ring-focus/15"
          />
        </div>

        <Button type="submit" disabled={!title.trim() || !hasCategory}>
          タスクを追加
        </Button>
      </form>
    </BottomSheet>
  );
}
