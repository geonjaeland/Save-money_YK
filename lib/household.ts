import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Member = { user_id: string; nickname: string; role: string };

// 현재 로그인한 사용자의 가구 정보를 가져옵니다. 가구가 없으면 온보딩으로 보냅니다.
export async function requireHousehold() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id, nickname, households(name, invite_code)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) redirect("/onboarding");

  const household = membership.households as unknown as { name: string; invite_code: string };

  const { data: members } = await supabase
    .from("household_members")
    .select("user_id, nickname, role")
    .eq("household_id", membership.household_id);

  return {
    supabase,
    user,
    householdId: membership.household_id as string,
    householdName: household.name,
    inviteCode: household.invite_code,
    myNickname: membership.nickname as string,
    members: (members ?? []) as Member[],
  };
}
