import { T } from "./profileI18n";
export const tabs = [
  "Personal Information",
  "Shop / Business Information",
  "Change Password",
  "Devices login",
] as const;

export type Tab = (typeof tabs)[number];

export default function ProfileTabs({
  activeTab,
  onChange,
}: {
  activeTab: Tab;
  onChange: (tab: Tab) => void;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          onClick={() => onChange(tab)}
          className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
            activeTab === tab
              ? "bg-[color:var(--t-accent)] text-white shadow-xs"
              : "bg-[color:var(--t-card)] text-[color:var(--t-ink-2)] border border-[color:var(--t-line)] hover:bg-[color:var(--t-card-2)]"
          }`}
        >
          <T>{tab}</T>
        </button>
      ))}
    </div>
  );
}
