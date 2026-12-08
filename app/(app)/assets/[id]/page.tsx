// 계좌·카드 상세: 잔액, 최근 내역, 수정, 삭제/숨김
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireHousehold } from "@/lib/household";
import { loadAssets, kindInfo, ddayLabel, daysUntil, HAS_MATURITY } from "@/lib/assets";
import { loadCategories } from "@/lib/categories";
import { loadAccountsLite, TX_COLUMNS, UUID, type Tx } from "@/lib/data";
import { won, todayKST } from "@/lib/format";
import PageHeader from "@/components/page-header";
import TxList from "@/components/tx-list";
import CardMonthly from "@/components/card-monthly";
import { cardMonthly } from "@/lib/card";
import AccountForm from "../account-form";
import { DeleteAccountButton } from "../account-buttons";

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { supabase, householdId, members } = await requireHousehold();
  const [{ groups, accounts, majorOfGroup, groupById }, tree, lite, { data: recent }] = await Promise.all([
    loadAssets(supabase, householdId),
    loadCategories(supabase, householdId),
    loadAccountsLite(supabase, householdId),
    supabase.from("transactions").select(TX_COLUMNS).eq("household_id", householdId)
      .or(`account_id.eq.${id},to_account_id.eq.${id}`)
      .order("date", { ascending: false }).order("created_at", { ascending: false }).limit(10),
  ]);
  const a = accounts.find((x) => x.id === id);
  if (!a) notFound();
  const thisMonth = todayKST().slice(0, 7);
  const card = a.type === "card" ? await cardMonthly(supabase, householdId, [a.id], thisMonth, 12) : null;

  const k = kindInfo(a.type);
  const group = a.group_id ? groupById.get(a.group_id) : undefined;
  const major = majorOfGroup(a.group_id);
  const path = [major?.name, group && group.id !== major?.id ? group.name : null].filter(Boolean).join(" › ") || k.label;

  return (
    <div className="narrow">
      <PageHeader title={a.name} sub={`${k.icon} ${path}${a.archived_at ? " · 숨김" : ""}`} back="/assets" backLabel="자산" />

      <div className="card hero section">
        <div className="label">현재 잔액</div>
        <div className={`big${a.balance < 0 ? " expense" : ""}`}>{won(a.balance)}</div>
        <div className="muted">시작 잔액 {won(a.initial_balance)}</div>
        {a.maturity_date && (
          <div className={`muted${!a.archived_at && daysUntil(a.maturity_date, todayKST()) <= 0 ? " due" : ""}`}>
            만기 {a.maturity_date}{!a.archived_at && ` · ${ddayLabel(a.maturity_date, todayKST())}`}
          </div>
        )}
        {a.note && <div className="note-box">📝 {a.note}</div>}
        {!a.archived_at && a.type === "card" && (
          <Link href={`/assets/${a.id}/pay`} className="btn" style={{ marginTop: 10 }}>💳 대금결제</Link>
        )}
        {!a.archived_at && a.type !== "card" && (
          <div className="btn-row" style={{ marginTop: 4 }}>
            <Link href={`/assets/transfer?from=${a.id}`} className="btn secondary">보내기</Link>
            <Link href={`/assets/transfer?to=${a.id}`} className="btn secondary">받기</Link>
          </div>
        )}
        {!a.archived_at && HAS_MATURITY.includes(a.type) && a.balance >= 0 && (
          <Link href={`/assets/${a.id}/mature`} className={`btn${a.maturity_date && daysUntil(a.maturity_date, todayKST()) <= 0 ? "" : " secondary"}`} style={{ marginTop: 10 }}>
            🔔 만기 처리하기
          </Link>
        )}
      </div>

      {card && <CardMonthly cardId={a.id} months={[...card.byCard.get(a.id)!.values()]} thisMonth={thisMonth} />}

      <div className="section">
        <div className="section-title"><span>최근 내역</span><Link href={`/history?month=${todayKST().slice(0, 7)}&acc=${a.id}`}>월별로 보기</Link></div>
        <TxList
          txs={(recent ?? []) as Tx[]}
          tree={tree}
          accountName={new Map(lite.map((x) => [x.id, x.name]))}
          memberName={new Map(members.map((m) => [m.user_id, m.nickname]))}
          groupByDay={false}
        />
      </div>

      <div className="section-title" style={{ marginTop: 8 }}><span>정보 수정</span></div>
      <AccountForm
        groups={groups}
        members={members}
        initial={{ id: a.id, name: a.name, group_id: a.group_id, type: a.type, owner_id: a.owner_id, initial_balance: a.initial_balance, note: a.note, maturity_date: a.maturity_date }}
      />
      <DeleteAccountButton id={a.id} name={a.name} archived={!!a.archived_at} />
    </div>
  );
}
