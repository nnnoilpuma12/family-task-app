import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StapleItemCard } from "@/components/staple/staple-item-card";
import type { Category, StapleItem } from "@/types";

const common = { household_id: "h", created_at: "", updated_at: "", sort_order: 0, icon: null };
const category: Category = { ...common, id: "shop", name: "買い物", color: "#eab308" };
const item: StapleItem = {
  ...common, id: "milk", name: "牛乳", default_quantity: 1, default_unit: "本",
  created_by: null, category_id: "shop", use_count: 1234, last_used_at: null, note: null,
};

function setup(isEditMode = false) {
  const onAddToTask = vi.fn();
  const onLongPress = vi.fn();
  render(<StapleItemCard item={item} categories={[category]} isEditMode={isEditMode}
    onAddToTask={onAddToTask} onLongPress={onLongPress} onDelete={vi.fn()} />);
  return { onAddToTask, onLongPress };
}

describe("定番品の操作", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("クリック・Enter・Spaceはそれぞれ一度だけ追加する", async () => {
    const user = userEvent.setup();
    const { onAddToTask, onLongPress } = setup();
    const add = screen.getByRole("button", { name: "牛乳1本を買い物に追加" });
    expect(screen.getByText("1,234回")).toBeInTheDocument();
    await user.click(add);
    expect(onAddToTask).toHaveBeenCalledTimes(1);
    await user.keyboard("{Enter} ");
    expect(onAddToTask).toHaveBeenCalledTimes(3);
    await user.click(screen.getByRole("button", { name: /数量・メモを変更/ }));
    expect(onLongPress).toHaveBeenCalledOnce();
    expect(onAddToTask).toHaveBeenCalledTimes(3);
  });

  it("長押し後のクリックと移動後のクリックを追加扱いにしない", () => {
    vi.useFakeTimers();
    const { onAddToTask, onLongPress } = setup();
    const add = screen.getByRole("button", { name: "牛乳1本を買い物に追加" });
    const pointer = { isPrimary: true, button: 0, clientX: 0, clientY: 0 };
    fireEvent.pointerDown(add, pointer);
    act(() => { vi.advanceTimersByTime(510); });
    fireEvent.pointerUp(add, pointer);
    fireEvent.click(add, { detail: 1 });
    expect(onLongPress).toHaveBeenCalledOnce();
    fireEvent.pointerDown(add, pointer);
    fireEvent.pointerMove(add, { ...pointer, clientY: 30 });
    fireEvent.pointerUp(add, pointer);
    fireEvent.click(add, { detail: 1 });
    expect(onAddToTask).not.toHaveBeenCalled();
    fireEvent.pointerDown(add, pointer);
    fireEvent.pointerUp(add, pointer);
    fireEvent.click(add, { detail: 1 });
    expect(onAddToTask).toHaveBeenCalledOnce();
  });

  it("編集モードでは名前と処理が編集に切り替わる", async () => {
    const user = userEvent.setup();
    const { onAddToTask, onLongPress } = setup(true);
    await user.click(screen.getByRole("button", { name: "牛乳を編集" }));
    expect(onLongPress).toHaveBeenCalledWith(item);
    expect(onAddToTask).not.toHaveBeenCalled();
  });
});
