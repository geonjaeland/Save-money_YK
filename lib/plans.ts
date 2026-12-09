// 계획: 가족 구성원별로 매달 내야 하는 돈
import type { SupabaseClient } from "@supabase/supabase-js";

export type Plan = {
  id: string;
  member_id: string | null; // null = 공동
  name: string;
  amount: number;
  bank: string | null;
  account_number: string | null;
  holder: string | null;
  pay_day: number | null;
  memo: string | null;
  start_month: string; // YYYY-MM-01
  end_month: string | null;
  sort_order: number;
};

export const PLAN_COLUMNS = "id, member_id, name, amount, bank, account_number, holder, pay_day, memo, start_month, end_month, sort_order";

export async function loadPlans(supabase: SupabaseClient, householdId: string) {
  const { data } = await supabase.from("plans").select(PLAN_COLUMNS).eq("household_id", householdId)
    .order("sort_order").order("created_at");
  return (data ?? []) as Plan[];
}

// 이번 달(YYYY-MM) 기준 상태
export function planStatus(p: Plan, month: string): "active" | "upcoming" | "ended" {
  const m = `${month}-01`;
  if (p.start_month > m) return "upcoming";
  if (p.end_month && p.end_month < m) return "ended";
  return "active";
}

// 끝나는 달까지 남은 개월 수 (이번 달 포함)
export function monthsLeft(p: Plan, month: string) {
  if (!p.end_month) return null;
  const [y1, m1] = month.split("-").map(Number);
  const [y2, m2] = p.end_month.slice(0, 7).split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) + 1;
}

export function periodLabel(p: Plan, month: string) {
  const start = p.start_month.slice(0, 7);
  if (!p.end_month) return `${start}부터 계속`;
  const left = monthsLeft(p, month);
  const end = p.end_month.slice(0, 7);
  return left !== null && left > 0 && p.start_month <= `${month}-01` ? `${end}까지 · ${left}개월 남음` : `${start} ~ ${end}`;
}
