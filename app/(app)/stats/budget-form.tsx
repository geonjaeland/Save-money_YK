"use client";

import { useActionState, useState } from "react";
import { saveBudgets, type BudgetState } from "./actions";
import { commaDigits } from "@/lib/format";

type Cat = { id: string; name: string; color: string; icon: string };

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
    <form action={formAction}>
      <input type="hidden" name="month" value={month} />
      <div className="form-list">
        <div className="field">
          <label htmlFor="b-total"><strong>전체 예산</strong></label>
          <input id="b-total" name="total" inputMode="numeric" placeholder="0" value={values.total} onChange={(e) => set("total", e.target.value)} />
        </div>
        {categories.map((c) => (
          <div className="field" key={c.id}>
            <label htmlFor={`b-${c.id}`} style={{ width: 140 }}>{c.icon} {c.name}</label>
            <input id={`b-${c.id}`} name={`cat_${c.id}`} inputMode="numeric" placeholder="0" value={values[`cat_${c.id}`] ?? ""} onChange={(e) => set(`cat_${c.id}`, e.target.value)} />
          </div>
        ))}
      </div>
      <p className="section-foot">
        {catSum > 0 && <>대분류 예산 합계 {catSum.toLocaleString("ko-KR")}원 · </>}
        비워 두면 예산 없음. 다음 달에 따로 정하지 않으면 이 예산이 이어서 적용돼요.
      </p>
      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="success">{state.ok}</p>}
      <button type="submit" className="btn" disabled={pending}>{pending ? "저장 중…" : "예산 저장"}</button>
    </form>
  );
}
