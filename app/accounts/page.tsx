// 결제수단 관리: 잔액 보기, 계좌 간 금액 이동, 추가, 삭제(숨김), 되살리기
import { requireHousehold } from "@/lib/household";
import { won, todayKST } from "@/lib/format";
import Nav from "@/app/nav";
import AddAccountForm from "./add-account-form";
import TransferForm from "./transfer-form";
import { DeleteAccountButton, RestoreAccountButton, RenameAccountButton } from "./account-buttons";

type AccountRow = {
  id: string;
  name: string;
  type: "cash" | "bank" | "card";
  owner_id: string | null;
  balance: number;
  archived_at: string | null;
};

const TYPE_LABEL: Record<AccountRow["type"], string> = { cash: "현금", bank: "은행", card: "카드" };

export default async function AccountsPage() {
  const { supabase, householdId, members } = await requireHousehold();

  const { data } = await supabase
    .from("account_balances")
    .select("id, name, type, owner_id, balance, archived_at")
    .eq("household_id", householdId)
    .order("created_at");

  const all = (data ?? []) as AccountRow[];
  const active = all.filter((a) => !a.archived_at);
  const archived = all.filter((a) => a.archived_at);
  const nicknameOf = new Map(members.map((m) => [m.user_id, m.nickname]));

  const assets = active.filter((a) => a.type !== "card").reduce((s, a) => s + a.balance, 0);
  const cardDue = active.filter((a) => a.type === "card").reduce((s, a) => s + Math.max(0, -a.balance), 0);

  return (
    <>
      <Nav current="accounts" />

      <div className="card summary" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div><span className="muted">현금·통장</span><strong>{won(assets)}</strong></div>
        <div><span className="muted">카드 결제 예정</span><strong className="expense">{won(cardDue)}</strong></div>
        <div><span className="muted">순자산</span><strong>{won(assets - cardDue)}</strong></div>
      </div>

      <h2>결제수단</h2>
      <div className="card">
        {active.length === 0 && <p className="muted">결제수단이 없어요. 아래에서 추가해 주세요.</p>}
        {active.map((a) => (
          <div key={a.id} className="tx row">
            <div>
              <div>
                <span className={`badge badge-${a.type}`}>{TYPE_LABEL[a.type]}</span>
                {a.name}
              </div>
              <div className="muted">{a.owner_id ? nicknameOf.get(a.owner_id) ?? "알 수 없음" : "공용"}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              {a.type === "card" ? (
                <strong className={a.balance < 0 ? "expense" : ""}>
                  {a.balance < 0 ? `결제 예정 ${won(-a.balance)}` : won(a.balance)}
                </strong>
              ) : (
                <strong className={a.balance < 0 ? "expense" : ""}>{won(a.balance)}</strong>
              )}
              <div>
                <RenameAccountButton id={a.id} name={a.name} />
                <DeleteAccountButton id={a.id} name={a.name} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <h2>금액 이동</h2>
      <TransferForm accounts={active.map(({ id, name, type }) => ({ id, name, type }))} today={todayKST()} />

      <h2>결제수단 추가</h2>
      <AddAccountForm members={members.map(({ user_id, nickname }) => ({ user_id, nickname }))} />

      {archived.length > 0 && (
        <>
          <h2>숨긴 결제수단</h2>
          <div className="card">
            {archived.map((a) => (
              <div key={a.id} className="tx row">
                <span className="muted">
                  {TYPE_LABEL[a.type]} · {a.name} · {won(a.balance)}
                </span>
                <RestoreAccountButton id={a.id} />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
