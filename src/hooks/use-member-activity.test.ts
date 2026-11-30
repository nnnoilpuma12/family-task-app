import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRecordMemberActivity } from "@/hooks/use-member-activity";

const rpc = vi.hoisted(() => vi.fn(() => ({
  abortSignal: vi.fn().mockResolvedValue({ error: null }),
})));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/hooks/use-idle-ready", () => ({ useIdleReady: () => ({ isReady: true }) }));

describe("useRecordMemberActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("表に出ている間だけ記録し、画面に戻るとすぐ再開する", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const { unmount } = renderHook(() => useRecordMemberActivity("profile", "household"));

    expect(rpc).toHaveBeenCalledWith("record_member_activity", { p_household_id: "household" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rpc).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(rpc).toHaveBeenCalledTimes(2);

    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(rpc).toHaveBeenCalledTimes(3);

    unmount();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  it("オフライン中の書き込みを避け、通信が戻るとすぐ記録する", () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderHook(() => useRecordMemberActivity("profile", "household"));

    expect(rpc).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    window.dispatchEvent(new Event("online"));
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
