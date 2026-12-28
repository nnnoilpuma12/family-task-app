"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { StapleItemCard } from "@/components/staple/staple-item-card";
import type { StapleItem, Category } from "@/types";

interface SortableStapleCardProps {
  item: StapleItem;
  categories: Category[];
  isEditMode: boolean;
  onAddToTask: (item: StapleItem) => void;
  onLongPress: (item: StapleItem) => void;
  onDelete: (id: string) => void;
}

export function SortableStapleCard(props: SortableStapleCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: props.item.id,
    disabled: !props.isEditMode,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative h-full min-w-0">
      <StapleItemCard {...props} isDragging={isDragging} />
      {props.isEditMode && (
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`${props.item.name}を並べ替え`}
          className="absolute right-0 top-0 flex size-10 touch-none items-center justify-center text-muted cursor-grab active:cursor-grabbing"
        >
          <GripVertical size={16} />
        </button>
      )}
    </div>
  );
}
