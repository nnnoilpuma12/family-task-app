import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 320, height: 844 } });

test("タスク入力と定番品のアイコンが狭い画面でも操作できる", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("メールアドレス").fill("test@example.com");
  await page.getByLabel("パスワード").fill("password");
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByRole("tab", { name: "買い物" })).toBeVisible();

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
