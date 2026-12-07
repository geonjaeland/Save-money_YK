// 설정: 가계부 이름, 내 이름, 초대 코드, 가족 구성원, 카테고리 관리, 로그아웃
import { requireHousehold } from "@/lib/household";
import Nav from "@/app/nav";
import { NameForm, CopyInviteCode, CategoryRow, AddCategoryForm, LogoutButton } from "./settings-forms";

type Cat = { id: string; name: string; type: string; color: string };

export default async function SettingsPage() {
  const { supabase, user, householdId, householdName, inviteCode, myNickname, members } = await requireHousehold();

  const { data } = await supabase
    .from("categories")
    .select("id, name, type, color")
    .eq("household_id", householdId)
    .order("sort_order");
  const cats = (data ?? []) as Cat[];
  const isOwner = members.find((m) => m.user_id === user.id)?.role === "owner";

  return (
    <>
      <Nav current="settings" />

      <h2>가계부</h2>
      <div className="card">
        {isOwner ? (
          <NameForm key={householdName} id="hh-name" label="가계부 이름" initial={householdName} kind="household" />
        ) : (
          <>
            <label>가계부 이름</label>
            <div>{householdName}</div>
          </>
        )}
        <NameForm key={myNickname} id="my-name" label="가족 안에서 쓰는 내 이름" initial={myNickname} kind="nickname" />
      </div>

      <h2>가족 초대</h2>
      <div className="card">
        <CopyInviteCode code={inviteCode} />
        <p className="muted">가족이 회원가입한 뒤 &lsquo;가족 가계부에 참여하기&rsquo;에 이 코드를 입력하면 함께 쓸 수 있어요.</p>
      </div>

      <h2>구성원 {members.length}명</h2>
      <div className="card">
        {members.map((m) => (
          <div key={m.user_id} className="tx row">
            <span>
              {m.nickname}
              {m.user_id === user.id && <span className="muted"> (나)</span>}
            </span>
            <span className="muted">{m.role === "owner" ? "만든 사람" : "구성원"}</span>
          </div>
        ))}
      </div>

      <h2>지출 카테고리</h2>
      <div className="card">
        {cats.filter((c) => c.type === "expense").map((c) => <CategoryRow key={`${c.id}-${c.name}-${c.color}`} cat={c} />)}
        <AddCategoryForm type="expense" />
      </div>

      <h2>수입 카테고리</h2>
      <div className="card">
        {cats.filter((c) => c.type === "income").map((c) => <CategoryRow key={`${c.id}-${c.name}-${c.color}`} cat={c} />)}
        <AddCategoryForm type="income" />
      </div>

      <p className="muted" style={{ marginTop: 24 }}>{user.email}</p>
      <LogoutButton />
    </>
  );
}
