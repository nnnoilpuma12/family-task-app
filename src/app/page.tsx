"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Settings, ArrowUpDown, Check, BookMarked } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { formatNumber } from "@/lib/format-number";
import { createClient } from "@/lib/supabase/client";
import { CategoryTabs } from "@/components/category/category-tabs";
import { TaskList } from "@/components/task/task-list";
import { TaskListSkeleton } from "@/components/task/task-list-skeleton";
import { SwipeableTaskContainer } from "@/components/task/swipeable-task-container";
import { Fab } from "@/components/ui/fab";
import { MemberAvatars } from "@/components/household/member-avatars";
import { RecommendationSection } from "@/components/recommendation/recommendation-section";

// 初期表示に不要な重いシート/モーダルは初回オープン時に遅延ロードする（起動バンドル削減）
const TaskCreateSheet = dynamic(
  () => import("@/components/task/task-create-sheet").then((m) => m.TaskCreateSheet),
  { ssr: false }
);
const TaskDetailModal = dynamic(
  () => import("@/components/task/task-detail-modal").then((m) => m.TaskDetailModal),
  { ssr: false }
);
const StapleItemsSheet = dynamic(
  () => import("@/components/staple/staple-items-sheet").then((m) => m.StapleItemsSheet),
  { ssr: false }
);
import { useTasks } from "@/hooks/use-tasks";
import { useCategories } from "@/hooks/use-categories";
import { useRealtimeTasks } from "@/hooks/use-realtime-tasks";
import { useSort, SORT_OPTIONS } from "@/hooks/use-sort";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { useTaskRecommendations } from "@/hooks/use-task-recommendations";
import { useTitleSuggestions } from "@/hooks/use-title-suggestions";
import { usePageData } from "@/hooks/use-page-data";
import { getCachedHouseholdId } from "@/lib/household-cache";
import { useStapleItems } from "@/hooks/use-staple-items";
import { useRealtimeStapleItems } from "@/hooks/use-realtime-staple-items";
import { useRealtimeCategories } from "@/hooks/use-realtime-categories";
import { useRealtimeResync } from "@/hooks/use-realtime-resync";
import { useRecordMemberActivity } from "@/hooks/use-member-activity";
import type { TabMeasurements } from "@/components/category/category-tabs";
import type { IndicatorRefs } from "@/hooks/use-swipeable-tab";
import type { Task, TaskRecommendation } from "@/types";

