"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Copy, RefreshCw } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { Household, Profile } from "@/types";

interface HouseholdSettingsProps {
  household: Household;
  onUpdate: (household: Household) => void;
  members: Profile[];
  currentUserId: string;
}

export function HouseholdSettings({
  household,
  onUpdate,
  members,
  currentUserId,
}: HouseholdSettingsProps) {
  const [draftName, setDraftName] = useState<string | null>(null);
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(household.updated_at);
  const [saving, setSaving] = useState(false);
  const [inviteOverride, setInviteOverride] = useState<{
    code: string;
    sourceUpdatedAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const name = draftName ?? household.name;
  const inviteCode = inviteOverride?.sourceUpdatedAt === household.updated_at
    ? inviteOverride.code
    : household.invite_code;

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    setSaving(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("households")
      .update({ name: trimmedName })
      .eq("id", household.id)
      .eq("updated_at", baseUpdatedAt)
      .select()
      .single();

    if (error?.code === "PGRST116") {
      toast.error("別の端末で家族の名前が更新されました。最新の内容を表示します");
      setDraftName(null);
      setBaseUpdatedAt(household.updated_at);
    } else if (error) {
      toast.error("家族の名前の保存に失敗しました");
    } else if (data) {
      onUpdate(data);
      setDraftName(null);
      setBaseUpdatedAt(data.updated_at);
    }
    setSaving(false);
  };

  const regenerateCode = async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("generate_invite_code", {
      p_household_id: household.id,
    });
    if (error) toast.error("招待コードの生成に失敗しました");
    if (data) setInviteOverride({ code: data, sourceUpdatedAt: household.updated_at });
  };

  const copyCode = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
    } catch {
      toast.error("招待コードをコピーできませんでした");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-sm font-semibold text-foreground">家族グループ</h3>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="household-name" className="text-sm font-medium text-foreground">
          家族の名前
        </label>
        <div className="flex gap-2">
          <input
            id="household-name"
            value={name}
            onChange={(e) => {
              if (draftName === null) setBaseUpdatedAt(household.updated_at);
              setDraftName(e.target.value);
            }}
            maxLength={50}
            className="min-w-0 flex-1 rounded border border-border-strong bg-surface px-4 py-2.5 text-base text-foreground outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
          />
          <Button size="sm" onClick={handleSave} disabled={saving || !name.trim() || name.trim() === household.name}>
            {saving ? "保存中..." : "保存"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <h4 className="text-sm font-medium text-foreground">招待コード</h4>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-[1_1_14rem] break-all rounded bg-background px-2 py-2.5 font-mono text-base tracking-wider text-center text-foreground select-all">
            {inviteCode || "---"}
          </div>
          <button
            onClick={copyCode}
            className="inline-flex min-h-10 items-center gap-1.5 rounded bg-surface-strong px-3 text-sm text-muted hover:bg-border-strong"
            aria-label="招待コードをコピー"
          >
            <Copy size={16} />コピー
          </button>
          <button
            onClick={regenerateCode}
            className="inline-flex min-h-10 items-center gap-1.5 rounded bg-surface-strong px-3 text-sm text-muted hover:bg-border-strong"
            aria-label="招待コードを再発行"
          >
            <RefreshCw size={16} />再発行
          </button>
        </div>
        {copied && (
          <p role="status" className="text-sm text-foreground">コピーしました</p>
        )}
        <p className="text-xs text-muted">
          招待コードは24時間有効です
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <h4 className="text-sm font-medium text-foreground">メンバー</h4>
        <div className="flex flex-col gap-2">
          {members.map((member) => (
            <div key={member.id} className="flex items-center gap-3 py-2">
              <Avatar profile={member} size="md" />
              <span className="min-w-0 flex-1 text-sm text-foreground [overflow-wrap:anywhere]">{member.nickname}</span>
              {member.id === currentUserId && (
                <span className="text-xs text-muted bg-surface-strong px-2 py-1 rounded">
                  あなた
                </span>
              )}
            </div>
          ))}
        </div>
        {members.length === 0 && (
          <p className="text-sm text-muted">メンバーがいません</p>
        )}
      </div>
    </div>
  );
}
