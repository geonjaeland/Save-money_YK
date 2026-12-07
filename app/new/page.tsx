import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { todayKST } from "@/lib/format";
import TransactionForm from "./transaction-form";

export default async function NewTransactionPage() {
  const { supabase, householdId } = await requireHousehold();

  const [{ data: categories }, { data: accounts }] = await Promise.all([
    supabase.from("categories").select("id, name, type, color").eq("household_id", householdId).order("sort_order"),
    supabase.from("accounts").select("id, name, type").eq("household_id", householdId).is("archived_at", null).order("created_at"),
  ]);

  return (
    <>
      <div className="row">
        <h1>내역 추가</h1>
        <Link href="/" className="muted">닫기</Link>
      </div>
      {(accounts ?? []).length === 0 ? (
        <p className="card muted">
          결제수단이 없어요. <Link href="/accounts">결제수단 화면</Link>에서 먼저 추가해 주세요.
        </p>
      ) : (
        <TransactionForm categories={categories ?? []} accounts={accounts ?? []} today={todayKST()} />
      )}
    </>
  );
}
