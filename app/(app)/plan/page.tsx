// 계획: 가족 구성원별로 매달 내야 하는 돈 — 맨 위 분류별·사람별 비율 막대, 사람별 항목, 예정·끝난 계획
import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { won, shortWon, todayKST } from "@/lib/format";
import { pastelAt, soft } from "@/lib/colors";
import { loadPlans, loadPlanCategories, planStatus, periodLabel, type Plan } from "@/lib/plans";
import PageHeader from "@/components/page-header";
import { IconPlus, IconChevronRight, IconFolder } from "@/components/icons";

const pct = (v: number, total: number) => (total ? Math.round((v / total) * 100) : 0);

export default async function PlanPage() {
  const { supabase, householdId, members } = await requireHousehold();
  const [plans, tree] = await Promise.all([loadPlans(supabase, householdId), loadPlanCategories(supabase, householdId)]);
  const month = todayKST().slice(0, 7);

  const active = plans.filter((p) => planStatus(p, month) === "active");
  const upcoming = plans.filter((p) => planStatus(p, month) === "upcoming");
  const ended = plans.filter((p) => planStatus(p, month) === "ended");
  const total = active.reduce((s, p) => s + p.amount, 0);

  // 분류(대분류)별 합계 — 막대 순서는 분류 순서, 미분류는 맨 뒤
  const cats = [
    ...tree.majors.map((m) => ({ key: m.id, name: `${m.icon} ${m.name}`.trim(), color: soft(m.color, 55) })),
    { key: "", name: "미분류", color: "rgba(160, 167, 184, 0.35)" },
  ].map((c) => ({ ...c, sum: active.filter((p) => (tree.majorOf(p.category_id)?.id ?? "") === c.key).reduce((s, p) => s + p.amount, 0) }))
    .filter((c) => c.sum > 0);

  // 사람별 묶음 (구성원 순서 → 공동)
  const people = [
    ...members.map((m) => ({ key: m.user_id, name: m.nickname })),
    { key: "", name: "공동" },
  ].map((who, i) => {
    const list = active.filter((p) => (p.member_id ?? "") === who.key);
    return { ...who, color: pastelAt(i), list, sum: list.reduce((s, p) => s + p.amount, 0) };
  }).filter((x) => x.list.length > 0);

  const item = (p: Plan, base: number, color?: string) => (
    <Link key={p.id} href={`/plan/${p.id}`} className="cell">
      <span className="cell-main">
        <div className="cell-title">{p.name}{base > 0 && <span className="muted" style={{ marginLeft: 6, fontSize: 13 }}>{pct(p.amount, base)}%</span>}</div>
        <div className="cell-sub">
          {[tree.label(p.category_id), p.pay_day ? (p.pay_day === 31 ? "매달 말일" : `매달 ${p.pay_day}일`) : "", periodLabel(p, month), p.bank ? `${p.bank} ${p.account_number ?? ""}`.trim() : ""].filter(Boolean).join(" · ")}
        </div>
        {color && base > 0 && <div className="bar"><span style={{ width: `${(p.amount / base) * 100}%`, background: color }} /></div>}
      </span>
      <span className="cell-value">{won(p.amount)}</span>
      <IconChevronRight className="chev" />
    </Link>
  );

  return (
    <>
      <PageHeader title="계획" sub="가족이 매달 내야 하는 돈">
        <Link href="/plan/categories" className="icon-btn" aria-label="계획 분류 편집" title="계획 분류 편집"><IconFolder /></Link>
        <Link href="/plan/new" className="icon-btn" aria-label="계획 추가" title="계획 추가"><IconPlus /></Link>
      </PageHeader>

      <div className="card hero section">
        <div className="label">이번 달 내야 할 돈</div>
        <div className="big">{won(total)}</div>
        {total > 0 ? (
          <>
            <div className="plan-bar" role="img" aria-label={cats.map((c) => `${c.name} ${pct(c.sum, total)}%`).join(", ")}>
              {cats.map((c) => (
                <span key={c.key || "none"} style={{ width: `${(c.sum / total) * 100}%`, background: c.color }}>
                  {pct(c.sum, total) >= 8 && `${pct(c.sum, total)}%`}
                </span>
              ))}
            </div>
            <div className="legend" style={{ marginTop: 10, flexWrap: "wrap" }}>
              {cats.map((c) => (
                <span key={c.key || "none"}><i className="dot" style={{ background: c.color }} />{c.name} {shortWon(c.sum)} · {pct(c.sum, total)}%</span>
              ))}
            </div>
            {people.length > 1 && (
              <>
                <div className="label" style={{ marginTop: 14 }}>사람별</div>
                <div className="plan-bar sm" role="img" aria-label={people.map((x) => `${x.name} ${pct(x.sum, total)}%`).join(", ")}>
                  {people.map((x) => (
                    <span key={x.key || "shared"} style={{ width: `${(x.sum / total) * 100}%`, background: x.color }}>
                      {pct(x.sum, total) >= 10 && `${x.name} ${pct(x.sum, total)}%`}
                    </span>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="muted" style={{ marginTop: 6 }}>오른쪽 위 ＋ 를 눌러 첫 계획을 만들어 보세요.</div>
        )}
      </div>

      <div className="grid grid-2">
        {people.map((x) => (
          <section key={x.key || "shared"} className="section">
            <div className="section-title"><span><i className="dot" style={{ background: x.color, marginRight: 6 }} />{x.name} · 월 {won(x.sum)} ({pct(x.sum, total)}%)</span></div>
            <div className="list">{x.list.map((p) => item(p, x.sum, x.color))}</div>
          </section>
        ))}
      </div>

      {upcoming.length > 0 && (
        <section className="section">
          <div className="section-title"><span>예정된 계획</span></div>
          <div className="list">{upcoming.map((p) => item(p, 0))}</div>
        </section>
      )}
      {ended.length > 0 && (
        <details className="section">
          <summary className="section-title" style={{ cursor: "pointer" }}><span>끝난 계획 {ended.length}개</span></summary>
          <div className="list">{ended.map((p) => item(p, 0))}</div>
        </details>
      )}

      <Link href="/plan/new" className="btn secondary" style={{ marginTop: 8 }}>+ 계획 추가</Link>
    </>
  );
}
