"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateHouseholdName, updateNickname } from "./actions";

// 이름 한 줄 수정 (가계부 이름, 내 이름)
export function NameForm({ id, label, initial, kind }: { id: string; label: string; initial: string; kind: "household" | "nickname" }) {
  const [value, setValue] = useState(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, startTransition] = useTransition();
  const changed = value.trim() && value.trim() !== initial;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = kind === "household" ? await updateHouseholdName(value) : await updateNickname(value);
          setMsg(res.error ? { error: res.error } : { ok: "저장했어요." });
        });
      }}
    >
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input id={id} value={value} maxLength={kind === "household" ? 30 : 20} onChange={(e) => { setValue(e.target.value); setMsg({}); }} />
        {changed && <button type="submit" className="text-btn" style={{ fontWeight: 800 }} disabled={pending}>{pending ? "…" : "저장"}</button>}
        {msg.ok && !changed && <span className="success" style={{ margin: 0 }}>✓</span>}
      </div>
      {msg.error && <p className="error" style={{ padding: "0 16px 10px" }}>{msg.error}</p>}
    </form>
  );
}

export function CopyInviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="cell">
      <span className="cell-main"><span className="num" style={{ fontSize: 24, letterSpacing: 3 }}>{code}</span></span>
      <button
        type="button"
        className="btn sm secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            prompt("아래 코드를 복사해 주세요.", code);
          }
        }}
      >
        {copied ? "복사됨" : "복사"}
      </button>
    </div>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className="cell danger"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await createClient().auth.signOut();
        router.replace("/login?manual=1"); // 로그아웃 직후엔 구글 자동 로그인 안 함
        router.refresh();
      }}
    >
      {pending ? "로그아웃 중…" : "로그아웃"}
    </button>
  );
}
