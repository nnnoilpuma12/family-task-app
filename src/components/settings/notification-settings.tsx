"use client";

import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { usePushNotification } from "@/hooks/use-push-notification";

export function NotificationSettings() {
  const { permission, isSubscribed, isSupported, isLoading, subscribe, unsubscribe } =
    usePushNotification();

  if (!isSupported) {
    return null;
  }

  const handleToggle = async () => {
    if (isLoading) return;
    try {
      if (isSubscribed) {
        await unsubscribe();
      } else {
        await subscribe();
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      switch (message) {
        case "VAPID_NOT_SET":
          toast.error("プッシュ通知の設定に問題があります");
          break;
        case "PERMISSION_DENIED":
          toast.error("通知の許可が必要です。ブラウザの設定を確認してください");
          break;
        case "SUBSCRIBE_FAILED":
          toast.error("通知の登録に失敗しました");
          break;
        case "API_FAILED":
          toast.error("サーバーへの登録に失敗しました");
          break;
        default:
          toast.error("通知の設定に失敗しました");
      }
    }
  };

  const isDisabled = permission === "denied" || isLoading;

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold text-foreground mb-3">プッシュ通知</h2>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isSubscribed ? (
            <Bell size={20} className="text-primary" />
          ) : (
            <BellOff size={20} className="text-muted" />
          )}
          <div>
            <p className="text-sm font-medium text-foreground">
              {isSubscribed ? "通知ON" : "通知OFF"}
            </p>
            <p className="text-xs text-muted">
              {permission === "denied"
                ? "ブラウザの設定で通知がブロックされています"
                : "タスクの追加・完了時に通知を受け取ります"}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="プッシュ通知"
          aria-checked={isSubscribed}
          aria-busy={isLoading}
          onClick={handleToggle}
          disabled={isDisabled}
          className={`inline-flex h-10 w-11 shrink-0 items-center rounded-lg ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <span className={`flex h-6 w-full items-center rounded-full transition-colors ${
            isSubscribed ? "bg-primary" : "bg-border-strong"
          }`}>
            <span
              className={`inline-block size-4 rounded-full bg-white transition-transform ${
                isSubscribed ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </span>
        </button>
      </div>
    </div>
  );
}
