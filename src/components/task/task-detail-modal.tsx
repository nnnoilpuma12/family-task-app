"use client";

import { useState } from "react";
import { runBackgroundTask } from "@/lib/background-task";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ExternalLink, Trash2 } from "lucide-react";
import type { Task, Category, Profile } from "@/types";
import { isValidUrl } from "@/lib/validation";
import { CategoryPicker } from "@/components/task/category-picker";
import { QuickDatePicker } from "@/components/task/quick-date-picker";

interface TaskDetailModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onRestore: (task: Task) => void;
  categories: Category[];
  members: Profile[];
  onUpdate: (id: string, updates: Partial<Task>) => Promise<{ error: unknown | null } | void>;
  onDelete: (id: string) => Promise<{ error: unknown | null } | void>;
}

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onRestore,
  categories,
  members,
  onUpdate,
  onDelete,
}: TaskDetailModalProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(task?.category_id ?? null);
  const [dueDate, setDueDate] = useState(task?.due_date ?? "");
  const [memo, setMemo] = useState(task?.memo ?? "");
  const [url, setUrl] = useState(task?.url ?? "");
  const [urlError, setUrlError] = useState("");
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  const [previousTask, setPreviousTask] = useState(task);
  if (task !== previousTask) {
    setPreviousTask(task);
    setIsDiscardConfirmOpen(false);
    if (task) {
      setTitle(task.title);
      setCategoryId(task.category_id);
      setDueDate(task.due_date ?? "");
      setMemo(task.memo ?? "");
      setUrl(task.url ?? "");
      setUrlError("");
    }
  }

  if (!task) return null;

  const hasUnsavedChanges = title !== task.title
    || categoryId !== task.category_id
    || dueDate !== (task.due_date ?? "")
    || memo !== (task.memo ?? "")
    || url !== (task.url ?? "");

  const handleClose = () => {
    if (hasUnsavedChanges) {
      setIsDiscardConfirmOpen(true);
      return;
    }
    onClose();
  };

  const handleSave = () => {
    if (!title.trim()) return;
    if (url && !isValidUrl(url)) {
      setUrlError("URLはhttpまたはhttpsで始まる必要があります");
      return;
    }
    setUrlError("");
    const updates = {
      title: title.trim(), category_id: categoryId, due_date: dueDate || null,
      memo: memo || null, url: url || null,
    };
    const draft = { ...task, ...updates };
    onClose();
    void runBackgroundTask(() => onUpdate(task.id, updates), () => onRestore(draft),
      "保存できませんでした。入力内容を復元できます");
  };

  const handleDelete = () => {
    onClose();
    void runBackgroundTask(() => onDelete(task.id), () => onRestore(task),
      "削除できませんでした。タスク詳細を開いて再試行できます");
  };

  const createdByMember = members.find((m) => m.id === task.created_by);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="タスク詳細">
      <div className="flex flex-col gap-4">
        {/* Title */}
        <Input
          id="edit-task-title"
          label="タスク名"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={255}
        />

        {/* Category */}
        <CategoryPicker
          categories={categories}
          selectedId={categoryId}
          onChange={setCategoryId}
          label="カテゴリ"
        />

        {/* Due date */}
        <QuickDatePicker
          value={dueDate}
          onChange={setDueDate}
        />

        {/* Memo */}
        <div>
          <label className="field-label" htmlFor="edit-task-memo">メモ（任意）</label>
          <textarea
            id="edit-task-memo"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="メモを入力..."
            maxLength={5000}
            rows={3}
            className="w-full rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none resize-none focus:border-focus focus:ring-2 focus:ring-focus/15"
          />
        </div>

        {/* URL */}
        <div>
          <label className="field-label" htmlFor="edit-task-url">URL（任意）</label>
          <div className="flex gap-2">
            <input
              id="edit-task-url"
              aria-invalid={!!urlError}
              aria-describedby={urlError ? "task-url-error" : undefined}
              value={url}
              onChange={(e) => { setUrl(e.target.value); setUrlError(""); }}
              placeholder="https://..."
              className={`flex-1 rounded border bg-surface px-4 py-2 text-base text-foreground placeholder:text-subtle outline-none focus:border-focus focus:ring-2 focus:ring-focus/15 ${urlError ? "border-danger" : "border-border-strong"}`}
            />
            {url && !urlError && isValidUrl(url) && (
              <a
                aria-label="リンクを新しいタブで開く"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 shrink-0 items-center justify-center rounded bg-surface-strong px-3 text-muted hover:bg-border-strong"
              >
                <ExternalLink size={16} />
              </a>
            )}
          </div>
          {urlError && (
            <p id="task-url-error" role="alert" className="mt-1 text-sm text-danger">{urlError}</p>
          )}
        </div>

        {/* Meta info */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted [overflow-wrap:anywhere]">
          {createdByMember && (
            <span>作成者　{createdByMember.nickname || "不明"}</span>
          )}
          <span>作成日　{new Date(task.created_at).toLocaleDateString("ja-JP")}</span>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={!title.trim()} className="flex-1">
            変更を保存
          </Button>
          <Button variant="ghost" onClick={handleDelete} className="shrink-0" aria-label="タスクを削除">
            <Trash2 size={18} className="text-danger" />
          </Button>
        </div>
      </div>
      <ConfirmDialog
        isOpen={isOpen && isDiscardConfirmOpen}
        title="保存せずに閉じますか？"
        description="変更内容は保存されません。"
        confirmLabel="保存せずに閉じる"
        variant="destructive"
        onConfirm={() => {
          setIsDiscardConfirmOpen(false);
          onClose();
        }}
        onCancel={() => setIsDiscardConfirmOpen(false)}
      />
    </Modal>
  );
}
