import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { RecommendationCard } from "@/components/recommendation/recommendation-card";

const category = {
  id: "shop", name: "買い物", color: "#eab308", household_id: "h", sort_order: 0,
  created_at: "", updated_at: "", icon: null,
};
const rec = {
  normalized_title: "牛乳", latest_title: "牛乳", latest_category_id: "shop", latest_memo: null,
  median_interval_days: 7, days_since_last: 8, completion_count: 4, last_completed_at: "",
};

it("前回の追加先を明記してカテゴリIDを渡す", async () => {
  const user = userEvent.setup();
  const onAccept = vi.fn();
  render(<RecommendationCard recommendation={rec} categories={[category]} onAccept={onAccept} onDismiss={vi.fn()} />);
  expect(screen.getByText(/追加先\s*買い物/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "買い物に追加" }));
  expect(onAccept).toHaveBeenCalledWith(rec, category.id);
});

it("前回のカテゴリがなければ選択するまで登録できない", async () => {
  const user = userEvent.setup();
  const onAccept = vi.fn();
  const missing = { ...rec, latest_category_id: "removed" };
  render(<RecommendationCard recommendation={missing} categories={[category]} onAccept={onAccept} onDismiss={vi.fn()} />);
  expect(screen.getByRole("button", { name: "タスクに追加" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "買い物" }));
  await user.click(screen.getByRole("button", { name: "買い物に追加" }));
  expect(onAccept).toHaveBeenCalledWith(missing, category.id);
});
