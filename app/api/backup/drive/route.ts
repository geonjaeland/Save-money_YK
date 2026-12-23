// 백업 파일을 내 구글 드라이브의 '가계부 백업' 폴더에 올리기
//   connect: true 를 돌려주면 화면이 구글 연결(권한 허용)을 먼저 받음
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { backupHousehold, buildBackup, parseBackup } from "@/lib/backup";
import { DRIVE_TOKEN, DriveError, uploadToDrive } from "@/lib/drive";

export async function POST(request: NextRequest) {
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const req = parseBackup((k) => (typeof input?.[k] === "string" ? (input[k] as string) : ""));
  if (typeof req === "string") return NextResponse.json({ error: req }, { status: 400 });

  const supabase = await createClient();
  const who = await backupHousehold(supabase);
  if ("error" in who) return NextResponse.json({ error: who.error }, { status: who.status });

  // 다른 가족이 같은 기기에서 연결해 둔 드라이브에는 올리지 않음
  const saved = request.cookies.get(DRIVE_TOKEN)?.value ?? "";
  const token = saved.startsWith(`${who.uid}.`) ? saved.slice(who.uid.length + 1) : "";
  if (!token) return NextResponse.json({ connect: true }, { status: 409 });

  try {
    return NextResponse.json(await uploadToDrive(token, await buildBackup(supabase, who.hid, req)));
  } catch (e) {
    const res = NextResponse.json({ error: (e as Error).message }, { status: 502 });
    if (e instanceof DriveError && e.reconnect) res.cookies.set(DRIVE_TOKEN, "", { path: "/api/backup", maxAge: 0 });
    return res;
  }
}
