"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateHouseholdName, updateNickname, addCategory, updateCategory, deleteCategory } from "./actions";

// 이름 한 줄 수정 (가계부 이름, 내 이름)
export function NameForm({
  id,
  label,
  initial,
  kind,
}: {
  id: string;
  label: string;
  initial: string;
  kind: "household" | "nickname";
}) {
  const [value, setValue] = useState(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, startTransition] = useTransition();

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
      <label htmlFor={id}>{label}</label>
      <div className="inline-form">
        <input id={id} value={value} maxLength={kind === "household" ? 30 : 20} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" disabled={pending || !value.trim() || value.trim() === initial}>{pending ? "…" : "저장"}</button>
      </div>
      {msg.error && <p className="error">{msg.error}</p>}
      {msg.ok && <p className="success">{msg.ok}</p>}
    </form>
  );
}

export function CopyInviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="row">
      <strong style={{ fontSize: 22, letterSpacing: 2 }}>{code}</strong>
      <button
        type="button"
        className="secondary"
        style={{ width: "auto", margin: 0, padding: "8px 14px" }}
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

type Cat = { id: string; name: string; type: string; color: string };

export function CategoryRow({ cat }: { cat: Cat }) {
  const [name, setName] = useState(cat.name);
  const [color, setColor] = useState(cat.color);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const changed = name.trim() !== cat.name || color !== cat.color;

  return (
    <div className="tx">
      <div className="inline-form">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label={`${cat.name} 색`} />
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} aria-label="카테고리 이름" />
        {changed ? (
          <button
            type="button"
            disabled={pending || !name.trim()}
            onClick={() => startTransition(async () => {
              const res = await updateCategory(cat.id, name, color);
              setError(res.error ?? "");
            })}
          >
            저장
          </button>
        ) : (
          <button
            type="button"
            className="danger"
            disabled={pending}
            onClick={() => {
              if (!confirm(`'${cat.name}' 카테고리를 삭제할까요?\n\n이 카테고리로 기록한 내역은 '미분류'로 바뀌고, 이 카테고리의 예산도 지워져요.`)) return;
              startTransition(async () => {
                const res = await deleteCategory(cat.id);
                setError(res.error ?? "");
              });
            }}
          >
            삭제
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

export function AddCategoryForm({ type }: { type: "income" | "expense" }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(type === "expense" ? "#f59e0b" : "#22c55e");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="tx"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await addCategory(type, name, color);
          if (res.error) setError(res.error);
          else { setError(""); setName(""); }
        });
      }}
    >
      <div className="inline-form">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="새 카테고리 색" />
        <input value={name} maxLength={20} placeholder="새 카테고리" onChange={(e) => setName(e.target.value)} aria-label="새 카테고리 이름" />
        <button type="submit" disabled={pending || !name.trim()}>{pending ? "…" : "추가"}</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className="secondary"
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
