"use server";

import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/lib/household";

export type ActionState = { error?: string; ok?: string; at?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const toInt = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/[^0-9]/g, ""));

function refresh() {
  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/new");
}

// 결제수단 추가
export async function addAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, householdId, members } = await requireHousehold();

  const name = String(fd.get("name") ?? "").trim();
  const type = String(fd.get("type") ?? "");
  const ownerId = String(fd.get("owner_id") ?? "");
  const initial = toInt(fd.get("initial_balance"));

  if (!name) return { error: "이름을 입력해 주세요." };
  if (!["cash", "bank", "card"].includes(type)) return { error: "종류를 선택해 주세요." };
  if (ownerId && !members.some((m) => m.user_id === ownerId)) return { error: "사용자를 다시 선택해 주세요." };

  const { error } = await supabase.from("accounts").insert({
    household_id: householdId,
    name,
    type,
    owner_id: ownerId || null,
    initial_balance: initial || 0,
  });
  if (error) return { error: error.message };

  refresh();
  return { ok: `'${name}'을(를) 추가했어요.`, at: Date.now() };
}

// 결제수단 삭제: 내역이 없으면 완전히 삭제, 있으면 숨김 처리(기록 보존)
export async function deleteAccount(id: string): Promise<{ message: string }> {
  if (!UUID.test(id)) return { message: "잘못된 요청이에요." };
  const { supabase, householdId } = await requireHousehold();

  const { count, error: countError } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("household_id", householdId)
    .or(`account_id.eq.${id},to_account_id.eq.${id}`);
  if (countError) return { message: countError.message };

  if (!count) {
    const { error } = await supabase.from("accounts").delete().eq("id", id).eq("household_id", householdId);
    if (error) return { message: error.message };
    refresh();
    return { message: "삭제했어요." };
  }

  const { error } = await supabase
    .from("accounts")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("household_id", householdId);
  if (error) return { message: error.message };
  refresh();
  return { message: `내역이 ${count}건 있어서 기록은 남기고 목록에서 숨겼어요. 아래 '숨긴 결제수단'에서 되살릴 수 있어요.` };
}

// 숨긴 결제수단 되살리기
export async function restoreAccount(id: string): Promise<void> {
  if (!UUID.test(id)) return;
  const { supabase, householdId } = await requireHousehold();
  await supabase.from("accounts").update({ archived_at: null }).eq("id", id).eq("household_id", householdId);
  refresh();
}

// 결제수단 이름 바꾸기
export async function renameAccount(id: string, name: string): Promise<{ error?: string }> {
  const trimmed = name.trim().slice(0, 30);
  if (!UUID.test(id)) return { error: "잘못된 요청이에요." };
  if (!trimmed) return { error: "이름을 입력해 주세요." };
  const { supabase, householdId } = await requireHousehold();
  const { error } = await supabase.from("accounts").update({ name: trimmed }).eq("id", id).eq("household_id", householdId);
  if (error) return { error: error.message };
  refresh();
  return {};
}

// 계좌 간 금액 이동 (이체)
export async function transferMoney(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, householdId } = await requireHousehold();

  const from = String(fd.get("from") ?? "");
  const to = String(fd.get("to") ?? "");
  const amount = toInt(fd.get("amount"));
  const date = String(fd.get("date") ?? "");
  const memo = String(fd.get("memo") ?? "").trim();

  if (!UUID.test(from) || !UUID.test(to)) return { error: "보내는 계좌와 받는 계좌를 선택해 주세요." };
  if (from === to) return { error: "서로 다른 계좌를 선택해 주세요." };
  if (!amount) return { error: "금액을 입력해 주세요." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "날짜를 확인해 주세요." };

  // 두 계좌 모두 우리 가구의 사용 중인 결제수단인지 확인
  const { data: found } = await supabase
    .from("accounts")
    .select("id, name")
    .eq("household_id", householdId)
    .is("archived_at", null)
    .in("id", [from, to]);
  if (!found || found.length !== 2) return { error: "계좌를 다시 선택해 주세요." };

  const { error } = await supabase.from("transactions").insert({
    household_id: householdId,
    type: "transfer",
    amount,
    date,
    account_id: from,
    to_account_id: to,
    memo: memo || null,
  });
  if (error) return { error: error.message };

  const nameOf = (id: string) => found.find((a) => a.id === id)?.name;
  refresh();
  return { ok: `${nameOf(from)} → ${nameOf(to)} ${amount.toLocaleString("ko-KR")}원 이동했어요.`, at: Date.now() };
}
