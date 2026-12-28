"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, ShoppingBag } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { StapleItemFormSheet } from "@/components/staple/staple-item-form-sheet";
import { SortableStapleCard } from "@/components/staple/sortable-staple-card";
import { StapleQuickAddSheet } from "@/components/staple/staple-quick-add-sheet";
import type { StapleItem, Category } from "@/types";

interface StapleItemsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  stapleItems: StapleItem[];
  loading: boolean;
  categories: Category[];
  selectedCategoryId: string | null;
  profileId: string | null;
  onAddToTask: (task: {
    title: string;
    category_id: string | null;
    memo: string | null;
  }) => Promise<{ error: unknown | null } | void>;
  onAddStapleItem: (data: {
    name: string;
    category_id?: string | null;
    default_quantity?: number | null;
    default_unit?: string | null;
    note?: string | null;
    icon?: string | null;
    created_by?: string | null;
  }) => Promise<{ error: unknown | null } | void>;
  onUpdateStapleItem: (
    id: string,
    updates: Partial<Pick<StapleItem, "name" | "category_id" | "default_quantity" | "default_unit" | "note" | "icon" | "sort_order">>
  ) => Promise<{ error: unknown | null } | void>;
  onDeleteStapleItem: (id: string) => void;
  onReorderStapleItems: (orderedIds: string[]) => void;
  onRecordUsage: (id: string) => void;
}

function buildTaskTitle(item: StapleItem): string {
  if (item.default_quantity === null) return item.name;
  const q = String(item.default_quantity);
  const unit = item.default_unit ?? "";
  return `${item.name} ${q}${unit}`.trim();
}

