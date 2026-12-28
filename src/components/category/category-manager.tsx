"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ColorPicker, PRESET_COLORS } from "@/components/category/color-picker";
import { SortableCategoryRow, CategoryRowOverlay } from "@/components/category/sortable-category-row";
import type { Category } from "@/types";

interface CategoryManagerProps {
  categories: Category[];
  onAdd: (name: string, color: string) => Promise<{ error: unknown | null } | void>;
  onUpdate: (id: string, updates: { name?: string; color?: string }) => Promise<{ error: unknown | null } | void>;
  onDelete: (id: string) => Promise<void>;
  onReorder: (orderedIds: string[]) => Promise<void>;
}

export function CategoryManager({ categories, onAdd, onUpdate, onDelete, onReorder }: CategoryManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = categories.findIndex((c) => c.id === active.id);
    const newIndex = categories.findIndex((c) => c.id === over.id);
    const reordered = arrayMove(categories, oldIndex, newIndex);
    await onReorder(reordered.map((c) => c.id));
  };

  const handleAdd = async () => {
    if (!name.trim()) return;
    const result = await onAdd(name.trim(), color);
    if (result?.error) return;
    setName("");
    setColor(PRESET_COLORS[0]);
    setIsAdding(false);
  };

  const handleUpdate = async (id: string) => {
    if (!name.trim()) return;
    const result = await onUpdate(id, { name: name.trim(), color });
    if (result?.error) return;
    setEditingId(null);
    setName("");
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setColor(cat.color);
    setIsAdding(false);
  };

  const activeCategory = activeId ? categories.find((c) => c.id === activeId) : null;
  const pendingCategory = categories.find((c) => c.id === pendingDeleteId);
  const fallbackCategory = categories.find((c) => c.id !== pendingDeleteId);

  return (
    <div className="flex flex-col gap-3">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <SortableContext items={categories.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {categories.map((cat) => (
            <SortableCategoryRow
              key={cat.id}
              cat={cat}
              editingId={editingId}
              name={name}
              color={color}
              onNameChange={setName}
              onColorChange={setColor}
              onStartEdit={startEdit}
              onUpdate={handleUpdate}
              onCancelEdit={() => setEditingId(null)}
              onDelete={setPendingDeleteId}
              canDelete={categories.length > 1}
            />
          ))}
        </SortableContext>
        <DragOverlay>
          {activeCategory ? <CategoryRowOverlay cat={activeCategory} /> : null}
        </DragOverlay>
      </DndContext>

      {isAdding ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="カテゴリ名"
            placeholder="カテゴリ名"
            maxLength={50}
            className="rounded border border-border-strong bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
            autoFocus
          />
          <ColorPicker value={color} onChange={setColor} />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleAdd}>追加</Button>
            <Button size="sm" variant="ghost" onClick={() => { setIsAdding(false); setName(""); }}>キャンセル</Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setIsAdding(true); setEditingId(null); setName(""); setColor(PRESET_COLORS[0]); }}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-surface-strong p-3 text-sm text-foreground hover:bg-border-strong"
        >
          <Plus size={16} />
          カテゴリを追加
        </button>
      )}
      <ConfirmDialog
        isOpen={!!pendingCategory && !!fallbackCategory}
        title="カテゴリを削除しますか？"
        description={pendingCategory && fallbackCategory
          ? `「${pendingCategory.name}」のタスクと定番品は「${fallbackCategory.name}」に移動します。`
          : undefined}
        confirmLabel="削除する"
        variant="destructive"
        onConfirm={() => {
          if (pendingDeleteId) void onDelete(pendingDeleteId);
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}
