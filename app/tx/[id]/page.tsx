// 내역 수정/삭제 (홈에서 내역을 누르면 이 화면으로)
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireHousehold } from "@/lib/household";
import { todayKST } from "@/lib/format";
import TransactionForm, { type InitialTx } from "@/app/new/transaction-form";

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, householdId, members } = await requireHousehold();

  const { data: tx } = await supabase
    .from("transactions")
    .select("id, type, amount, date, account_id, to_account_id, category_id, memo, created_by, created_at")
    .eq("household_id", householdId)
    .eq("id", id)
    .maybeSingle();
  if (!tx) notFound();

  const [{ data: categories }, { data: accounts }] = await Promise.all([
    supabase.from("categories").select("id, name, type, color").eq("household_id", householdId).order("sort_order"),
    supabase.from("accounts").select("id, name, type, archived_at").eq("household_id", householdId).order("created_at"),
  ]);

  // 숨긴 결제수단은 빼되, 이 내역이 쓰고 있는 결제수단은 보여줌
  const usable = (accounts ?? []).filter(
    (a) => !a.archived_at || a.id === tx.account_id || a.id === tx.to_account_id
  ).map((a) => ({ id: a.id, name: a.archived_at ? `${a.name} (숨김)` : a.name, type: a.type }));

  const writer = members.find((m) => m.user_id === tx.created_by)?.nickname ?? "알 수 없음";
  const createdAt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(tx.created_at));

  return (
    <>
      <div className="row">
        <h1>내역 수정</h1>
        <Link href={`/?month=${tx.date.slice(0, 7)}`} className="muted">닫기</Link>
      </div>
      <p className="muted">{writer} 님이 {createdAt}에 기록</p>
      <TransactionForm
        categories={categories ?? []}
        accounts={usable}
        today={todayKST()}
        initial={tx as unknown as InitialTx}
      />
    </>
  );
}
