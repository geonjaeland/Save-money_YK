// 구글 드라이브 올리기 (서버 전용)
//   권한은 drive.file — 이 앱이 만든 파일만 볼 수 있고, 드라이브의 다른 파일은 볼 수 없음
import type { BackupFile } from "@/lib/backup";

export const DRIVE_TOKEN = "gdrive_token"; // httpOnly 쿠키 "<사용자 id>.<구글 토큰>"
const FOLDER = "가계부 백업";
const FOLDER_MIME = "application/vnd.google-apps.folder";

export class DriveError extends Error {
  constructor(message: string, readonly reconnect = false) { super(message); }
}

async function google<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store", headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  if (res.ok) return res.json() as Promise<T>;
  const text = await res.text();
  console.error("[drive]", res.status, text.slice(0, 500));
  if (res.status === 401) throw new DriveError("구글 연결이 끝났어요. 다시 연결해 주세요.", true);
  if (/accessNotConfigured|SERVICE_DISABLED/.test(text)) throw new DriveError("구글 클라우드에서 Google Drive API 가 꺼져 있어요. 켠 뒤 다시 해 주세요.");
  if (/storageQuotaExceeded/.test(text)) throw new DriveError("구글 드라이브 저장 공간이 부족해요.");
  if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(text)) throw new DriveError("드라이브 권한이 허용되지 않았어요. 다시 연결하면서 드라이브 항목을 체크해 주세요.", true);
  throw new DriveError(`구글 드라이브에 올리지 못했어요. (오류 ${res.status})`);
}

async function backupFolder(token: string) {
  const q = `name = '${FOLDER}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const { files } = await google<{ files: { id: string }[] }>(token, `https://www.googleapis.com/drive/v3/files?fields=files(id)&pageSize=1&q=${encodeURIComponent(q)}`);
  if (files[0]) return files[0].id;
  const made = await google<{ id: string }>(token, "https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_MIME }),
  });
  return made.id;
}

export async function uploadToDrive(token: string, files: BackupFile[]) {
  const folder = await backupFolder(token);
  for (const f of files) {
    const boundary = `backup-${crypto.randomUUID()}`;
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: f.name, parents: [folder] })}\r\n--${boundary}\r\nContent-Type: ${f.mime}\r\n\r\n`),
      f.body,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    await google(token, "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
      method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: new Uint8Array(body),
    });
  }
  return { names: files.map((f) => f.name), folderUrl: `https://drive.google.com/drive/folders/${folder}` };
}
