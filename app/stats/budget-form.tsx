"use client";

import { useActionState, useState } from "react";
import { saveBudgets, type BudgetState } from "./actions";
import { commaDigits } from "@/lib/format";

type Cat = { id: string; name: string; color: string };

export default function BudgetForm({
  month,
  categories,
  total,
  byCategory,
}: {
  month: string;
  categories: Cat[];
  total: number | null;
  byCategory: Record<string, number>;
}) {
  const [state, formAction, pending] = useActionState<BudgetState, FormData>(saveBudgets, {});
  const fmt = (n: number | null | undefined) => (n ? n.toLocaleString("ko-KR") : "");
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = { total: fmt(total) };
    for (const c of categories) v[`cat_${c.id}`] = fmt(byCategory[c.id]);
    return v;
  });

  const set = (key: string, raw: string) => setValues((prev) => ({ ...prev, [key]: commaDigits(raw) }));
  const catSum = categories.reduce((s, c) => s + Number((values[`cat_${c.id}`] ?? "").replace(/,/g, "") || 0), 0);

  return (
    <form className="card" action={formAction}>
      <input type="hidden" name="month" value={month} />
      <div className="budget-grid">
        <strong>전체 예산</strong>
        <input name="total" inputMode="numeric" placeholder="0" value={values.total} onChange={(e) => set("total", e.target.value)} />
        {categories.map((c) => (
          <Row key={c.id} cat={c} value={values[`cat_${c.id}`] ?? ""} onChange={(v) => set(`cat_${c.id}`, v)} />
        ))}
      </div>
      {catSum > 0 && <p className="muted">카테고리 예산 합계 {catSum.toLocaleString("ko-KR")}원</p>}
      <p className="muted">비워 두면 예산 없음. 다음 달에 따로 정하지 않으면 이 예산이 이어서 적용돼요.</p>
      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="success">{state.ok}</p>}
      <button type="submit" disabled={pending}>{pending ? "저장 중…" : "예산 저장"}</button>
    </form>
  );
}

function Row({ cat, value, onChange }: { cat: Cat; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <span><span className="dot" style={{ background: cat.color }} />{cat.name}</span>
      <input name={`cat_${cat.id}`} inputMode="numeric" placeholder="0" value={value} onChange={(e) => onChange(e.target.value)} />
    </>
  );
}