export default function Home() {
  const router = useRouter();
  const { profile, members, householdName, loading } = usePageData();
  useRecordMemberActivity(profile?.id, profile?.household_id);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isStapleOpen, setIsStapleOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isSortOpen, setIsSortOpen] = useState(false);
  // 遅延ロードしたシート/モーダルは初回オープン後はマウントを維持し、閉じるアニメを保つ
  const [isCreateMounted, setIsCreateMounted] = useState(false);
  const [isStapleMounted, setIsStapleMounted] = useState(false);
  const [isDetailMounted, setIsDetailMounted] = useState(false);
  const { sortOption, setSortOption } = useSort();

  const SORT_SHORT_LABELS: Record<string, string> = {
    created_desc: "新しい順",
    created_asc:  "古い順",
    due_date:     "期限順",
  };

  // Indicator refs for swipe ↔ tab sync
  const indicatorBarRef = useRef<HTMLDivElement>(null);
  const tabMeasurementsRef = useRef<TabMeasurements>({ tabWidths: [], tabOffsets: [] });
  const indicatorRefs: IndicatorRefs = {
    barRef: indicatorBarRef,
    get tabWidths() { return tabMeasurementsRef.current.tabWidths; },
    get tabOffsets() { return tabMeasurementsRef.current.tabOffsets; },
  };
  const handleTabMeasure = useCallback((m: TabMeasurements) => {
    tabMeasurementsRef.current = m;
  }, []);

  // オンラインでは必ず最新の profile で所属を確認してから使う。
  // 完全オフラインで起動した場合だけ、最後に確認済みの世帯を復元する。
  const [offlineHouseholdId, setOfflineHouseholdId] = useState<string | null>(null);
  useEffect(() => {
    if (!navigator.onLine) setOfflineHouseholdId(getCachedHouseholdId());
  }, []);
  const householdId = profile?.household_id ?? offlineHouseholdId;
  const supabase = useMemo(() => createClient(), []);
  const { categories, setCategories } = useCategories(householdId, true);
  const { tasks: allTasks, setTasks, loading: tasksLoading, addTask, updateTask, deleteTask, deleteTasks, toggleTask, reorderTasks, loadMoreCompleted, hasMoreCompleted, loadingMoreCompleted } =
    useTasks(householdId, true);

  const { recommendations, loading: recsLoading, dismiss: dismissRecommendation, refetch: refetchRecommendations } =
    useTaskRecommendations(householdId, profile?.id);
  const { getSuggestions } = useTitleSuggestions(householdId);

  const {
    stapleItems,
    setStapleItems,
    loading: stapleLoading,
    addStapleItem,
    updateStapleItem,
    deleteStapleItem,
    reorderStapleItems,
    recordUsage,
  } = useStapleItems(householdId, true);
  const resync = useRealtimeResync(householdId);
  useRealtimeStapleItems(householdId, setStapleItems, resync.stapleItems);
  useRealtimeCategories(householdId, setCategories, resync.categories);
  useRealtimeTasks(householdId, setTasks, refetchRecommendations, resync.tasks);

  // 楽観的追加の時点で候補から外す。RPC の再計算を待たず、失敗時は自然に戻る。
  const visibleRecommendations = useMemo(() => {
    const pendingTitles = new Set(allTasks.filter((t) => !t.is_done).map((t) => t.title.trim().toLowerCase()));
    return recommendations.filter((rec) => !pendingTitles.has(rec.normalized_title));
  }, [recommendations, allTasks]);

  // 初回取得時と選択中カテゴリの削除時は、先頭のユーザー定義カテゴリへ寄せる。
  useEffect(() => {
    if (categories.length === 0) {
      if (selectedCategoryId !== null) setSelectedCategoryId(null);
      return;
    }

    const selectionExists = categories.some((category) => category.id === selectedCategoryId);
    if (!selectionExists) setSelectedCategoryId(categories[0].id);
  }, [categories, selectedCategoryId]);

  // 一覧に表示するのは、選択中のユーザー定義カテゴリに属するタスクだけ。
  const tasks = useMemo(() => {
    const filtered = selectedCategoryId
      ? allTasks.filter((task) => task.category_id === selectedCategoryId)
      : [];

    if (sortOption === "manual") return filtered;

    return [...filtered].sort((a, b) => {
      if (sortOption === "created_desc") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortOption === "created_asc") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortOption === "due_date") {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return 0;
    });
  }, [allTasks, selectedCategoryId, sortOption]);

  const handleToggle = useCallback(async (id: string) => { await toggleTask(id); refetchRecommendations(); }, [toggleTask, refetchRecommendations]);
  const handleTap = useCallback((task: Task) => {
    setIsDetailMounted(true);
    setSelectedTask(task);
  }, []);
  const handleOpenCreate = useCallback(() => {
    setIsCreateMounted(true);
    setIsCreateOpen(true);
  }, []);
  const handleOpenStaple = useCallback(() => {
    setIsStapleMounted(true);
    setIsStapleOpen(true);
  }, []);
  const handleDeleteTask = useCallback(async (id: string) => {
    const result = await deleteTask(id);
    refetchRecommendations();
    return result;
  }, [deleteTask, refetchRecommendations]);
  const handleCloseCreate = useCallback(() => setIsCreateOpen(false), []);
  const handleSubmit = useCallback(async (task: { title: string; category_id?: string | null; due_date?: string | null; memo?: string | null; url?: string | null }) => {
    const destination = categories.find((cat) => cat.id === task.category_id);
    if (!destination) {
      const error = new Error("追加先のカテゴリを選び直してください");
      toast.error(error.message);
      return { error };
    }
    const result = await addTask({ ...task, created_by: profile?.id ?? null });
    if (!result.error && result.data) {
      toast.success(`「${destination.name}」に追加しました`, {
        action: {
          label: "開く",
          onClick: () => {
            setIsStapleOpen(false);
            setSelectedCategoryId(destination.id);
          },
        },
      });
    }
    refetchRecommendations();
    return result;
  }, [addTask, categories, profile?.id, refetchRecommendations]);
  const handleCloseDetail = useCallback(() => setSelectedTask(null), []);
  const handleUpdate = useCallback(async (id: string, updates: Partial<Task>) => {
    const result = await updateTask(id, updates);
    if (!result.error) refetchRecommendations();
    return result;
  }, [updateTask, refetchRecommendations]);
  const handleAcceptRecommendation = useCallback(async (rec: TaskRecommendation, categoryId: string) => {
    const result = await handleSubmit({
      title: rec.latest_title,
      category_id: categoryId,
      memo: rec.latest_memo,
    });
    return !result.error;
  }, [handleSubmit]);

  const handleDeleteAllDone = useCallback(async (ids: string[]) => {
    const confirmed = new Set(ids);
    const doneSnapshot = tasks.filter((t) => t.is_done && confirmed.has(t.id));
    if (doneSnapshot.length === 0) return;

    // 1 件ずつ削除すると「もっと見る」で読み込んだぶんだけリクエストが同時に飛ぶため、
    // 1 本の DELETE にまとめる（成否は全件まとめて扱う）
    const { deleted, error } = await deleteTasks(doneSnapshot.map((t) => t.id));

    if (error) {
      toast.error("完了済みタスクの削除に失敗しました");
      return;
    }

    toast(`完了済み${formatNumber(deleted.length)}件を削除しました`, {
      action: {
        label: "元に戻す",
        onClick: () => {
          supabase
            .from("tasks")
            .insert(deleted)
            .then(({ error: insertError }) => {
              if (!insertError) {
                setTasks((prev) => [...deleted, ...prev]);
                refetchRecommendations();
              } else {
                toast.error("元に戻せませんでした");
              }
            });
        },
      },
      duration: 4000,
    });

    refetchRecommendations();
  }, [tasks, deleteTasks, supabase, setTasks, refetchRecommendations]);

  return (
    <div className="min-h-dvh bg-background">
      {/* Header */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-surface/95 backdrop-blur border-b border-border">
        <div className="mx-auto flex w-full items-center justify-between gap-2 px-4 py-2 md:max-w-2xl">
          {loading ? (
            <div className="h-5 w-28 rounded bg-surface-strong animate-pulse" />
          ) : (
            <h1 className="min-w-0 truncate text-lg font-bold tracking-tight text-foreground" title={householdName}>{householdName}</h1>
          )}
          <div className="flex min-w-0 max-w-[65%] shrink-0 items-center gap-1">
            {loading ? (
              <>
                <div className="h-7 w-7 rounded-full bg-surface-strong animate-pulse" />
                <div className="h-7 w-7 rounded-full bg-surface-strong animate-pulse" />
              </>
            ) : profile?.household_id && (
              <MemberAvatars
                key={`${profile.id}:${profile.household_id}`}
                householdId={profile.household_id}
                currentUserId={profile.id}
                members={members}
              />
            )}
            <div className="mx-1 h-5 w-px shrink-0 bg-border" />
            <button
              onClick={() => router.push("/settings")}
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-strong hover:text-foreground"
              aria-label="設定"
            >
              <Settings size={20} />
            </button>
          </div>
        </div>

        <div className="mx-auto flex w-full items-center md:max-w-2xl">
          <div className="flex-1 min-w-0">
            <CategoryTabs
              categories={categories}
              selectedId={selectedCategoryId}
              onSelect={setSelectedCategoryId}
              indicatorRef={indicatorBarRef}
              onTabMeasure={handleTabMeasure}
              loading={loading}
            />
          </div>
          <div className="shrink-0 pr-4">
            <button
              onClick={() => setIsSortOpen(true)}
              aria-label="並び替え"
              className={
                sortOption !== "manual"
                  ? "flex min-h-10 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium bg-primary-soft text-primary-dark"
                  : "flex size-10 items-center justify-center rounded-full text-muted hover:bg-surface-strong hover:text-foreground"
              }
            >
              <ArrowUpDown size={18} />
              {sortOption !== "manual" && (
                <span>{SORT_SHORT_LABELS[sortOption]}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Task List */}
      <main className="mx-auto w-full md:max-w-2xl">
        <RecommendationSection
          key={householdId}
          pendingCount={tasksLoading ? null : tasks.filter((task) => !task.is_done).length}
          recommendations={tasksLoading || recsLoading ? [] : visibleRecommendations}
          categories={categories}
          onAccept={handleAcceptRecommendation}
          onDismiss={dismissRecommendation}
        />
        <SwipeableTaskContainer
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onCategoryChange={setSelectedCategoryId}
          indicatorRefs={indicatorRefs}
        >
          {tasksLoading ? (
            <TaskListSkeleton />
          ) : (
            <TaskList
              key={selectedCategoryId}
              tasks={tasks}
              categories={categories}
              members={members}
              onToggle={handleToggle}
              onTap={handleTap}
              onDelete={handleDeleteTask}
              onReorder={reorderTasks}
              onDeleteAllDone={handleDeleteAllDone}
              onLoadMoreCompleted={loadMoreCompleted}
              hasMoreCompleted={hasMoreCompleted}
              loadingMoreCompleted={loadingMoreCompleted}
              isDndEnabled={sortOption === "manual"}
            />
          )}
        </SwipeableTaskContainer>
      </main>

      {/* 定番品ボタン */}
      <motion.button
        onClick={handleOpenStaple}
        initial={{ y: 64, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", damping: 20, stiffness: 300 }}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-[calc(6rem+env(safe-area-inset-right))] z-40 flex h-12 w-12 items-center justify-center rounded-full bg-surface border border-border text-foreground shadow-md"
        aria-label="定番品"
      >
        <BookMarked size={20} />
      </motion.button>

      {/* FAB */}
      <Fab onClick={handleOpenCreate} />

      {/* Create Sheet */}
      {isCreateMounted && (
        <TaskCreateSheet
          isOpen={isCreateOpen}
          onClose={handleCloseCreate}
          onReopen={handleOpenCreate}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          getSuggestions={getSuggestions}
          onSubmit={handleSubmit}
        />
      )}

      {/* Detail Modal */}
      {isDetailMounted && (
        <TaskDetailModal
          task={selectedTask}
          isOpen={!!selectedTask}
          onClose={handleCloseDetail}
          onRestore={handleTap}
          categories={categories}
          members={members}
          onUpdate={handleUpdate}
          onDelete={handleDeleteTask}
        />
      )}

      {/* Staple Items Sheet */}
      {isStapleMounted && (
        <StapleItemsSheet
          isOpen={isStapleOpen}
          onClose={() => setIsStapleOpen(false)}
          stapleItems={stapleItems}
          loading={stapleLoading}
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          profileId={profile?.id ?? null}
          onAddToTask={handleSubmit}
          onAddStapleItem={addStapleItem}
          onUpdateStapleItem={updateStapleItem}
          onDeleteStapleItem={deleteStapleItem}
          onReorderStapleItems={reorderStapleItems}
          onRecordUsage={recordUsage}
        />
      )}

      {/* Sort Sheet */}
      <BottomSheet isOpen={isSortOpen} onClose={() => setIsSortOpen(false)} title="並び替え">
        <div className="flex flex-col gap-1 pb-2">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => {
                setSortOption(opt.value);
                setIsSortOpen(false);
              }}
              className="flex items-center justify-between rounded px-4 py-3 text-left text-sm font-medium hover:bg-surface-strong active:bg-border-strong"
            >
              <span className={sortOption === opt.value ? "text-primary-dark" : "text-foreground"}>
                {opt.label}
              </span>
              {sortOption === opt.value && <Check size={16} className="text-primary shrink-0" />}
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
