import { expect, test, type Page } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 320, height: 844 } });

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill("test@example.com");
  await page.getByLabel("パスワード").fill("password");
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByRole("tab", { name: "買い物" })).toHaveAttribute("aria-selected", "true");
}

test("タスク入力と定番品のアイコンが狭い画面でも操作できる", async ({ page }) => {
  await login(page);

  await page.getByRole("button", { name: "タスクを追加", exact: true }).tap();
  const create = page.getByRole("dialog", { name: "タスクを追加" });
  await create.getByLabel("タスク名", { exact: true }).fill("a".repeat(255));
  await create.getByRole("button", { name: "明日" }).tap();
  await expect(create.getByLabel("期限", { exact: true })).not.toHaveValue("");
  await create.getByRole("button", { name: "期限を解除" }).press("Enter");
  await expect(create.getByLabel("期限", { exact: true })).toHaveValue("");
  expect(await create.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(create).toBeHidden();

  await page.getByRole("button", { name: "定番品", exact: true }).tap();
  await page.getByRole("button", { name: /^(最初の)?定番品を追加$/ }).click();
  const form = page.getByRole("dialog", { name: "定番品を追加", exact: true });
  await form.getByRole("button", { name: "アイコンを選択" }).tap();
  const milk = form.getByRole("button", { name: "🥛", exact: true });
  await expect(milk).toBeVisible();
  for (const width of [320, 375, 390, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => milk.evaluate((button) => {
      const grid = button.parentElement;
      if (!grid || grid.scrollWidth > grid.clientWidth) return false;
      const boxes = [...grid.querySelectorAll("button")].map((el) => el.getBoundingClientRect());
      return boxes.every((r, i) => r.width >= 40 && r.height >= 40 &&
        boxes.slice(i + 1).every((b) =>
          b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top
        )
      );
    }), { message: `${width}px で全アイコンが40px以上かつ重なりなし` }).toBe(true);
  }
  await milk.click();
  await expect(form.getByRole("button", { name: "アイコンを選択" })).toHaveText("🥛");
});

test("再提案の保存失敗から再試行し、「開く」で追加先へ移動する", async ({ page }) => {
  // テスト用世帯のカテゴリはそのまま使い、履歴と書き込み結果だけを固定する。
  const title = "再提案テストの牛乳";
  await page.route("**/rest/v1/rpc/get_recurring_recommendations*", (route) =>
    route.fulfill({ json: [{
      latest_title: title, normalized_title: title, latest_category_id: null,
      latest_memo: null, median_interval_days: 7, days_since_last: 8,
      completion_count: 4, last_completed_at: "2026-08-01T00:00:00Z",
    }] })
  );
  let writes = 0;
  await page.route("**/rest/v1/tasks?*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    if (writes === 1) return route.fulfill({ status: 400, json: { message: "test failure" } });
    const now = new Date().toISOString();
    return route.fulfill({ json: {
      ...route.request().postDataJSON(), is_done: false, sort_order: 0,
      completed_at: null, created_at: now, updated_at: now, due_date: null, url: null,
    } });
  });
  await login(page);
  await page.getByText(/完了履歴からの提案/).click();
  const add = page.getByRole("button", { name: "料理に追加" });
  const choose = page.getByRole("button", { name: "料理", exact: true });
  await choose.click();
  await add.click();
  await expect(page.getByText("タスクの追加に失敗しました")).toBeVisible();
  await expect(page.getByRole("button", { name: "開く", exact: true })).toHaveCount(0);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  // 楽観的更新で一度候補が消えても、失敗後は再度選択できる。
  await choose.click();
  await add.press("Enter");
  await expect(page.getByText("「料理」に追加しました")).toBeVisible();
  await expect(page.getByRole("tab", { name: "買い物" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "開く", exact: true }).click();
  await expect(page.getByRole("tab", { name: "料理" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: `「${title}」の詳細を開く` })).toBeVisible();
  expect(writes).toBe(2);

  await page.getByRole("button", { name: `「${title}」の詳細を開く` }).press("Enter");
  const detail = page.getByRole("dialog", { name: "タスク詳細" });
  const url = `https://example.com/${"a".repeat(500)}`;
  await detail.getByLabel("URL（任意）").fill(url);
  await expect(detail.getByRole("link", { name: "リンクを新しいタブで開く" })).toHaveAttribute("href", url);
  expect(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("長い家族名とメンバー6人でホームや設定が横にはみ出さない", async ({ page }) => {
  const name = "A".repeat(50);
  const nickname = "B".repeat(30);
  await page.route("**/rest/v1/households?*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...await response.json(), name } });
  });
  await page.route("**/rest/v1/profiles?*", async (route) => {
    if (!new URL(route.request().url()).searchParams.has("household_id")) return route.continue();
    const response = await route.fetch();
    const [member] = await response.json();
    const members = Array.from({ length: 6 }, (_, index) => ({
      ...member, id: index === 0 ? member.id : `member-${index}`, nickname,
    }));
    await route.fulfill({ response, json: members });
  });

  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await login(page);
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`^${nickname}`) })).toHaveCount(6);
  expect(await fits()).toBe(true);
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.getByLabel("家族の名前")).toHaveValue(name);
  await page.getByLabel("ニックネーム").fill(nickname);
  await expect(page.getByText(nickname, { exact: true })).toHaveCount(6);
  expect(await fits()).toBe(true);
});
