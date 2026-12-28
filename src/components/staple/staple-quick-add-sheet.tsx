"use client";

import { useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { CategoryPicker } from "@/components/task/category-picker";
import type { Category, StapleItem } from "@/types";

interface StapleQuickAddSheetProps {
  isOpen: boolean;
  categories: Category[];
  item: StapleItem | null;
  onClose: () => void;
  onConfirm: (item: StapleItem, overrideQuantity: number | null, overrideNote: string | null) => Promise<boolean>;
}

export function StapleQuickAddSheet({ isOpen, item, categories, onClose, onConfirm }: StapleQuickAddSheetProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={item?.name ?? ""} elevated>
      {isOpen && item && (
        <QuickAddForm key={item.id} item={item} categories={categories} onClose={onClose} onConfirm={onConfirm} />
      )}
    </BottomSheet>
  );
}

function QuickAddForm({ item, categories, onClose, onConfirm }: {
  categories: Category[];
  item: StapleItem;
  onClose: () => void;
  onConfirm: StapleQuickAddSheetProps["onConfirm"];
}) {
  const [quantityStr, setQuantityStr] = useState(
    () => item.default_quantity !== null
      ? String(item.default_quantity)
      : ""
  );
  const [note, setNote] = useState(() => item.note ?? "");

  const [categoryId, setCategoryId] = useState(item.category_id);
  const [saving, setSaving] = useState(false);
  const valid = categories.some((category) => category.id === categoryId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !valid) return;
    setSaving(true);
    try {
      const saved = await onConfirm(
        { ...item, category_id: categoryId },
        quantityStr ? Number(quantityStr) : null,
        note.trim() || null
      );
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <CategoryPicker label="追加先のカテゴリ" categories={categories} selectedId={categoryId} onChange={setCategoryId} />
      <div>
        <label htmlFor="quick-quantity" className="field-label">数量（任意）</label>
        <div className="flex items-center gap-2">
          <input
            id="quick-quantity"
            type="number"
            inputMode="decimal"
            value={quantityStr}
            onChange={(e) => setQuantityStr(e.target.value)}
            placeholder="数量"
            min="0"
            step="0.5"
            className="min-w-0 flex-1 rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
          />
          {item.default_unit && (
            <span className="text-sm text-muted">{item.default_unit}</span>
          )}
        </div>
      </div>
      <div>
        <label htmlFor="quick-note" className="field-label">メモ（任意）</label>
        <textarea
          id="quick-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="メモ（任意）"
          rows={2}
          maxLength={1000}
          className="w-full rounded border border-border-strong bg-surface px-4 py-3 text-base text-foreground placeholder:text-subtle outline-none resize-none focus:border-focus focus:ring-2 focus:ring-focus/15"
        />
      </div>
      <Button type="submit" disabled={!valid || saving}>
        {saving ? "追加中..." : "リストに追加"}
      </Button>
    </form>
  );
}
