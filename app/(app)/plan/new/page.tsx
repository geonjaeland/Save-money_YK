import { requireHousehold } from "@/lib/household";
import { todayKST } from "@/lib/format";
import PageHeader from "@/components/page-header";
import PlanForm from "../plan-form";

export default async function NewPlanPage() {
  const { members } = await requireHousehold();
  return (
    <div className="narrow">
      <PageHeader title="계획 추가" back="/plan" backLabel="계획" refresh={false} />
      <PlanForm members={members} thisMonth={todayKST().slice(0, 7)} />
    </div>
  );
}
