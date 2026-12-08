// 신용카드 월별 사용액 목록 (매월 1일 ~ 말일 기준)
import Link from "next/link";
import type { CardMonth } from "@/lib/card";
import { won, monthLabel } from "@/lib/format";

export default function CardMonthly({ cardId, months, thisMonth }: { cardId: string; months: CardMonth[]; thisMonth: string }) {
  const max = Math.max(1, ...months.map((m) => m.billed));
  const shown = months.filter((m, i) => i === 0 || m.spent || m.refund || m.paid);
  const total = months.reduce((s, m) => s + m.billed, 0);
  const used = months.filter((m) => m.billed > 0);

  return (
    <section className="section">
      <div className="section-title">
        <span>월별 사용액 (매월 1일~말일)</span>
        <span>최근 {months.length}개월 평균 {won(used.length ? Math.round(total / used.length) : 0)}</span>
      </div>
      <div className="list">
        {shown.map((m) => (
          <Link key={m.month} href={`/history?month=${m.month}&acc=${cardId}`} className="cell">
            <span className="cell-main">
              <div className="cell-title">
                {monthLabel(m.month)}
                {m.month === thisMonth && <span className="badge" style={{ marginLeft: 6 }}>사용 중</span>}
              </div>
              <div className="bar"><span style={{ width: `${Math.max(0, (m.billed / max) * 100)}%` }} /></div>
              <div className="cell-sub">
                {m.count}건
                {m.refund > 0 && ` · 환불 ${won(m.refund)}`}
                {m.paid > 0 && ` · 이 달 납부 ${won(m.paid)}`}
              </div>
            </span>
            <span className="cell-value expense">{won(m.billed)}</span>
          </Link>
        ))}
      </div>
      <p className="section-foot">
        한 달 동안 이 카드로 쓴 금액(환불 뺀 금액)이 다음 달에 청구돼요. ‘납부’는 다른 계좌에서 이 카드로 이체한 카드값이에요.
      </p>
    </section>
  );
}
