"use client";

import { useEffect, useState } from "react";
import { getQuickDate } from "@/lib/date";

// 一覧ごとにタイマーを1本だけ持ち、日付をまたいだ時と復帰時に更新する。
export function useLocalDay() {
  const [day, setDay] = useState(() => getQuickDate(0));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const now = new Date();
      setDay(getQuickDate(0, now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight.getTime() - now.getTime());
    };
    timer = setTimeout(refresh, 0);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return day;
}
