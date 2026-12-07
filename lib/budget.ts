import type { SupabaseClient } from "@supabase/supabase-js";

export type BudgetInfo = {
  month: string | null;           // 실제로 적용된 예산의 달 (YYYY-MM-01). 없으면 null
  total: number | null;           // 전체 예산
  byCategory: Map<string, number>; // 카테고리별 예산
};

// 그 달의 예산을 불러옵니다. 그 달에 정해 둔 예산이 없으면 가장 최근 달의 예산을 이어서 씁니다.
export async function loadBudgets(
  supabase: SupabaseClient,
  householdId: string,
  monthStart: string
): Promise<BudgetInfo> {
  const { data: latest } = await supabase
    .from("budgets")
    .select("month")
    .eq("household_id", householdId)
    .lte("month", monthStart)
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();

  const empty: BudgetInfo = { month: null, total: null, byCategory: new Map() };
  if (!latest) return empty;

  const { data } = await supabase
    .from("budgets")
    .select("category_id, amount")
    .eq("household_id", householdId)
    .eq("month", latest.month);

  const info: BudgetInfo = { month: latest.month as string, total: null, byCategory: new Map() };
  for (const b of data ?? []) {
    if (b.category_id) info.byCategory.set(b.category_id as string, Number(b.amount));
    else info.total = Number(b.amount);
  }
  return info;
}
