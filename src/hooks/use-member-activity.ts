"use client";

import { useEffect, useState } from "react";
import { useIdleReady } from "@/hooks/use-idle-ready";
import { createSubscribeHandler } from "@/lib/realtime";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/types";

const HEARTBEAT_INTERVAL_MS = 60_000;
export const MEMBER_ONLINE_WINDOW_MS = 120_000;

type ActivityTimestamp = Pick<Tables["member_activity"]["Row"], "profile_id" | "last_seen_at">;

let nextSubscriptionId = 0;

export function useRecordMemberActivity(
  profileId: string | undefined,
  householdId: string | null | undefined,
) {
  const { isReady } = useIdleReady(Boolean(profileId && householdId));

  useEffect(() => {
    if (!isReady || !profileId || !householdId) return;

    const supabase = createClient();
    const controller = new AbortController();
    let isRecording = false;

    const record = async () => {
      if (isRecording || !navigator.onLine || document.visibilityState !== "visible") return;

      isRecording = true;
      try {
        await supabase.rpc("record_member_activity", { p_household_id: householdId })
          .abortSignal(controller.signal);
      } finally {
        isRecording = false;
      }
    };

    void record();
    const timer = window.setInterval(record, HEARTBEAT_INTERVAL_MS);
    document.addEventListener("visibilitychange", record);
    window.addEventListener("online", record);
    window.addEventListener("pageshow", record);

    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", record);
      window.removeEventListener("online", record);
      window.removeEventListener("pageshow", record);
    };
  }, [householdId, isReady, profileId]);
}

export function useHouseholdActivity(householdId: string) {
  const { isReady } = useIdleReady();
  const [timestamps, setTimestamps] = useState(() => new Map<string, number>());
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!isReady) return;

    const supabase = createClient();
    const controller = new AbortController();
    const channelName = `member-activity:${householdId}:${++nextSubscriptionId}`;
    const source = { schema: "public", table: "member_activity", filter: `household_id=eq.${householdId}` };

    const merge = (rows: ActivityTimestamp[]) => {
      if (controller.signal.aborted || rows.length === 0) return;

      // A fetch and the socket may deliver the same row in either order.
      setTimestamps((previous) => {
        const next = new Map(previous);
        for (const { profile_id, last_seen_at } of rows) {
          const timestamp = Date.parse(last_seen_at);
          if (timestamp > (next.get(profile_id) ?? -Infinity)) next.set(profile_id, timestamp);
        }
        return next;
      });
    };

    const load = async () => {
      if (controller.signal.aborted || !navigator.onLine) return;

      const { data, error } = await supabase.from("member_activity")
        .select("profile_id,last_seen_at")
        .eq("household_id", householdId)
        .abortSignal(controller.signal);
      if (!error && data) merge(data);
    };

    const channel = supabase.channel(channelName)
      .on<ActivityTimestamp>("postgres_changes", { ...source, event: "INSERT" }, ({ new: row }) => merge([row]))
      .on<ActivityTimestamp>("postgres_changes", { ...source, event: "UPDATE" }, ({ new: row }) => merge([row]))
      .subscribe(createSubscribeHandler(channelName, () => void load()));
    void load();

    const tick = () => setNow(Date.now());
    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      tick();
      void load();
    };
    const timer = window.setInterval(tick, 5_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("online", refreshWhenVisible);
    window.addEventListener("pageshow", refreshWhenVisible);

    return () => {
      controller.abort();
      void supabase.removeChannel(channel);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("online", refreshWhenVisible);
      window.removeEventListener("pageshow", refreshWhenVisible);
    };
  }, [householdId, isReady]);

  return { timestamps, now };
}
