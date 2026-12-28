/** 期限は時刻を持たない。入力欄と同じローカル暦日で比較する。 */
export function getQuickDate(offsetDays: number, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + offsetDays);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function getDueDateInfo(value: string, today = getQuickDate(0)) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : getQuickDate(0, new Date(value));
  if (date === today) return { status: "today", label: "今日" } as const;
  const tomorrow = getQuickDate(1, new Date(`${today}T12:00:00`));
  if (date === tomorrow) return { status: "tomorrow", label: "明日" } as const;
  const [year, month, day] = date.split("-");
  const prefix = year === today.slice(0, 4) ? "" : `${year}/`;
  return {
    status: date < today ? "overdue" : "other",
    label: `${prefix}${Number(month)}/${Number(day)}`,
  } as const;
}

export function formatDueDate(value: string): string {
  return getDueDateInfo(value).label;
}
