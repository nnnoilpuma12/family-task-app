import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useLocalDay } from "@/hooks/use-local-day";

afterEach(() => { vi.useRealTimers(); });

it("年越しとスリープからの復帰で端末の暦日に追従する", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
  const { result, unmount } = renderHook(useLocalDay);
  expect(result.current).toBe("2026-12-31");
  act(() => { vi.advanceTimersByTime(1000); });
  expect(result.current).toBe("2027-01-01");
  vi.setSystemTime(new Date(2027, 0, 3, 8));
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(result.current).toBe("2027-01-03");
  unmount();
});
