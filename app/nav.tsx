import Link from "next/link";

type Tab = "home" | "stats" | "accounts" | "settings";

const TABS: [Tab, string, string][] = [
  ["home", "/", "내역"],
  ["stats", "/stats", "통계"],
  ["accounts", "/accounts", "결제수단"],
  ["settings", "/settings", "설정"],
];

export default function Nav({ current }: { current: Tab }) {
  return (
    <nav className="tabs">
      {TABS.map(([key, href, label]) => (
        <Link key={key} href={href} className={current === key ? "active" : ""}>{label}</Link>
      ))}
    </nav>
  );
}
