// 자산 분류 편집: 대분류(은행·카드·저축·투자·대출·현금) → 소분류
import { requireHousehold } from "@/lib/household";
import { loadAssets, KINDS, kindInfo } from "@/lib/assets";
import PageHeader from "@/components/page-header";
import TreeEditor, { AddMajorForm, type TreeMajor } from "@/components/tree-editor";
import { groupAddSub, groupAddMajor, groupUpdate, deleteGroup, moveGroup } from "../actions";

export default async function AssetGroupsPage() {
  const { supabase, householdId } = await requireHousehold();
  const { groups, accounts } = await loadAssets(supabase, householdId);
  const countIn = (id: string) => accounts.filter((a) => a.group_id === id).length;

  const majors: TreeMajor[] = groups.filter((g) => !g.parent_id).map((m) => {
    const k = kindInfo(m.kind);
    const subs = groups.filter((g) => g.parent_id === m.id);
    const total = countIn(m.id) + subs.reduce((s, g) => s + countIn(g.id), 0);
    return {
      id: m.id,
      name: m.name,
      icon: k.icon,
      color: k.color,
      note: `${k.label} · 계좌 ${total}개`,
      confirm: `'${m.name}' 대분류와 그 소분류를 모두 삭제할까요?\n\n안에 있던 계좌 ${total}개는 같은 종류의 다른 대분류로 옮겨져요. (계좌와 내역은 지워지지 않아요)`,
      subs: subs.map((s) => ({
        id: s.id,
        name: s.name,
        note: `계좌 ${countIn(s.id)}개`,
        confirm: `'${s.name}' 소분류를 삭제할까요?\n\n안에 있던 계좌 ${countIn(s.id)}개는 '${m.name}'(으)로 옮겨져요.`,
      })),
    };
  });

  return (
    <div className="narrow">
      <PageHeader title="자산 분류" back="/assets" backLabel="자산" refresh={false} />
      <p className="section-foot" style={{ padding: "0 4px 14px" }}>
        대분류마다 종류(은행·카드·저축·투자·대출·현금)가 정해져 있어요. 카드·대출은 부채로 계산돼요.
      </p>
      <TreeEditor majors={majors} styled={false} actions={{ addSub: groupAddSub, update: groupUpdate, remove: deleteGroup, move: moveGroup }} />
      <AddMajorForm add={groupAddMajor} styled={false} kinds={KINDS.map((k) => ({ value: k.kind, label: `${k.icon} ${k.label}` }))} />
    </div>
  );
}
