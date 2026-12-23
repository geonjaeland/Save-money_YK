// 구글에서 돌아오는 곳
//   로그인: Supabase 가 준 code 를 로그인 세션(쿠키)으로 바꾼 뒤 홈으로
//   드라이브 연결(백업 화면에서 시작): 지금 로그인은 그대로 두고 구글 토큰만 받아 백업 화면으로
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DRIVE_TOKEN } from "@/lib/drive";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  // 가입 제한(003_family_only.sql)에 걸리면 Supabase 가 error_description 을 붙여 돌려보냅니다
  const reason = searchParams.get("error_description") ?? searchParams.get("error") ?? "로그인에 실패했어요.";
  const supabase = await createClient();

  if (request.cookies.get("drive_connect")) {
    const { data: auth } = await supabase.auth.getClaims();
    const uid = auth?.claims?.sub;
    if (uid) {
      const back = (query: string) => {
        const res = NextResponse.redirect(`${origin}/export?${query}`);
        res.cookies.set("drive_connect", "", { path: "/", maxAge: 0 });
        return res;
      };
      if (!code) return back(`drive_error=${encodeURIComponent(reason)}`);
      // 쿠키에 저장하지 않는 클라이언트: 다른 구글 계정을 골라도 앱 로그인이 바뀌지 않음
      const once = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, {
        cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
      });
      const { data, error } = await once.auth.exchangeCodeForSession(code);
      const token = data.session?.provider_token;
      if (error || !token) return back(`drive_error=${encodeURIComponent(error?.message ?? "구글 토큰을 받지 못했어요.")}`);
      const res = back("drive=connected");
      res.cookies.set(DRIVE_TOKEN, `${uid}.${token}`, {
        path: "/api/backup", maxAge: 50 * 60, httpOnly: true, sameSite: "lax", secure: origin.startsWith("https:"),
      });
      return res;
    }
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
  }
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(reason)}`);
}
