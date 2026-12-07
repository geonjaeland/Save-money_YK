"use client";

import { useActionState, useEffect, useState } from "react";
import { transferMoney, type ActionState } from "./actions";

type Account = { id: string; name: string; type: string };

export default function TransferForm({ accounts, today }: { accounts: Account[]; today: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(transferMoney, {});
  const [from, setFrom] = useState(accounts.find((a) => a.type !== "card")?.id ?? accounts[0]?.id ?? "");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  // 이동에 성공하면 금액/메모 비우기
  useEffect(() => {
    if (state.ok) {
      setAmount("");
      setMemo("");
    }
  }, [state.at, state.ok]);

  if (accounts.length < 2) {
    return <p className="card muted">금액을 옮기려면 결제수단이 2개 이상 있어야 해요.</p>;
  }

  const toIsCard = accounts.find((a) => a.id === to)?.type === "card";

  return (
    <form className="card" action={formAction}>
      <div className="transfer-grid">
        <div>
          <label htmlFor="tr-from">보내는 곳</label>
          <select id="tr-from" name="from" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value === to) setTo(""); }}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <button
          type="button"
          className="swap"
          aria-label="보내는 곳과 받는 곳 바꾸기"
          onClick={() => { if (to) { setFrom(to); setTo(from); } }}
        >
          ⇄
        </button>
        <div>
          <label htmlFor="tr-to">받는 곳</label>
          <select id="tr-to" name="to" value={to} onChange={(e) => setTo(e.target.value)} required>
            <option value="" disabled>선택</option>
            {accounts.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      </div>

      <label htmlFor="tr-amount">금액</label>
      <input
        id="tr-amount"
        name="amount"
        className="amount-input"
        inputMode="numeric"
        placeholder="0"
        value={amount}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, "");
          setAmount(digits ? Number(digits).toLocaleString("ko-KR") : "");
        }}
      />

      <label htmlFor="tr-date">날짜</label>
      <input id="tr-date" name="date" type="date" defaultValue={today} required />

      <label htmlFor="tr-memo">메모 (선택)</label>
      <input
        id="tr-memo"
        name="memo"
        placeholder={toIsCard ? "예: 12월 카드값" : "예: 비상금 통장으로"}
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
      />

      {toIsCard && <p className="muted">카드값 납부는 이체로 기록하면 지출이 두 번 잡히지 않아요.</p>}
      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="success">{state.ok}</p>}
      <button type="submit" disabled={pending}>{pending ? "이동 중…" : "이동하기"}</button>
    </form>
  );
}
