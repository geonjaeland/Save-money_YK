"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { csvName, jsonName, zipName } from "@/lib/backup-names";

const RESUME_KEY = "driveBackup"; // 구글 연결을 다녀온 뒤 이어서 올릴 내용
type Payload = { format: string; from: string; to: string; type: string };
type DriveState = { busy?: string; error?: string; done?: { names: string[]; folderUrl: string } };

export default function ExportForm({ today, email }: { today: string; email: string }) {
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [type, setType] = useState("");
  const [csv, setCsv] = useState(true);
  const [json, setJson] = useState(true);
  const [drive, setDrive] = useState<DriveState>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const resumed = useRef(false);

  const format = csv && json ? "both" : csv ? "csv" : json ? "json" : "";
  const badPeriod = !from || !to || to < from;
  const payload: Payload = { format, from, to, type };
  const problem = !format ? "CSV 와 JSON 중 하나 이상 골라 주세요." : csv && badPeriod ? "CSV 기간을 확인해 주세요." : "";

  async function connect(p: Payload) {
    setDrive({ busy: "구글로 이동하는 중…" });
    sessionStorage.setItem(RESUME_KEY, JSON.stringify(p));
    document.cookie = `drive_connect=1; path=/; max-age=600; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${location.origin}/auth/callback`,
        scopes: "https://www.googleapis.com/auth/drive.file",
        queryParams: email ? { login_hint: email } : undefined,
      },
    });
    if (error) setDrive({ error: error.message });
  }

  async function upload(p: Payload, mayConnect: boolean) {
    setDrive({ busy: "드라이브에 올리는 중…" });
    try {
      const res = await fetch("/api/backup/drive", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
      if (res.redirected) return setDrive({ error: "로그인이 끝났어요. 다시 로그인해 주세요." });
      const r = await res.json();
      if (r.connect) return mayConnect ? connect(p) : setDrive({ error: "구글 드라이브에 연결하지 못했어요. 다시 해 주세요." });
      setDrive(r.error ? { error: r.error } : { done: r });
    } catch {
      setDrive({ error: "올리지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요." });
    }
  }

  // 구글 연결을 마치고 돌아왔을 때: 고른 내용 그대로 이어서 올리기
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const q = new URLSearchParams(location.search);
    const failed = q.get("drive_error");
    if (!failed && q.get("drive") !== "connected") return;
    history.replaceState(null, "", "/export");
    const saved = sessionStorage.getItem(RESUME_KEY);
    sessionStorage.removeItem(RESUME_KEY);
    dialog.current?.showModal();
    if (saved) {
      const p = JSON.parse(saved) as Payload;
      setFrom(p.from); setTo(p.to); setType(p.type);
      setCsv(p.format !== "json"); setJson(p.format !== "csv");
      if (!failed) void upload(p, false);
    }
    if (failed) setDrive({ error: `구글 드라이브에 연결하지 못했어요. (${failed})` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="section-title"><span>백업할 기간</span></div>
      <div className="form-list section">
        <div className="field">
          <label htmlFor="from">시작일</label>
          <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="to">종료일</label>
          <input id="to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="type">구분</label>
          <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">전체</option>
            <option value="expense">지출만</option>
            <option value="income">수입만</option>
            <option value="transfer">이체만</option>
          </select>
        </div>
      </div>
      <button type="button" className="btn" onClick={() => { setDrive({}); dialog.current?.showModal(); }}>백업하기</button>

      <dialog ref={dialog} className="sheet" aria-label="백업하기" onCancel={(e) => { if (drive.busy) e.preventDefault(); }}>
        <h2>백업하기</h2>
        <p className="muted" style={{ margin: "6px 0 0" }}>받을 파일을 골라 주세요. 둘 다 골라도 돼요.</p>
        <div className="form-list">
          <label className="field check">
            <span><strong>CSV</strong><small className="muted">{badPeriod ? "기간을 확인해 주세요" : `엑셀로 보는 내역 · ${from} ~ ${to}`}</small></span>
            <input type="checkbox" checked={csv} disabled={!!drive.busy} onChange={(e) => { setCsv(e.target.checked); setDrive({}); }} />
          </label>
          <label className="field check">
            <span><strong>JSON</strong><small className="muted">가계부 전체 보관용 · 모든 기간의 내역·자산·분류·반복·계획</small></span>
            <input type="checkbox" checked={json} disabled={!!drive.busy} onChange={(e) => { setJson(e.target.checked); setDrive({}); }} />
          </label>
        </div>
        {!problem && (
          <p className="muted" style={{ margin: "10px 2px 0", wordBreak: "break-all" }}>
            파일 이름<br />
            {format === "both" && <>{zipName(from, to)} (기기에 받을 때)<br /></>}
            {csv && <>{csvName(from, to)}<br /></>}
            {json && jsonName(today)}
          </p>
        )}
        {problem && <p className="error">{problem}</p>}
        {drive.error && <p className="error" role="alert">{drive.error}</p>}
        {drive.done && (
          <p className="success" role="status">
            ✓ 드라이브의 ‘가계부 백업’ 폴더에 {drive.done.names.length}개를 올렸어요.{" "}
            <a href={drive.done.folderUrl} target="_blank" rel="noreferrer">폴더 열기</a>
          </p>
        )}
        <div className="stack" style={{ gap: 0, marginTop: 8 }}>
          <button type="button" className="btn" disabled={!!problem || !!drive.busy} onClick={() => { location.href = `/api/export?${new URLSearchParams(payload)}`; }}>
            이 기기에 받기{format === "both" ? " (ZIP)" : ""}
          </button>
          <button type="button" className="btn secondary" disabled={!!problem || !!drive.busy} onClick={() => upload(payload, true)}>
            {drive.busy ?? "구글 드라이브에 올리기"}
          </button>
          <button type="button" className="text-btn" style={{ marginTop: 10 }} disabled={!!drive.busy} onClick={() => dialog.current?.close()}>닫기</button>
        </div>
      </dialog>
    </>
  );
}
