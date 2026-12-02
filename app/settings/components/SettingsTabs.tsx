import { useSettingsText } from "./settingsI18n";

const tabs = [
  "Personal Information",
  "Change Password",
  "Devices Login",
  "Business Information",
] as const;

export type SettingsTab = (typeof tabs)[number];

export default function SettingsTabs({
  activeTab,
  onChange,
}: {
  activeTab: SettingsTab;
  onChange: (tab: SettingsTab) => void;
}) {
  const { t } = useSettingsText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          onClick={() => onChange(tab)}
          className={`w-full px-4 py-3 rounded-xl text-sm font-bold transition-all border text-left ${
            activeTab === tab
              ? "bg-[color:var(--t-accent)] text-white border-[color:var(--t-accent)] shadow-xs"
              : "bg-[color:var(--t-card)] text-[color:var(--t-ink-2)] border-[color:var(--t-line)] hover:bg-[color:var(--t-card-2)]"
          }`}
        >
          {t(tab)}
        </button>
      ))}
    </div>
  );
}
