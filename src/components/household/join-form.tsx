"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { clearCachedHousehold } from "@/lib/household-cache";
import { clearPersistedQueryCache } from "@/lib/query-persist";

export function JoinHouseholdForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();

    // 招待コード検証と profile.household_id 更新をサーバ側で atomic に実行
    const { data: householdId, error: joinError } = await supabase
      .rpc("join_household_with_code", { p_code: code.toUpperCase() });

    if (joinError || !householdId) {
      const alreadyInAnotherHousehold = joinError?.message?.includes(
        "Already a member of another household"
      );
      setError(
        alreadyInAnotherHousehold
          ? "すでに別の家族グループに参加しています"
          : "招待コードが無効か期限切れです"
      );
      setLoading(false);
      return;
    }

    // 参加先の世帯名はここでは不明なため、古いキャッシュを消して
    // usePageData の再取得に任せる（誤った世帯名の表示を防ぐ）。
    // 前世帯のタスク等が端末に残らないよう永続キャッシュも破棄する
    clearCachedHousehold();
    queryClient.clear();
    clearPersistedQueryCache();
    router.push("/");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <div className="rounded border border-border bg-surface p-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="code" className="text-sm font-medium text-foreground">
          招待コード
        </label>
        <input
          id="code"
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          maxLength={16}
          className="rounded border border-border-strong bg-surface px-2 py-3 text-center text-lg font-mono tracking-wide sm:text-xl sm:tracking-widest uppercase text-foreground placeholder:text-subtle outline-none transition-colors focus:border-focus focus:ring-2 focus:ring-focus/15"
          placeholder="XXXXXXXXXXXXXXXX"
        />
      </div>
      <button
        type="submit"
        disabled={loading || code.length < 16}
        className="mt-2 rounded bg-primary px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
      >
        {loading ? "参加中..." : "家族グループに参加"}
      </button>
    </form>
  );
}
