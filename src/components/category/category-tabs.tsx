"use client";

import { useEffect, useRef, useCallback, type RefObject } from "react";
import type { Category } from "@/types";

export interface TabMeasurements {
  tabWidths: number[];
  tabOffsets: number[];
}

interface CategoryTabsProps {
  categories: Category[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  indicatorRef?: RefObject<HTMLDivElement | null>;
  onTabMeasure?: (measurements: TabMeasurements) => void;
  loading?: boolean;
}

function positionIndicator(
  bar: HTMLDivElement,
  measurements: TabMeasurements,
  index: number,
  animate: boolean
) {
  const width = `${measurements.tabWidths[index] ?? 0}px`;
  const transform = `translateX(${measurements.tabOffsets[index] ?? 0}px)`;
  if (bar.style.width === width && bar.style.transform === transform) return;
  bar.style.transition = animate ? "transform 0.25s ease-out, width 0.25s ease-out" : "";
  bar.style.width = width;
  bar.style.transform = transform;
}

export function CategoryTabs({
  categories,
  selectedId,
  onSelect,
  indicatorRef: externalIndicatorRef,
  onTabMeasure,
  loading = false,
}: CategoryTabsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const internalIndicatorRef = useRef<HTMLDivElement>(null);
  const indicatorRef = externalIndicatorRef ?? internalIndicatorRef;
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabIds = categories.map((category) => category.id);
  const activeIndex = selectedId === null ? -1 : tabIds.indexOf(selectedId);
  const safeIndex = activeIndex === -1 ? 0 : activeIndex;

  const measureTabs = useCallback(() => {
    const container = containerRef.current;
    if (!container) return null;

    const containerRect = container.getBoundingClientRect();
    const widths: number[] = [];
    const offsets: number[] = [];

    tabButtonRefs.current.forEach((btn) => {
      if (btn) {
        const rect = btn.getBoundingClientRect();
        widths.push(rect.width);
        // getBoundingClientRect() is viewport-relative. Add scrollLeft so the
        // indicator remains aligned with tabs after horizontal scrolling.
        offsets.push(rect.left - containerRect.left + container.scrollLeft);
      }
    });

    return { tabWidths: widths, tabOffsets: offsets };
  }, []);

  const revealTab = useCallback((index: number, behavior: ScrollBehavior) => {
    const container = containerRef.current;
    const tab = tabButtonRefs.current[index];
    if (!container || !tab) return;

    const containerRect = container.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const leftPadding = 16;
    const rightPadding = 16;

    if (tabRect.left < containerRect.left + leftPadding) {
      container.scrollTo({
        left: Math.max(0, container.scrollLeft - (containerRect.left + leftPadding - tabRect.left)),
        behavior,
      });
    } else if (tabRect.right > containerRect.right - rightPadding) {
      container.scrollTo({
        left: container.scrollLeft + (tabRect.right - containerRect.right + rightPadding),
        behavior,
      });
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 同じ計測値をスワイプとタブ表示で使う。移動中のアニメーションは上書きしない。
    const sync = () => {
      const measurements = measureTabs();
      if (!measurements) return;
      const bar = indicatorRef.current;
      if (bar && !bar.style.transition) positionIndicator(bar, measurements, safeIndex, false);
      onTabMeasure?.(measurements);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(container);
    return () => observer.disconnect();
  }, [categories, safeIndex, loading, indicatorRef, measureTabs, onTabMeasure]);

  useEffect(() => {
    if (activeIndex !== -1) revealTab(activeIndex, "smooth");
  }, [activeIndex, categories.length, revealTab]);

  const handleSelect = (id: string, index: number) => {
    const bar = indicatorRef.current;
    const measurements = measureTabs();
    if (bar && measurements) positionIndicator(bar, measurements, index, true);
    onSelect(id);
  };

  // カテゴリの色は背景だけに使い、選択位置は下線でも示す。
  const getActiveBg = (index: number): string => {
    const cat = categories[index];
    return cat ? `${cat.color}1a` : "var(--surface-strong)";
  };

  if (loading && categories.length === 0) {
    return (
      <div className="flex px-4 py-2 gap-2">
        {[56, 64, 52].map((w, i) => (
          <div
            key={i}
            className="h-8 rounded-full bg-surface-strong animate-pulse"
            style={{ width: `${w}px` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        role="tablist"
        aria-label="カテゴリ"
        className="relative flex snap-x snap-proximity overflow-x-auto no-scrollbar px-4 py-2"
      >
        {/* Indicator bar */}
        <div
          ref={indicatorRef}
          onTransitionEnd={(event) => { event.currentTarget.style.transition = ""; }}
          className="absolute left-0 top-2 bottom-2 rounded-full pointer-events-none"
          style={{
            backgroundColor: getActiveBg(safeIndex),
            willChange: "transform, width",
          }}
        />

        {categories.map((cat, i) => (
          <button
            key={cat.id}
            ref={(el) => { tabButtonRefs.current[i] = el; }}
            type="button"
            id={`category-${cat.id}`}
            aria-controls="task-panel"
            tabIndex={i === safeIndex ? 0 : -1}
            onKeyDown={(event) => {
              let next = i;
              switch (event.key) {
                case "ArrowRight": next = (i + 1) % categories.length; break;
                case "ArrowLeft": next = (i - 1 + categories.length) % categories.length; break;
                case "Home": next = 0; break;
                case "End": next = categories.length - 1; break;
                default: return;
              }
              event.preventDefault();
              tabButtonRefs.current[next]?.focus({ preventScroll: true });
              handleSelect(categories[next].id, next);
            }}
            onClick={() => handleSelect(cat.id, i)}
            aria-selected={selectedId === cat.id}
            role="tab"
            className="relative z-10 flex min-h-10 max-w-full shrink-0 snap-start items-center justify-center rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-foreground/5 aria-selected:text-foreground"
          >
            <span
              className={selectedId === cat.id ? "truncate underline decoration-2 underline-offset-4" : "truncate"}
              title={cat.name}
            >
              {cat.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
