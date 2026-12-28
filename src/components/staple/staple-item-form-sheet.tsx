"use client";

import { useState, useEffect } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CategoryPicker } from "@/components/task/category-picker";
import type { Category, StapleItem } from "@/types";

const UNIT_OPTIONS = ["個", "本", "枚", "袋", "箱", "パック", "缶", "瓶", "束", "玉", "g", "kg", "ml", "L"];

const ICON_PRESETS = [
  "🛒", "🥛", "🥚", "🍞", "🧈", "🧀", "🍖", "🍗", "🐟", "🦐",
  "🥦", "🥕", "🍅", "🧅", "🧄", "🍋", "🍎", "🍌", "🍜", "🍣",
  "🍙", "🥞", "🧃", "🍵", "☕", "🧴", "🧻", "🪥", "🧺", "🧹",
];

interface StapleItemFormSheetProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  item?: StapleItem | null;
  defaultCategoryId?: string | null;
  onSubmit: (data: {
    name: string;
    category_id: string | null;
    default_quantity: number | null;
    default_unit: string | null;
    note: string | null;
    icon: string | null;
  }) => Promise<{ error: unknown | null } | void>;
}

export function StapleItemFormSheet({
  isOpen,
  onClose,
  categories,
  item,
  defaultCategoryId,
  onSubmit,
}: StapleItemFormSheetProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [quantityStr, setQuantityStr] = useState("");
  const [unit, setUnit] = useState("");
  const [note, setNote] = useState("");
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (isOpen) {
      if (item) {
        setName(item.name);
        setIcon(item.icon ?? "");
        setCategoryId(item.category_id);
        setQuantityStr(item.default_quantity !== null ? String(item.default_quantity) : "");
        setUnit(item.default_unit ?? "");
        setNote(item.note ?? "");
      } else {
        setName("");
        setIcon("");
        setCategoryId(defaultCategoryId ?? null);
        setQuantityStr("");
        setUnit("");
        setNote("");
      }
      setShowIconPicker(false);
      setSaveError("");
    }
  }, [isOpen, item, defaultCategoryId]);

  const hasCategory = categories.some((cat) => cat.id === categoryId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !hasCategory || isSaving) return;

    const quantity = quantityStr ? parseFloat(quantityStr) : null;

    setIsSaving(true);
    setSaveError("");
    try {
      const result = await onSubmit({
        name: name.trim(),
        category_id: categoryId,
        default_quantity: quantity !== null && !isNaN(quantity) ? quantity : null,
        default_unit: unit.trim() || null,
        note: note.trim() || null,
        icon: icon || null,
      });
      if (result?.error) {
        setSaveError("保存できませんでした。入力内容を確認して再試行してください。");
        return;
      }
      onClose();
    } catch {
      setSaveError("保存できませんでした。入力内容を確認して再試行してください。");
    } finally {
      setIsSaving(false);
    }
  };

  const title = item ? "定番品を編集" : "定番品を追加";

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title} elevated>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* アイコン + 名前 */}
        <div className="flex items-end gap-3">
          <button
            type="button"
            onClick={() => setShowIconPicker((v) => !v)}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-2xl"
            aria-expanded={showIconPicker}
            aria-label="アイコンを選択"
          >
            {icon || "🛒"}
          </button>
          <div className="min-w-0 flex-1">
            <Input
              id="staple-name"
              label="定番品の名前"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="定番品の名前"
              maxLength={255}
              autoFocus
              autoComplete="off"
            />
          </div>
        </div>

        {showIconPicker && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(2.5rem,1fr))] gap-2 rounded-xl bg-surface-strong p-3">
            {ICON_PRESETS.map((emoji) => (
              <button
                key={emoji}
                aria-pressed={icon === emoji}
                type="button"
                onClick={() => {
                  setIcon(emoji);
                  setShowIconPicker(false);
                }}
                className={`flex min-h-10 w-full items-center justify-center rounded-lg text-xl transition-colors ${icon === emoji ? "bg-primary-soft ring-2 ring-foreground" : "hover:bg-surface active:bg-border"}`}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setIcon("");
                setShowIconPicker(false);
              }}
              className="col-span-2 min-h-10 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface active:bg-border"
            >
              リセット
            </button>
          </div>
        )}

        <CategoryPicker
          label="追加先のカテゴリ"
          categories={categories}
          selectedId={categoryId}
          onChange={setCategoryId}
        />

        {/* 数量・単位 */}
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
          <div>
            <label htmlFor="staple-quantity" className="field-label">数量（任意）</label>
            <input
              id="staple-quantity"
              type="number"
              inputMode="decimal"
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
              placeholder="数量（任意）"
              min="0"
              step="0.5"
              className="w-full rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
            />
          </div>
          <div className="w-28">
            <label htmlFor="staple-unit" className="field-label">単位</label>
            <select
              id="staple-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded border border-border-strong bg-surface px-3 py-3 text-base text-foreground outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
            >
              <option value="">単位なし</option>
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="staple-note" className="field-label">メモ（任意）</label>
          <textarea
            id="staple-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="メモ（銘柄・サイズなど、任意）"
            maxLength={1000}
            rows={2}
            className="w-full rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none resize-none focus:border-focus focus:ring-2 focus:ring-focus/15"
          />
        </div>
        {!hasCategory && <p role="status" className="text-sm text-muted">追加先のカテゴリを選んでください。</p>}

        {saveError && <p role="alert" className="text-sm text-danger">{saveError}</p>}
        <Button type="submit" disabled={!name.trim() || !hasCategory || isSaving}>
          {isSaving ? "保存中..." : item ? "保存" : "追加"}
        </Button>
      </form>
    </BottomSheet>
  );
}
