"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { MEMBER_ONLINE_WINDOW_MS, useHouseholdActivity } from "@/hooks/use-member-activity";
import type { Profile } from "@/types";

function getActivityLabel(elapsedMs: number) {
  if (elapsedMs < MEMBER_ONLINE_WINDOW_MS) return "オンライン";
  if (!Number.isFinite(elapsedMs)) return "最終アクセス不明";

  const minutes = Math.floor(elapsedMs / 60_000);
  if (minutes < 60) return `最終アクセス ${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `最終アクセス ${hours}時間前`;
  return `最終アクセス ${Math.floor(hours / 24)}日前`;
}

interface MemberAvatarsProps {
  householdId: string;
  currentUserId: string;
  members: Profile[];
}

export function MemberAvatars({ householdId, currentUserId, members }: MemberAvatarsProps) {
  const { timestamps, now } = useHouseholdActivity(householdId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const detailId = useId();

  useEffect(() => {
    if (!selectedId) return;

    const dismissOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !groupRef.current?.contains(event.target)) setSelectedId(null);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    document.addEventListener("pointerdown", dismissOnOutsidePress);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOnOutsidePress);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [selectedId]);

  return (
    <div ref={groupRef} className="relative min-w-0">
      <div className="flex justify-start gap-1 overflow-x-auto p-1">
        {members.filter((member) => member.household_id === householdId).map((member) => {
          const isCurrentUser = member.id === currentUserId;
          const name = isCurrentUser ? `${member.nickname}（自分）` : member.nickname;
          const elapsedMs = now - (timestamps.get(member.id) ?? -Infinity);
          const showOnlineRing = !isCurrentUser && elapsedMs < MEMBER_ONLINE_WINDOW_MS;
          const label = getActivityLabel(elapsedMs);
          const isExpanded = selectedId === member.id;

          return (
            <div key={member.id} className="shrink-0">
              <button
                type="button"
                aria-label={`${name}、${label}`}
                aria-expanded={isExpanded}
                aria-controls={isExpanded ? detailId : undefined}
                onClick={() => setSelectedId(isExpanded ? null : member.id)}
                className={`flex size-10 items-center justify-center rounded-full hover:bg-surface-strong ${showOnlineRing ? "ring-2 ring-success ring-offset-2 ring-offset-surface" : ""}`}
              >
                <span aria-hidden="true" className="block">
                  <Avatar profile={member} size="sm" />
                </span>
              </button>
              {isExpanded && (
                <div
                  id={detailId}
                  className="absolute right-0 top-full z-20 mt-2 w-max max-w-[min(13rem,65vw)] rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-notion-deep"
                >
                  <div className="[overflow-wrap:anywhere] font-medium text-foreground">{name}</div>
                  <div className="text-muted">{label}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