export function StapleItemsSheet({
  isOpen,
  onClose,
  stapleItems,
  loading,
  categories,
  selectedCategoryId,
  profileId,
  onAddToTask,
  onAddStapleItem,
  onUpdateStapleItem,
  onDeleteStapleItem,
  onReorderStapleItems,
  onRecordUsage,
}: StapleItemsSheetProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StapleItem | null>(null);
  const [quickAddItem, setQuickAddItem] = useState<StapleItem | null>(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const displayItems = !isEditMode && searchQuery.trim()
    ? stapleItems.filter((si) =>
        si.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : stapleItems;

  const sortedItems = isEditMode && orderedIds.length > 0
    ? orderedIds
        .map((id) => displayItems.find((si) => si.id === id))
        .filter((si): si is StapleItem => si !== undefined)
        .concat(displayItems.filter((si) => !orderedIds.includes(si.id)))
    : displayItems;

  const handleAddToTask = useCallback(
    async (item: StapleItem) => {
      try {
        const result = await onAddToTask({
          title: buildTaskTitle(item),
          category_id: item.category_id,
          memo: item.note,
        });
        if (result?.error) return false;
      } catch {
        toast.error("タスクを追加できませんでした");
        return false;
      }
      onRecordUsage(item.id);
      return true;
    },
    [onAddToTask, onRecordUsage]
  );

  const handleLongPress = useCallback((item: StapleItem) => {
    if (isEditMode) return;
    setQuickAddItem(item);
    setIsQuickAddOpen(true);
  }, [isEditMode]);

  const handleQuickAddConfirm = useCallback(
    (item: StapleItem, quantity: number | null, note: string | null) =>
      handleAddToTask({ ...item, default_quantity: quantity, note }),
    [handleAddToTask]
  );

  const handleEditItem = useCallback((item: StapleItem) => {
    setEditingItem(item);
    setIsFormOpen(true);
  }, []);

  const handleFormSubmit = useCallback(
    (data: {
      name: string;
      category_id: string | null;
      default_quantity: number | null;
      default_unit: string | null;
      note: string | null;
      icon: string | null;
    }) => {
      return editingItem
        ? onUpdateStapleItem(editingItem.id, data)
        : onAddStapleItem({ ...data, created_by: profileId });
    },
    [editingItem, onUpdateStapleItem, onAddStapleItem, profileId]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const currentIds = orderedIds.length > 0 ? orderedIds : stapleItems.map((si) => si.id);
      const oldIndex = currentIds.indexOf(String(active.id));
      const newIndex = currentIds.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return;

      const newOrder = arrayMove(currentIds, oldIndex, newIndex);
      setOrderedIds(newOrder);
      onReorderStapleItems(newOrder);
    },
    [orderedIds, stapleItems, onReorderStapleItems]
  );

  const handleToggleEditMode = () => {
    if (!isEditMode) {
      setOrderedIds(stapleItems.map((si) => si.id));
    }
    setIsEditMode((v) => !v);
  };

  const handleClose = () => {
    setIsEditMode(false);
    setSearchQuery("");
    onClose();
  };

  return (
    <>
      <BottomSheet isOpen={isOpen} onClose={handleClose} ariaLabel="定番品">
        {/* カスタムヘッダー */}
        <div className="mb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-primary" />
              <h2 className="text-lg font-bold text-foreground">定番品</h2>
            </div>
            {stapleItems.length > 0 && <button
              onClick={handleToggleEditMode}
              className={`min-h-10 rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                isEditMode
                  ? "bg-primary text-white"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {isEditMode ? "完了" : "編集"}
            </button>}
          </div>
        </div>

        {/* 検索 */}
        {!isEditMode && stapleItems.length > 0 && (
          <div className="mb-3 flex focus-within:ring-2 focus-within:ring-focus items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
            <Search size={16} className="text-muted shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="定番品を検索"
              placeholder="定番品を検索"
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-subtle outline-none"
            />
          </div>
        )}

        {/* アイテムグリッド */}
        {loading ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-3 pb-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl bg-surface-strong animate-pulse" />
            ))}
          </div>
        ) : sortedItems.length === 0 ? (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-3 py-12 text-center"
            >
              <span className="text-4xl">🛒</span>
              <p className="text-sm font-medium text-foreground">
                {searchQuery.trim() ? "見つかりませんでした" : "定番品がまだありません"}
              </p>
              {!searchQuery.trim() && (
                <p className="text-xs text-muted">
                  よく買うものを登録して、<br />ワンタップでリストに追加しましょう
                </p>
              )}
              {!searchQuery.trim() && (
                <Button
                  onClick={() => {
                    setEditingItem(null);
                    setIsFormOpen(true);
                  }}
                  className="mt-2"
                >
                  最初の定番品を追加
                </Button>
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedItems.map((si) => si.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-3 pb-4">
                {sortedItems.map((item) => (
                  <SortableStapleCard
                    key={item.id}
                    item={item}
                    categories={categories}
                    isEditMode={isEditMode}
                    onAddToTask={handleAddToTask}
                    onLongPress={isEditMode ? handleEditItem : handleLongPress}
                    onDelete={onDeleteStapleItem}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {/* 追加ボタン */}
        {!loading && stapleItems.length > 0 && (
          <button
            onClick={() => {
              setEditingItem(null);
              setIsFormOpen(true);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm font-medium text-muted hover:border-primary hover:text-primary transition-colors"
          >
            <Plus size={16} />
            定番品を追加
          </button>
        )}
      </BottomSheet>

      {/* 定番品の作成・編集フォーム */}
      <StapleItemFormSheet
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        categories={categories}
        item={editingItem}
        defaultCategoryId={selectedCategoryId}
        onSubmit={handleFormSubmit}
      />

      {/* クイック追加（長押し） */}
      <StapleQuickAddSheet
        isOpen={isQuickAddOpen}
        item={quickAddItem}
        categories={categories}
        onClose={() => {
          setIsQuickAddOpen(false);
          setQuickAddItem(null);
        }}
        onConfirm={handleQuickAddConfirm}
      />
    </>
  );
}
