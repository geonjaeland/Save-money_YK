// 백업: 기간별 내역(CSV) · 가계부 전체(JSON) 를 기기에 받거나 구글 드라이브에 올리기
import { requireHousehold } from "@/lib/household";
import { todayKST, monthRange } from "@/lib/format";
import PageHeader from "@/components/page-header";
import ExportForm from "./export-form";

export default async function ExportPage() {
  const { user } = await requireHousehold();
  const today = todayKST();
  const month = today.slice(0, 7);
  const { prev } = monthRange(month);
  const lastDay = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  };
  const presets = [
    { label: "이번 달", from: `${month}-01`, to: today },
    { label: "지난 달", from: `${prev}-01`, to: lastDay(prev) },
    { label: "최근 3개월", from: `${monthRange(monthRange(prev).prev).start}`, to: today },
    { label: "올해", from: `${today.slice(0, 4)}-01-01`, to: today },
    { label: "작년", from: `${Number(today.slice(0, 4)) - 1}-01-01`, to: `${Number(today.slice(0, 4)) - 1}-12-31` },
    { label: "전체", from: "2000-01-01", to: today },
  ];

  return (
    <div className="narrow">
      <PageHeader title="백업" sub="파일로 받거나 구글 드라이브에 보관" refresh={false} />
      <ExportForm presets={presets} email={user.email} />
      <p className="section-foot">
        CSV 는 엑셀·구글 시트에서 바로 열 수 있어요. JSON 은 가계부 전체를 담은 보관용 파일이에요.
        JSON 에는 계획에 적어 둔 계좌번호도 들어 있으니 다른 사람에게 보내지 마세요.
      </p>
    </div>
  );
}
