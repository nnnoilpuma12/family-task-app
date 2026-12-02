import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const PASSWORD = "member-activity-test-password";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード").fill(PASSWORD);
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByRole("heading", { name: "アクセス確認用の世帯" })).toBeVisible();
}

test("a household partner comes online and their last access survives a reload", async ({ page, browser, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Local Supabase credentials are required");

  const id = randomUUID();
  const viewerEmail = `viewer-${id}@example.com`;
  const partnerEmail = `partner-${id}@example.com`;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const viewer = createClient(url, key, options);
  const partner = createClient(url, key, options);
  const signUp = async (client: typeof viewer, email: string, nickname: string) => {
    const { data, error } = await client.auth.signUp({
      email, password: PASSWORD, options: { data: { nickname } },
    });
    if (error || !data.session) throw new Error(error?.message ?? "Local sign-up returned no session");
  };

  await signUp(viewer, viewerEmail, "確認役");
  await signUp(partner, partnerEmail, "パートナー");
  const { data: householdId, error: createError } = await viewer.rpc("create_household_with_defaults", {
    p_name: "アクセス確認用の世帯",
  });
  if (createError || !householdId) throw new Error(createError?.message ?? "Household was not created");

  const { data: household, error: readError } = await viewer.from("households")
    .select("invite_code").eq("id", householdId).single();
  if (readError || !household?.invite_code) throw new Error(readError?.message ?? "Invite code is missing");
  const { error: joinError } = await partner.rpc("join_household_with_code", { p_code: household.invite_code });
  if (joinError) throw joinError;

  await page.clock.install();
  await login(page, viewerEmail);
  const ownAvatar = page.getByRole("button", { name: /^確認役（自分）、/ });
  await ownAvatar.tap();
  await expect(page.getByText("確認役（自分）", { exact: true })).toBeVisible();
  await expect(ownAvatar).not.toHaveClass(/ring-success/);

  const avatar = page.getByRole("button", { name: /^パートナー、/ });
  await expect(avatar).toHaveAccessibleName("パートナー、最終アクセス不明");
  await avatar.tap();
  await expect(page.getByText("最終アクセス不明", { exact: true })).toBeVisible();
  await expect(ownAvatar).toHaveAttribute("aria-expanded", "false");
  await avatar.tap();
  const activityReads = /\/rest\/v1\/member_activity\?/;
  // The new timestamp should reach the observer over the WebSocket.
  await page.route(activityReads, (route) => route.abort());

  const partnerContext = await browser.newContext({ baseURL });
  try {
    const partnerPage = await partnerContext.newPage();
    await login(partnerPage, partnerEmail);
    await expect(avatar).toHaveAccessibleName("パートナー、オンライン", { timeout: 10_000 });
    await expect(avatar).toHaveClass(/ring-success/);

    await avatar.tap();
    await expect(page.getByText("オンライン", { exact: true })).toBeVisible();

    const settingsHeartbeat = partnerPage.waitForResponse((response) =>
      response.url().endsWith("/rpc/record_member_activity") && response.ok()
    );
    await partnerPage.getByRole("button", { name: "設定", exact: true }).click();
    await expect(partnerPage.getByRole("heading", { name: "設定", exact: true })).toBeVisible();
    await settingsHeartbeat;
  } finally {
    await partnerContext.close();
  }

  await page.unroute(activityReads);
  await page.reload();
  await expect(avatar).toHaveAccessibleName("パートナー、オンライン");
  await page.clock.fastForward(125_000);
  await expect(avatar).toHaveAccessibleName("パートナー、最終アクセス 2分前");
  await expect(avatar).not.toHaveClass(/ring-success/);
  await avatar.tap();
  await expect(page.getByText("最終アクセス 2分前", { exact: true })).toBeVisible();
});
