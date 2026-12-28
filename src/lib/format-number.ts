// 表示専用。タスク名や履歴の照合キーには桁区切りを含めない。
const numberFormat = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 20 });

export function formatNumber(value: number) {
  return numberFormat.format(value);
}
