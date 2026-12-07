"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage("이메일 또는 비밀번호를 확인해 주세요.");
      else {
        router.replace("/");
        router.refresh();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        // 003_family_only.sql 의 가입 제한에 걸리면 Supabase 는 "Database error saving new user" 를 돌려줍니다
        setMessage(
          /database error|signup_not_allowed/i.test(error.message)
            ? "가족으로 등록된 이메일만 가입할 수 있어요. 가계부 관리자에게 이메일 등록을 부탁해 주세요."
            : /signups? not allowed/i.test(error.message)
              ? "지금은 새로 가입할 수 없어요."
              : error.message
        );
      } else if (!data.session) setMessage("확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.");
      else {
        router.replace("/onboarding");
        router.refresh();
      }
    }
    setLoading(false);
  }

  return (
    <>
      <h1>Save money_YK</h1>
      <form className="card" onSubmit={onSubmit}>
        <label htmlFor="email">이메일</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">비밀번호 (6자 이상)</label>
        <input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        {message && <p className="error">{message}</p>}
        <button type="submit" disabled={loading}>{mode === "login" ? "로그인" : "회원가입"}</button>
        <button type="button" className="secondary" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
          {mode === "login" ? "처음이에요 (회원가입)" : "이미 계정이 있어요 (로그인)"}
        </button>
      </form>
    </>
  );
}
