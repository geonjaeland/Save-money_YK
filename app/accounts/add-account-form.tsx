"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addAccount, type ActionState } from "./actions";

export default function AddAccountForm({ members }: { members: { user_id: string; nickname: string }[] }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(addAccount, {});
  const [type, setType] = useState("bank");
  const [initial, setInitial] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // 추가에 성공하면 입력칸 비우기
  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setInitial("");
      setType("bank");
    }
  }, [state.at, state.ok]);

  return (
    <form ref={formRef} className="card" action={formAction}>
      <label htmlFor="acc-type">종류</label>
      <select id="acc-type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="bank">은행 계좌</option>
        <option value="card">카드</option>
        <option value="cash">현금</option>
      </select>

      <label htmlFor="acc-name">이름</label>
      <input
        id="acc-name"
        name="name"
        required
        placeholder={type === "card" ? "예: 아빠 신한카드" : type === "bank" ? "예: 국민 생활비통장" : "예: 지갑"}
      />

      <label htmlFor="acc-owner">사용자</label>
      <select id="acc-owner" name="owner_id" defaultValue="">
        <option value="">공용</option>
        {members.map((m) => (
          <option key={m.user_id} value={m.user_id}>{m.nickname}</option>
        ))}
      </select>

      {type !== "card" && (
        <>
          <label htmlFor="acc-initial">현재 잔액</label>
          <input
            id="acc-initial"
            name="initial_balance"
            inputMode="numeric"
            placeholder="0"
            value={initial}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^0-9]/g, "");
              setInitial(digits ? Number(digits).toLocaleString("ko-KR") : "");
            }}
          />
        </>
      )}

      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="success">{state.ok}</p>}
      <button type="submit" disabled={pending}>{pending ? "추가 중…" : "추가"}</button>
    </form>
  );
}
