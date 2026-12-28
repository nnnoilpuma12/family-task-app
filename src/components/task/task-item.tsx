"use client";

import { useCallback, useId, memo } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, Calendar, ChevronRight, GripVertical, Trash2 } from "lucide-react";
import type { Task, Category, Profile } from "@/types";
import { getDueDateInfo } from "@/lib/date";

// リスト項目の入場スプリング。DESIGN.md §6.1 の既定スプリング
//（damping 20 / stiffness 300）は整定まで約 460ms かかり、同 §6 の
//「すべての動きは 250ms 以内」を満たしていなかった。
// Realtime で届いたタスクではこの時間がネットワーク遅延に上乗せされ、
// パートナー側の「反映がもったりする」体感に直結するため、
// 弾みを残したまま 250ms 以内（約 240ms）で収まる減衰に寄せる。
const ENTER_TRANSITION = { type: "spring", damping: 38, stiffness: 560 } as const;

interface TaskItemProps {
  task: Task;
  today?: string;
  category?: Category | null;
  createdBy?: Profile | null;
  onToggle: (id: string, isDone: boolean) => void;
  onTap: (task: Task) => void;
  onDelete: (id: string) => void;
  isDragging: boolean;
  sortable?: boolean;
  isOverlay?: boolean;
}

export const TaskItem = memo(function TaskItem({
  task,
  today,
  createdBy,
  onToggle,
  onTap,
  onDelete,
  isDragging,
  sortable: isSortable = false,
  isOverlay = false,
}: TaskItemProps) {

  const handleToggle = useCallback(() => {
    onToggle(task.id, task.is_done);
  }, [task.id, task.is_done, onToggle]);

  const showDone = task.is_done;
  const metadataId = useId();

  // Swipe-to-delete (done tasks only)
  const dragX = useMotionValue(0);
  const deleteOpacity = useTransform(dragX, [-72, -20], [1, 0]);
  const deleteScale = useTransform(dragX, [-72, -20], [1, 0.7]);

  // dnd-kit sortable
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition: sortTransition,
  } = useSortable({ id: task.id, disabled: !isSortable });

  const sortStyle = {
    transform: CSS.Transform.toString(transform),
    transition: sortTransition,
  };

  const due = task.due_date ? getDueDateInfo(task.due_date, today) : null;
  const status = task.is_done ? null : due?.status;
  const isOverdue = status === "overdue";
  const isToday = status === "today";
  const isTomorrow = status === "tomorrow";

  const urgencyBorderClass = isOverdue
    ? "border border-border border-l-2 border-l-danger"
    : isToday
    ? "border border-border border-l-2 border-l-warning"
    : isTomorrow
    ? "border border-border border-l-2 border-l-caution"
    : "border border-border";

  const dueDateClass = isOverdue
    ? "text-danger font-medium"
    : isToday || isTomorrow
    ? "text-caution font-medium"
    : "text-muted";

  const swipeProps = task.is_done && !isOverlay
    ? {
        drag: "x" as const,
        dragConstraints: { left: -72, right: 0 },
        dragElastic: 0.05,
        style: { x: dragX },
        onDragEnd: (_: unknown, info: { offset: { x: number } }) => {
          if (info.offset.x < -60) {
            onDelete(task.id);
          } else {
            dragX.set(0);
          }
        },
      }
    : {};

  return (
    <div ref={setNodeRef} style={sortStyle} data-task-item aria-hidden={isOverlay || undefined} inert={isOverlay || undefined}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
        transition={ENTER_TRANSITION}
        className="relative overflow-hidden rounded-lg"
        style={isOverlay ? { opacity: 0.9, boxShadow: "0 8px 24px rgba(0,0,0,0.15)" } : {}}
      >
        {/* Delete background (shown when swiping left on done tasks) */}
        {task.is_done && !isOverlay && (
          <motion.div
            className="absolute inset-y-0 right-0 flex items-center justify-end pr-4 rounded-lg bg-danger"
            style={{ width: "100%", opacity: deleteOpacity }}
          >
            <motion.div style={{ scale: deleteScale }}>
              <Trash2 size={20} className="text-white" />
            </motion.div>
          </motion.div>
        )}

        {/* Card */}
        <motion.div
          className={`relative flex items-center bg-surface rounded-lg hover:bg-primary-soft transition-colors ${urgencyBorderClass}`}
          {...swipeProps}
        >
          {isSortable && (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`「${task.title}」を並べ替え`}
              className="flex h-10 w-10 shrink-0 items-center justify-center touch-none text-muted cursor-grab active:cursor-grabbing"
            >
              <GripVertical size={16} />
            </button>
          )}

          <button
            type="button"
            aria-label={showDone ? `「${task.title}」を未完了に戻す` : `「${task.title}」を完了にする`}
            aria-pressed={showDone}
            onClick={handleToggle}
            className="flex h-11 w-11 shrink-0 items-center justify-center touch-manipulation"
          >
            <motion.span
              whileTap={{ scale: 0.85 }}
              animate={showDone ? { scale: [1, 1.2, 1] } : {}}
              transition={{ duration: 0.25 }}
              className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
                showDone
                  ? "border-success bg-success"
                  : "border-border-strong hover:border-primary"
              }`}
            >
              {showDone && (
                <motion.div
                  initial={{ scale: 0, rotate: -90 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", damping: 15, stiffness: 400 }}
                >
                  <Check size={14} className="text-white" />
                </motion.div>
              )}
            </motion.span>
          </button>

          <button
            type="button"
            onClick={() => onTap(task)}
            aria-label={`「${task.title}」の詳細を開く`}
            aria-describedby={due || createdBy ? metadataId : undefined}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1.5 pr-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm font-medium ${
                showDone ? "text-muted line-through" : "text-foreground"
              }`}>
                {task.title}
              </span>
              {(due || createdBy) && (
                <span id={metadataId} className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">
                  {due && (
                    <span className={`inline-flex items-center gap-1 ${dueDateClass}`}>
                      <Calendar size={12} aria-hidden="true" />
                      {isOverdue ? `期限超過・${due.label}` : due.label}
                      {isToday && <span aria-hidden="true" className="font-bold">!</span>}
                    </span>
                  )}
                  {createdBy && (
                    <span className="truncate text-muted">
                      <span className="sr-only">作成者</span>{createdBy.nickname}
                    </span>
                  )}
                </span>
              )}
            </span>
            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted" />
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
});
