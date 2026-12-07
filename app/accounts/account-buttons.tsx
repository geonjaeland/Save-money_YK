"use client";

import { useTransition } from "react";
import { deleteAccount, restoreAccount, renameAccount } from "./actions";

export function RenameAccountButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="text-button"
      disabled={pending}
      onClick={() => {
        const next = prompt("새 이름을 입력해 주세요.", name);
        if (next === null || next.trim() === "" || next.trim() === name) return;
        startTransition(async () => {
          const { error } = await renameAccount(id, next);
          if (error) alert(error);
        });
      }}
    >
      {pending ? "…" : "이름 변경"}
    </button>
  );
}

export function DeleteAccountButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className="text-button danger"
      disabled={pending}
      onClick={() => {
        const ok = confirm(
          `'${name}'을(를) 삭제할까요?\n\n이 결제수단으로 기록한 내역이 있으면 기록은 그대로 두고 목록에서만 숨깁니다.`
        );
        if (!ok) return;
        startTransition(async () => {
          const { message } = await deleteAccount(id);
          alert(message);
        });
      }}
    >
      {pending ? "삭제 중…" : "삭제"}
    </button>
  );
}

export function RestoreAccountButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="text-button"
      disabled={pending}
      onClick={() => startTransition(() => restoreAccount(id))}
    >
      {pending ? "…" : "되살리기"}
    </button>
  );
}
