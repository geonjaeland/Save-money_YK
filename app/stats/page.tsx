// 통계: 카테고리별 지출 도넛, 예산 진행률, 사람별 지출, 예산 설정
import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { won, pickMonth, monthRange, monthLabel } from "@/lib/format";
import { loadBudgets } from "@/lib/budget";
import Nav from "@/app/nav";
import RealtimeRefresh from "@/app/realtime";
import BudgetForm from "./budget-form";

type Row = { type: string; amount: number; created_by: string; category_id: string | null };
type Cat = { id: string; name: string; type: string; color: string };

const UNCATEGORIZED = { id: "", name: "미분류", type: "expense", color: "#cbd5e1" };

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: monthParam } = await searchParams;
  const month = pickMonth(monthParam);
  const { start, end, prev, next } = monthRange(month);

  const { supabase, householdId, members } = await requireHousehold();

  const [{ data: txData }, { data: catData }, budget] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, created_by, category_id")
      .eq("household_id", householdId)
      .in("type", ["income", "expense"])
      .gte("date", start)
      .lt("date", end),
    supabase.from("categories").select("id, name, type, color").eq("household_id", householdId).order("sort_order"),
    loadBudgets(supabase, householdId, start),
  ]);

  const txs = (txData ?? []) as Row[];
  const cats = (catData ?? []) as Cat[];
  const catOf = new Map(cats.map((c) => [c.id, c]));
  const expenses = txs.filter((t) => t.type === "expense");
  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);

  // 카테고리별 합계 (지출 큰 순)
  const sumByCat = new Map<string, number>();
  for (const t of expenses) {
    const key = t.category_id && catOf.has(t.category_id) ? t.category_id : "";
    sumByCat.set(key, (sumByCat.get(key) ?? 0) + t.amount);
  }
  const catRows = [...sumByCat.entries()]
    .map(([id, amount]) => ({ cat: id ? catOf.get(id)! : UNCATEGORIZED, amount }))
    .sort((a, b) => b.amount - a.amount);

  // 예산은 있지만 아직 안 쓴 카테고리도 보여주기
  for (const [id] of budget.byCategory) {
    if (!sumByCat.has(id) && catOf.has(id)) catRows.push({ cat: catOf.get(id)!, amount: 0 });
  }

  // 도넛 차트: conic-gradient
  let acc = 0;
  const stops = catRows
    .filter((r) => r.amount > 0)
    .map((r) => {
      const from = (acc / totalExpense) * 100;
      acc += r.amount;
      const to = (acc / totalExpense) * 100;
      return `${r.cat.color} ${from}% ${to}%`;
    });
  const donutBg = stops.length ? `conic-gradient(${stops.join(", ")})` : "#e5e7eb";

  // 사람별 지출
  const byPerson = new Map<string, number>();
  for (const t of expenses) byPerson.set(t.created_by, (byPerson.get(t.created_by) ?? 0) + t.amount);
  const nicknameOf = new Map(members.map((m) => [m.user_id, m.nickname]));
  const personRows = [...byPerson.entries()].sort((a, b) => b[1] - a[1]);

  const budgetFromOtherMonth = budget.month && budget.month.slice(0, 7) !== month;
  const expenseCats = cats.filter((c) => c.type === "expense");

  return (
    <>
      <Nav current="stats" />

      <div className="card">
        <div className="month-nav">
          <Link href={`/stats?month=${prev}`} aria-label="이전 달">‹</Link>
          <span>{monthLabel(month)}</span>
          <Link href={`/stats?month=${next}`} aria-label="다음 달">›</Link>
        </div>

        <div className="donut" style={{ background: donutBg }}>
          <div className="donut-center">
            <span className="muted">지출</span>
            <strong className="expense">{won(totalExpense)}</strong>
          </div>
        </div>

        <div className="summary">
          <div><span className="muted">수입</span><strong className="income">{won(income)}</strong></div>
          <div><span className="muted">지출</span><strong className="expense">{won(totalExpense)}</strong></div>
          <div>
            <span className="muted">예산 대비</span>
            <strong className={budget.total && totalExpense > budget.total ? "expense" : ""}>
              {budget.total ? `${Math.round((totalExpense / budget.total) * 100)}%` : "-"}
            </strong>
          </div>
        </div>
        {budget.total !== null && budget.total > 0 && (
          <div className={`bar${totalExpense > budget.total ? " over" : ""}`} style={{ marginTop: 12 }}>
            <span style={{ width: `${Math.min(100, (totalExpense / budget.total) * 100)}%` }} />
          </div>
        )}
      </div>

      <h2>카테고리별 지출</h2>
      <div className="card">
        {catRows.length === 0 && <p className="muted">이 달의 지출이 없어요.</p>}
        {catRows.map(({ cat, amount }) => {
          const limit = cat.id ? budget.byCategory.get(cat.id) : undefined;
          const pct = totalExpense ? Math.round((amount / totalExpense) * 100) : 0;
          return (
            <div key={cat.id || "none"} className="tx">
              <div className="row">
                <span>
                  <span className="dot" style={{ background: cat.color }} />
                  {cat.name} <span className="muted">{pct}%</span>
                </span>
                <strong>{won(amount)}</strong>
              </div>
              {limit !== undefined && (
                <>
                  <div className={`bar${amount > limit ? " over" : ""}`}>
                    <span style={{ width: `${Math.min(100, (amount / limit) * 100)}%` }} />
                  </div>
                  <div className={`muted${amount > limit ? " expense" : ""}`} style={{ textAlign: "right", marginTop: 4 }}>
                    예산 {won(limit)} · {amount > limit ? `${won(amount - limit)} 초과` : `${won(limit - amount)} 남음`}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {members.length > 1 && (
        <>
          <h2>사람별 지출</h2>
          <div className="card">
            {personRows.length === 0 && <p className="muted">이 달의 지출이 없어요.</p>}
            {personRows.map(([userId, amount]) => (
              <div key={userId} className="tx">
                <div className="row">
                  <span>{nicknameOf.get(userId) ?? "알 수 없음"}</span>
                  <strong>{won(amount)}</strong>
                </div>
                <div className="bar"><span style={{ width: `${(amount / totalExpense) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>{monthLabel(month)} 예산</h2>
      {budgetFromOtherMonth && (
        <p className="muted">지금은 {monthLabel(budget.month!.slice(0, 7))} 예산이 이어서 적용 중이에요. 저장하면 이 달 예산이 따로 생겨요.</p>
      )}
      <BudgetForm
        key={`${month}-${budget.month ?? "none"}`}
        month={month}
        categories={expenseCats.map(({ id, name, color }) => ({ id, name, color }))}
        total={budget.total}
        byCategory={Object.fromEntries(budget.byCategory)}
      />

      <RealtimeRefresh householdId={householdId} />
    </>
  );
}
