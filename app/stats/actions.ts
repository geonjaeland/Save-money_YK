"use server";

import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/lib/household";

export type BudgetState = { error?: string; ok?: string; at?: number };

const toInt = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^0-9]/g, "")) || 0;

// 그 달의 예산 저장. 폼: month(YYYY-MM), total, cat_<카테고리id>
// budgets 의 unique(household_id, month, category_id) 는 category_id 가 null 이면 걸리지 않으므로
// 그 달 예산을 지우고 다시 넣는 방식으로 저장합니다.
export async function saveBudgets(_prev: BudgetState, fd: FormData): Promise<BudgetState> {
  const { supabase, householdId } = await requireHousehold();

  const month = String(fd.get("month") ?? "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { error: "달을 확인해 주세요." };
  const monthStart = `${month}-01`;

  const { data: cats } = await supabase
    .from("categories").select("id").eq("household_id", householdId).eq("type", "expense");

  const rows: { household_id: string; month: string; category_id: string | null; amount: number }[] = [];
  const total = toInt(fd.get("total"));
  if (total > 0) rows.push({ household_id: householdId, month: monthStart, category_id: null, amount: total });
  for (const c of cats ?? []) {
    const amount = toInt(fd.get(`cat_${c.id}`));
    if (amount > 0) rows.push({ household_id: householdId, month: monthStart, category_id: c.id, amount });
  }

  const { error: delError } = await supabase.from("budgets").delete().eq("household_id", householdId).eq("month", monthStart);
  if (delError) return { error: delError.message };
  if (rows.length) {
    const { error } = await supabase.from("budgets").insert(rows);
    if (error) return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/stats");
  return { ok: rows.length ? "예산을 저장했어요." : "이 달의 예산을 비웠어요.", at: Date.now() };
}
