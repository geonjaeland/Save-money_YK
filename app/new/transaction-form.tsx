"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { saveTransaction, deleteTransaction, type FormState } from "./actions";
import { commaDigits } from "@/lib/format";

type Category = { id: string; name: string; type: string; color: string };
type Account = { id: string; name: string; type: string };
type TxType = "expense" | "income" | "transfer";

// 수정할 때 채워 넣을 기존 내역
export type InitialTx = {
  id: string;
  type: TxType;
  amount: number;
  date: string;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  memo: string | null;
};

const LAST_ACCOUNT_KEY = "lastAccountId";

export default function TransactionForm({
  categories,
  accounts,
  today,
  initial,
}: {
  categories: Category[];
  accounts: Account[];
  today: string;
  initial?: InitialTx;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(saveTransaction, {});
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState("");
  const [type, setType] = useState<TxType>(initial?.type ?? "expense");
  const [amount, setAmount] = useState(initial ? initial.amount.toLocaleString("ko-KR") : "");
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? "");
  const [accountId, setAccountId] = useState(initial?.account_id ?? accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(initial?.to_account_id ?? "");

  // 새로 입력할 때만: 마지막에 쓴 결제수단 기억하기
  useEffect(() => {
    if (initial) return;
    try {
      const saved = localStorage.getItem(LAST_ACCOUNT_KEY);
      if (saved && accounts.some((a) => a.id === saved)) setAccountId(saved);
    } catch {}
  }, [accounts, initial]);

  const visibleCategories = categories.filter((c) => c.type === type);

  return (
    <form
      className="card"
      action={(fd) => {
        if (!initial) {
          try { localStorage.setItem(LAST_ACCOUNT_KEY, accountId); } catch {}
        }
        formAction(fd);
      }}
    >
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="category_id" value={categoryId} />

      <div className="segmented">
        {([["expense", "지출"], ["income", "수입"], ["transfer", "이체"]] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={type === value ? "active" : ""}
            onClick={() => {
              if (value !== type) setCategoryId("");
              setType(value);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <label htmlFor="amount">금액</label>
      <input
        id="amount"
        name="amount"
        className="amount-input"
        inputMode="numeric"
        placeholder="0"
        autoFocus={!initial}
        value={amount}
        onChange={(e) => setAmount(commaDigits(e.target.value))}
      />

      {type !== "transfer" && (
        <>
          <label>카테고리</label>
          <div className="chips">
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={categoryId === c.id ? "active" : ""}
                onClick={() => setCategoryId(categoryId === c.id ? "" : c.id)}
              >
                <span className="dot" style={{ background: c.color }} />
                {c.name}
              </button>
            ))}
          </div>
        </>
      )}

      <label htmlFor="account_id">{type === "transfer" ? "보내는 계좌" : "결제수단"}</label>
      <select
        id="account_id"
        name="account_id"
        value={accountId}
        onChange={(e) => {
          setAccountId(e.target.value);
          if (e.target.value === toAccountId) setToAccountId("");
        }}
      >
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>

      {type === "transfer" && (
        <>
          <label htmlFor="to_account_id">받는 계좌</label>
          <select id="to_account_id" name="to_account_id" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
            <option value="" disabled>선택</option>
            {accounts.filter((a) => a.id !== accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </>
      )}

      <label htmlFor="date">날짜</label>
      <input id="date" name="date" type="date" defaultValue={initial?.date ?? today} required />

      <label htmlFor="memo">메모 (선택)</label>
      <input id="memo" name="memo" placeholder="예: 이마트 장보기" defaultValue={initial?.memo ?? ""} maxLength={200} />

      {state.error && <p className="error">{state.error}</p>}
      {deleteError && <p className="error">{deleteError}</p>}
      <button type="submit" disabled={pending || deleting}>{pending ? "저장 중…" : initial ? "수정 저장" : "저장"}</button>

      {initial && (
        <button
          type="button"
          className="danger"
          disabled={pending || deleting}
          onClick={() => {
            if (!confirm("이 내역을 삭제할까요?")) return;
            setDeleteError("");
            startDelete(async () => {
              const res = await deleteTransaction(initial.id, initial.date.slice(0, 7));
              if (res?.error) setDeleteError(res.error);
            });
          }}
        >
          {deleting ? "삭제 중…" : "삭제"}
        </button>
      )}
    </form>
  );
}
