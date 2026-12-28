"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ProfileEditor } from "@/components/settings/profile-editor";
import { HouseholdSettings } from "@/components/settings/household-settings";
import { CategorySettings } from "@/components/settings/category-settings";
import { NotificationSettings } from "@/components/settings/notification-settings";
import { useQueryClient } from "@tanstack/react-query";
import { useCategories } from "@/hooks/use-categories";
import { usePageData } from "@/hooks/use-page-data";
import { useRecordMemberActivity } from "@/hooks/use-member-activity";
import { clearCachedHousehold } from "@/lib/household-cache";
import { clearPersistedQueryCache } from "@/lib/query-persist";
import { removeCurrentPushSubscription } from "@/lib/push-subscription";
import { toast } from "sonner";

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { profile, setProfile, members, household, setHousehold } = usePageData({
    redirectIfNoHousehold: false,
    fetchHousehold: true,
  });
  useRecordMemberActivity(profile?.id, profile?.household_id);
  const { categories, addCategory, updateCategory, deleteCategory, reorderCategories } = useCategories(
    profile?.household_id ?? null
  );

  const handleLogout = async () => {
    const supabase = createClient();
    try {
      await removeCurrentPushSubscription();
    } catch {
      toast.error("この端末の通知解除を確認できませんでした");
    }
    // 別ユーザーがメモリ/端末に前ユーザーのデータを見ないよう、in-memory と永続キャッシュを破棄
    clearCachedHousehold();
    queryClient.clear();
    clearPersistedQueryCache();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex w-full max-w-lg items-center gap-2 px-4 py-2">
          <button type="button" aria-label="戻る" onClick={() => router.back()}
            className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-surface-strong hover:text-foreground">
            <ArrowLeft size={22} />
          </button>
          <h1 className="text-lg font-bold tracking-tight text-foreground">設定</h1>
        </div>
      </header>

      <main className="mx-auto max-w-lg p-4 flex flex-col gap-6">
        {profile && (
          <div className="rounded-xl bg-surface p-4 border border-border">
            <ProfileEditor profile={profile} onUpdate={setProfile} />
          </div>
        )}

        {household && profile && (
          <div className="rounded-xl bg-surface p-4 border border-border">
            <HouseholdSettings
              household={household}
              onUpdate={setHousehold}
              members={members}
              currentUserId={profile.id}
            />
          </div>
        )}

        <NotificationSettings />

        <div className="rounded-xl bg-surface p-4 border border-border">
          <CategorySettings
            categories={categories}
            onAdd={addCategory}
            onUpdate={updateCategory}
            onDelete={async (id) => { await deleteCategory(id); }}
            onReorder={async (ids) => { await reorderCategories(ids); }}
          />
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 rounded-xl bg-surface p-4 text-danger font-medium border border-border hover:bg-surface-strong"
        >
          <LogOut size={18} />
          ログアウト
        </button>
      </main>
    </div>
  );
}
