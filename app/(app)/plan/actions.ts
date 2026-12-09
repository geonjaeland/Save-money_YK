"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireHousehold } from "@/lib/household";
import { UUID } from "@/lib/data";

export type PlanState = { error?: string };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

// 계획 항목 저장 (id 가 있으면 수정)
export async function savePlan(_prev: PlanState, fd: FormData): Promise<PlanState> {
  const { supabase, householdId, members } = await requireHousehold();
  const id = String(fd.get("id") ?? "");
  const memberId = String(fd.get("member_id") ?? "");
  const name = text(fd, "name", 30);
  const amount = Number(String(fd.get("amount") ?? "").replace(/[^0-9]/g, ""));
  const payDay = String(fd.get("pay_day") ?? "");
  const start = String(fd.get("start_month") ?? "");
  const end = fd.get("forever") === "on" ? "" : String(fd.get("end_month") ?? "");

  if (id && !UUID.test(id)) return { error: "잘못된 요청이에요." };
  if (!name) return { error: "항목 이름을 입력해 주세요." };
  if (memberId && !members.some((m) => m.user_id === memberId)) return { error: "누가 낼지 다시 선택해 주세요." };
  if (!Number.isSafeInteger(amount)) return { error: "금액을 확인해 주세요." };
  if (!MONTH.test(start)) return { error: "시작 월을 선택해 주세요." };
  if (end && !MONTH.test(end)) return { error: "끝나는 월을 확인해 주세요." };
  if (end && end < start) return { error: "끝나는 월이 시작 월보다 빨라요." };
  const day = payDay ? Number(payDay) : null;
  if (day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31)) return { error: "날짜를 확인해 주세요." };

  const row = {
    member_id: memberId || null,
    name,
    amount,
    bank: text(fd, "bank", 30) || null,
    account_number: text(fd, "account_number", 40) || null,
    holder: text(fd, "holder", 30) || null,
    pay_day: day,
    memo: text(fd, "memo", 200) || null,
    start_month: `${start}-01`,
    end_month: end ? `${end}-01` : null,
  };
  const { data, error } = id
    ? await supabase.from("plans").update(row).eq("id", id).eq("household_id", householdId).select("id").single()
    : await supabase.from("plans").insert({ ...row, household_id: householdId }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/plan");
  redirect(id ? `/plan/${data.id}` : "/plan");
}

export async function deletePlan(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: "잘못된 요청이에요." };
  const { supabase, householdId } = await requireHousehold();
  const { error } = await supabase.from("plans").delete().eq("id", id).eq("household_id", householdId);
  if (error) return { error: error.message };
  revalidatePath("/plan");
  redirect("/plan");
}
