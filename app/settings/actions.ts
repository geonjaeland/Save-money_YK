"use server";

import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/lib/household";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLOR = /^#[0-9a-f]{6}$/i;

type Result = { error?: string };

function refreshAll() {
  revalidatePath("/", "layout");
}

// 가계부 이름 변경 (소유자만: RLS 에서도 막혀 있음)
export async function updateHouseholdName(name: string): Promise<Result> {
  const trimmed = name.trim().slice(0, 30);
  if (!trimmed) return { error: "이름을 입력해 주세요." };
  const { supabase, householdId, user, members } = await requireHousehold();
  if (members.find((m) => m.user_id === user.id)?.role !== "owner") return { error: "가계부를 만든 사람만 바꿀 수 있어요." };
  const { error } = await supabase.from("households").update({ name: trimmed }).eq("id", householdId);
  if (error) return { error: error.message };
  refreshAll();
  return {};
}

// 내 이름(닉네임) 변경
export async function updateNickname(nickname: string): Promise<Result> {
  const trimmed = nickname.trim().slice(0, 20);
  if (!trimmed) return { error: "이름을 입력해 주세요." };
  const { supabase, householdId, user } = await requireHousehold();
  const { error } = await supabase
    .from("household_members").update({ nickname: trimmed })
    .eq("household_id", householdId).eq("user_id", user.id);
  if (error) return { error: error.message };
  refreshAll();
  return {};
}

// 카테고리 추가
export async function addCategory(type: string, name: string, color: string): Promise<Result> {
  const trimmed = name.trim().slice(0, 20);
  if (!["income", "expense"].includes(type)) return { error: "종류를 선택해 주세요." };
  if (!trimmed) return { error: "이름을 입력해 주세요." };
  if (!COLOR.test(color)) return { error: "색을 다시 골라 주세요." };
  const { supabase, householdId } = await requireHousehold();

  // 같은 종류의 맨 뒤에 붙이기
  const { data: last } = await supabase
    .from("categories").select("sort_order").eq("household_id", householdId).eq("type", type)
    .order("sort_order", { ascending: false }).limit(1).maybeSingle();

  const { error } = await supabase.from("categories").insert({
    household_id: householdId, type, name: trimmed, color, sort_order: (last?.sort_order ?? 0) + 1,
  });
  if (error) return { error: error.message };
  refreshAll();
  return {};
}

// 카테고리 이름/색 변경
export async function updateCategory(id: string, name: string, color: string): Promise<Result> {
  const trimmed = name.trim().slice(0, 20);
  if (!UUID.test(id)) return { error: "잘못된 요청이에요." };
  if (!trimmed) return { error: "이름을 입력해 주세요." };
  if (!COLOR.test(color)) return { error: "색을 다시 골라 주세요." };
  const { supabase, householdId } = await requireHousehold();
  const { error } = await supabase.from("categories").update({ name: trimmed, color }).eq("id", id).eq("household_id", householdId);
  if (error) return { error: error.message };
  refreshAll();
  return {};
}

// 카테고리 삭제: 그 카테고리로 기록한 내역은 '미분류'가 되고, 그 카테고리 예산은 함께 지워집니다.
export async function deleteCategory(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: "잘못된 요청이에요." };
  const { supabase, householdId } = await requireHousehold();
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("household_id", householdId);
  if (error) return { error: error.message };
  refreshAll();
  return {};
}
