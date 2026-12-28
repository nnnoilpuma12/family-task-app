"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { motion } from "framer-motion";
import { formatNumber } from "@/lib/format-number";
import { Trash2, ShoppingCart } from "lucide-react";
import type { StapleItem, Category } from "@/types";

interface StapleItemCardProps {
  item: StapleItem;
  categories: Category[];
  isEditMode: boolean;
  onAddToTask: (item: StapleItem) => void;
  onLongPress: (item: StapleItem) => void;
  onDelete: (id: string) => void;
  isDragging?: boolean;
}

function CategoryPill({ cat }: { cat: Category }) {
  return (
    <span
      className="max-w-full rounded-full px-2 py-0.5 text-xs font-medium text-foreground [overflow-wrap:anywhere]"
      style={{ backgroundColor: `${cat.color}20` }}
    >
      {cat.name}
    </span>
  );
}

function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity === null) return "";
  const q = formatNumber(quantity);
  return unit ? `${q}${unit}` : q;
}

export function StapleItemCard({
  item,
  categories,
  isEditMode,
  onAddToTask,
  onLongPress,
  onDelete,
  isDragging = false,
}: StapleItemCardProps) {
  const cat = categories.find((c) => c.id === item.category_id);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);

  const suppressClick = useRef(false);

  const cancelPress = () => {
    if (longPressTimer.current !== null) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    pressStart.current = null;
  };

  const cancelGesture = () => {
    if (pressStart.current) suppressClick.current = true;
    cancelPress();
  };

  useEffect(() => cancelPress, []);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (isEditMode || !event.isPrimary || event.button !== 0) return;
    cancelPress();
    suppressClick.current = false;
    pressStart.current = { x: event.clientX, y: event.clientY };
    longPressTimer.current = setTimeout(() => {
      cancelGesture();
      onLongPress(item);
    }, 500);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const start = pressStart.current;
    if (event.isPrimary && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      cancelGesture();
    }
  };

  const qtyText = formatQuantity(item.default_quantity, item.default_unit);

  return (
    <motion.div
      className="relative flex h-full min-w-0 flex-col rounded-xl border border-border bg-surface"
      style={{ borderLeftColor: cat?.color, borderLeftWidth: cat ? "3px" : undefined }}
    >
      {isEditMode && (
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="flex size-10 items-center justify-center self-start rounded-lg text-danger hover:bg-danger/10"
          aria-label={`${item.name}を削除`}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={cancelPress}
        onPointerLeave={cancelGesture}
        onPointerCancel={cancelGesture}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(event) => {
          // キーや支援技術による click は直前のポインター操作とは独立。
          if (event.detail > 0 && suppressClick.current) return;
          if (isEditMode || !cat) onLongPress(item);
          else onAddToTask(item);
        }}
        disabled={isDragging}
        aria-label={isEditMode ? `${item.name}を編集` : cat
          ? `${item.name}${qtyText}を${cat.name}に追加`
          : `${item.name}の追加先を選択`}
        className="flex w-full min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-center transition-colors hover:bg-primary-soft active:bg-surface-strong disabled:opacity-50"
      >
        <span className="text-2xl leading-none" aria-hidden>
          {item.icon ?? <ShoppingCart size={20} className="text-muted" />}
        </span>
        <span className="w-full line-clamp-2 text-sm font-medium text-foreground [overflow-wrap:anywhere]">
          {item.name}
        </span>
        {qtyText && (
          <span className="max-w-full text-xs text-muted [overflow-wrap:anywhere]">{qtyText}</span>
        )}
        {item.use_count > 0 && (
          <span className="max-w-full text-xs text-muted [overflow-wrap:anywhere]">
            {formatNumber(item.use_count)}回
          </span>
        )}
        {cat ? <CategoryPill cat={cat} /> : <span className="text-xs text-muted">追加先を選択</span>}
      </button>
      {!isEditMode && cat && (
        <button
          type="button"
          onClick={() => onLongPress(item)}
          aria-label={`${item.name}の数量・メモを変更して追加`}
          className="min-h-10 rounded-lg px-1 text-xs font-medium text-primary-dark hover:bg-primary-soft"
        >
          数量・メモ
        </button>
      )}
    </motion.div>
  );
}
