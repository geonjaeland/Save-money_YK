// 백업: 기간별 내역(CSV) · 가계부 전체(JSON) 를 기기에 받거나 구글 드라이브에 올리기
import { requireHousehold } from "@/lib/household";
import { todayKST } from "@/lib/format";
import PageHeader from "@/components/page-header";
import ExportForm from "./export-form";

export default async function ExportPage() {
  const { user } = await requireHousehold();
  return (
    <div className="narrow">
      <PageHeader title="백업" sub="파일로 받거나 구글 드라이브에 보관" refresh={false} />
      <ExportForm today={todayKST()} email={user.email} />
      <p className="section-foot">
        CSV 는 정한 기간의 내역이고, 엑셀·구글 시트에서 바로 열 수 있어요.
        JSON 은 기간과 상관없이 가계부 전체를 담은 보관용 파일이에요.
        JSON 에는 계획에 적어 둔 계좌번호도 들어 있으니 다른 사람에게 보내지 마세요.
      </p>
    </div>
  );
}
