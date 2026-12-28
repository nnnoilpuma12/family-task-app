"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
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
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { useLocalDay } from "@/hooks/use-local-day";
import { formatNumber } from "@/lib/format-number";
import { Trash2 } from "lucide-react";
import { TaskItem } from "@/components/task/task-item";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Task, Category, Profile } from "@/types";

const POINTER_OPTIONS = { activationConstraint: { distance: 8 } };
const TOUCH_OPTIONS = { activationConstraint: { delay: 250, tolerance: 5 } };
const COMPLETED_RENDER_CHUNK = 100;

interface TaskListProps {
  tasks: Task[];
  categories: Category[];
  members: Profile[];
  onToggle: (id: string) => void;
  onTap: (task: Task) => void;
  onDelete: (id: string) => void;
  onReorder: (orderedIds: string[]) => void;
  onDeleteAllDone: (ids: string[]) => void;
  onLoadMoreCompleted?: () => void;
  hasMoreCompleted?: boolean;
  loadingMoreCompleted?: boolean;
  isDndEnabled?: boolean;
}

export function TaskList({
  tasks,
  categories,
  members,
  onToggle,
  onTap,
  onDelete,
  onReorder,
  onDeleteAllDone,
  onLoadMoreCompleted,
  hasMoreCompleted = false,
  loadingMoreCompleted = false,
  isDndEnabled = true,
}: TaskListProps) {
  const today = useLocalDay();
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Track tasks that were just completed — keep them in the active list briefly
  // so the done styling (green checkbox + strikethrough) is visible before they exit
  const [pendingDoneIds, setPendingDoneIds] = useState<Set<string>>(new Set());

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.is_done || pendingDoneIds.has(t.id)),
    [tasks, pendingDoneIds]
  );
  const doneTasks = useMemo(
    () => tasks.filter((t) => t.is_done && !pendingDoneIds.has(t.id)),
    [tasks, pendingDoneIds]
  );
  const [visibleDoneCount, setVisibleDoneCount] = useState(COMPLETED_RENDER_CHUNK);
  const visibleDoneTasks = doneTasks.slice(0, visibleDoneCount);
  const hasHiddenDoneTasks = visibleDoneCount < doneTasks.length;

  const handleToggle = useCallback(
    (id: string, isDone: boolean) => {
      if (!isDone) {
        // Becoming done: hold in active list for 300ms to show done styling
        setPendingDoneIds((prev) => new Set([...prev, id]));
        onToggle(id);
        setTimeout(() => {
          setPendingDoneIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }, 300);
      } else {
        // Unchecking: immediate
        onToggle(id);
      }
    },
    [onToggle]
  );

  // Confetti on all tasks done
  const allDoneRef = useRef(false);
  useEffect(() => {
    if (tasks.length > 0 && tasks.every((t) => t.is_done)) {
      if (!allDoneRef.current) {
        allDoneRef.current = true;
        import("canvas-confetti").then((mod) => {
          mod.default({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        });
      }
    } else {
      allDoneRef.current = false;
    }
  }, [tasks]);

  // Delete-all-done confirmation
  const [showConfirm, setShowConfirm] = useState(false);

  const handleConfirmDelete = () => {
    onDeleteAllDone(doneTasks.map((task) => task.id));
    setShowConfirm(false);
  };

  // DnD
  const [activeId, setActiveId] = useState<string | null>(null);
  // Track DnD reorder locally; reset when the source task list changes
  const [dndOrderedIds, setDndOrderedIds] = useState<string[] | null>(null);
  const activeTaskIds = useMemo(() => activeTasks.map((t) => t.id), [activeTasks]);
  const [prevActiveTaskIds, setPrevActiveTaskIds] = useState(activeTaskIds);

  // Reset DnD order when source tasks change (category switch or external update)
  if (prevActiveTaskIds.length !== activeTaskIds.length || prevActiveTaskIds.some((id, index) => id !== activeTaskIds[index])) {
    setPrevActiveTaskIds(activeTaskIds);
    if (dndOrderedIds !== null) {
      setDndOrderedIds(null);
    }
  }

  const localActiveTasks = useMemo(() => {
    if (!dndOrderedIds) return activeTasks;
    const taskMap = new Map(activeTasks.map((t) => [t.id, t]));
    return dndOrderedIds
      .map((id) => taskMap.get(id))
      .filter((t): t is Task => t !== undefined);
  }, [activeTasks, dndOrderedIds]);

  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_OPTIONS),
    useSensor(TouchSensor, TOUCH_OPTIONS),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over || active.id === over.id) return;

    const oldIndex = localActiveTasks.findIndex((t) => t.id === active.id);
    const newIndex = localActiveTasks.findIndex((t) => t.id === over.id);
    const reordered = arrayMove(localActiveTasks, oldIndex, newIndex);
    const reorderedIds = reordered.map((t) => t.id);
    setDndOrderedIds(reorderedIds);
    onReorder(reorderedIds);
  };

  const activeTask = activeId ? localActiveTasks.find((t) => t.id === activeId) : null;

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <p className="text-lg">タスクがありません</p>
        <p className="mt-1 text-sm">右下の＋ボタンで追加しましょう</p>
        {onLoadMoreCompleted && hasMoreCompleted && (
          <button
            type="button"
            onClick={onLoadMoreCompleted}
            disabled={loadingMoreCompleted}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-surface-strong px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-border-strong disabled:opacity-50"
          >
            {loadingMoreCompleted ? "読み込み中..." : "完了済みをもっと見る"}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <SortableContext
            items={dndOrderedIds ?? prevActiveTaskIds}
            strategy={verticalListSortingStrategy}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {localActiveTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  today={today}
                  category={categoryMap.get(task.category_id ?? "")}
                  createdBy={task.created_by ? memberMap.get(task.created_by) : undefined}
                  onToggle={handleToggle}
                  onTap={onTap}
                  onDelete={onDelete}
                  isDragging={activeId === task.id}
                  sortable={isDndEnabled}
                />
              ))}
            </AnimatePresence>
          </SortableContext>

          <DragOverlay>
            {activeTask && (
              <TaskItem
                task={activeTask}
                today={today}
                category={categoryMap.get(activeTask.category_id ?? "")}
                createdBy={activeTask.created_by ? memberMap.get(activeTask.created_by) : undefined}
                onToggle={() => {}}
                onTap={() => {}}
                onDelete={() => {}}
                isDragging={false}
                isOverlay
              />
            )}
          </DragOverlay>
        </DndContext>

        {doneTasks.length > 0 && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs font-medium text-muted uppercase tracking-wider">
                完了 ({formatNumber(doneTasks.length)})
              </p>
              <button
                type="button"
                onClick={() => setShowConfirm(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-danger/10 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/15"
              >
                <Trash2 size={16} />
                読み込み済みの完了分を削除
              </button>
            </div>
            <ConfirmDialog
              isOpen={showConfirm}
              title={`「${categoryMap.get(doneTasks[0].category_id ?? "")?.name ?? "このカテゴリ"}」の完了分を削除`}
              description={`読み込み済みの${formatNumber(doneTasks.length)}件の完了済みタスクを削除します。未表示の読み込み済み分も含みます。削除直後は「元に戻す」で復元できます。`}
              confirmLabel="削除する"
              variant="destructive"
              onConfirm={handleConfirmDelete}
              onCancel={() => setShowConfirm(false)}
            />
            <AnimatePresence mode="popLayout" initial={false}>
              {visibleDoneTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  today={today}
                  category={categoryMap.get(task.category_id ?? "")}
                  createdBy={task.created_by ? memberMap.get(task.created_by) : undefined}
                  onToggle={handleToggle}
                  onTap={onTap}
                  onDelete={onDelete}
                  isDragging={false}
                />
              ))}
            </AnimatePresence>
          </>
        )}
        {(hasHiddenDoneTasks || (onLoadMoreCompleted && hasMoreCompleted)) && (
          <button
            type="button"
            onClick={hasHiddenDoneTasks
              ? () => setVisibleDoneCount((count) => count + COMPLETED_RENDER_CHUNK)
              : onLoadMoreCompleted}
            disabled={!hasHiddenDoneTasks && loadingMoreCompleted}
            className="mx-auto mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-surface-strong px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-border-strong disabled:opacity-50"
          >
            {!hasHiddenDoneTasks && loadingMoreCompleted ? "読み込み中..." : "完了済みをもっと見る"}
          </button>
        )}
      </div>
    </>
  );
}
