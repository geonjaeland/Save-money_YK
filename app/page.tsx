// 홈: 월 이동, 이번 달 수입/지출/합계, 날짜별 내역 (누가 썼는지 표시)
import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { won, pickMonth, monthRange, dayLabel, monthLabel } from "@/lib/format";
import { loadBudgets } from "@/lib/budget";
import Nav from "@/app/nav";
import RealtimeRefresh from "@/app/realtime";

type Tx = {
  id: string;
  date: string;
  type: "income" | "expense" | "transfer";
  amount: number;
  memo: string | null;
  created_by: string;
  category: { name: string; color: string } | null;
  account: { name: string } | null;
  to_account: { name: string } | null;
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month: monthParam } = await searchParams;
  const month = pickMonth(monthParam);
  const { start, end, prev, next } = monthRange(month);

  const { supabase, householdId, householdName, inviteCode, members } = await requireHousehold();

  const [{ data }, budget] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        "id, date, type, amount, memo, created_by, category:categories(name, color), account:accounts!transactions_account_id_fkey(name), to_account:accounts!transactions_to_account_id_fkey(name)"
      )
      .eq("household_id", householdId)
      .gte("date", start)
      .lt("date", end)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    loadBudgets(supabase, householdId, start),
  ]);

  const txs = (data ?? []) as unknown as Tx[];
  const nicknameOf = new Map(members.map((m) => [m.user_id, m.nickname]));

  // 이체는 수입/지출 합계에서 제외
  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  // 날짜별로 묶기
  const byDate = new Map<string, Tx[]>();
  for (const t of txs) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);

  return (
    <>
      <Nav current="home" />
      <div className="row">
        <h1>{householdName}</h1>
        <span className="muted">초대 코드 {inviteCode}</span>
      </div>

      <div className="card">
        <div className="month-nav">
          <Link href={`/?month=${prev}`} aria-label="이전 달">‹</Link>
          <span>{monthLabel(month)}</span>
          <Link href={`/?month=${next}`} aria-label="다음 달">›</Link>
        </div>
        <div className="summary" style={{ marginTop: 16 }}>
          <div><span className="muted">수입</span><strong className="income">{won(income)}</strong></div>
          <div><span className="muted">지출</span><strong className="expense">{won(expense)}</strong></div>
          <div><span className="muted">합계</span><strong>{won(income - expense)}</strong></div>
        </div>
        {budget.total !== null && budget.total > 0 && (
          <Link href={`/stats?month=${month}`} style={{ display: "block", marginTop: 14, color: "inherit", textDecoration: "none" }}>
            <div className="row muted">
              <span>예산 {won(budget.total)}</span>
              <span className={expense > budget.total ? "expense" : ""}>
                {expense > budget.total ? `${won(expense - budget.total)} 초과` : `${won(budget.total - expense)} 남음`}
              </span>
            </div>
            <div className={`bar${expense > budget.total ? " over" : ""}`}>
              <span style={{ width: `${Math.min(100, (expense / budget.total) * 100)}%` }} />
            </div>
          </Link>
        )}
      </div>

      {txs.length === 0 && <p className="muted" style={{ textAlign: "center" }}>이 달의 내역이 없어요. + 버튼으로 기록해 보세요.</p>}

      {[...byDate.entries()].map(([date, list]) => {
        const dayExpense = list.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
        return (
          <section key={date}>
            <h2 className="row">
              <span>{dayLabel(date)}</span>
              {dayExpense > 0 && <span className="expense">-{won(dayExpense)}</span>}
            </h2>
            <div className="card">
              {list.map((t) => (
                <Link key={t.id} href={`/tx/${t.id}`} className="tx row">
                  <div>
                    <div>
                      <span className="dot" style={{ background: t.category?.color ?? "#cbd5e1" }} />
                      {t.type === "transfer" ? "이체" : t.category?.name ?? "미분류"}
                      {t.memo && <span className="muted"> · {t.memo}</span>}
                    </div>
                    <div className="muted" style={{ marginLeft: 18 }}>
                      {t.type === "transfer" ? `${t.account?.name} → ${t.to_account?.name}` : t.account?.name}
                      {" · "}
                      {nicknameOf.get(t.created_by) ?? "알 수 없음"}
                    </div>
                  </div>
                  <strong className={t.type === "income" ? "income" : t.type === "expense" ? "expense" : ""}>
                    {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                    {won(t.amount)}
                  </strong>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      <Link href="/new" className="fab" aria-label="내역 추가">+</Link>
      <RealtimeRefresh householdId={householdId} />
    </>
  );
}
