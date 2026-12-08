"use client";

// 로그인 후 가구가 없을 때: 새 가계부 만들기 또는 가족의 초대 코드로 참여하기
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [householdName, setHouseholdName] = useState("우리집");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function run(fn: "create_household" | "join_household") {
    setError("");
    if (!nickname.trim()) return setError("가족 안에서 쓸 이름을 입력해 주세요.");
    const supabase = createClient();
    const args =
      fn === "create_household"
        ? { p_name: householdName.trim() || "우리집", p_nickname: nickname.trim() }
        : { p_code: code, p_nickname: nickname.trim() };
    const { error } = await supabase.rpc(fn, args);
    if (error) return setError(error.message);
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="public-main">
      <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 30, margin: "8px 4px 20px" }}>가계부 시작하기</h1>

      <div className="card section">
        <label className="label" htmlFor="nickname" style={{ marginTop: 0 }}>가족 안에서 쓸 내 이름</label>
        <input id="nickname" className="input" placeholder="예: 엄마, 아빠, 민수" value={nickname} onChange={(e) => setNickname(e.target.value)} />
      </div>

      <div className="card section">
        <strong>가족 가계부에 참여하기</strong>
        <label className="label" htmlFor="code">초대 코드 (8자리)</label>
        <input id="code" className="input" value={code} onChange={(e) => setCode(e.target.value.trim())} />
        <button className="btn" onClick={() => run("join_household")}>참여하기</button>
      </div>

      <div className="card section">
        <strong>새 가계부 만들기</strong>
        <label className="label" htmlFor="hname">가계부 이름</label>
        <input id="hname" className="input" value={householdName} onChange={(e) => setHouseholdName(e.target.value)} />
        <button className="btn secondary" onClick={() => run("create_household")}>만들기</button>
      </div>

      {error && <p className="error">{error}</p>}
    </main>
  );
}
