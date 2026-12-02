import { T, useSettingsText } from "./settingsI18n";
import { Info, Loader2, RefreshCw } from "lucide-react";
type DeviceSession = {
    id: string;
    deviceName?: string;
    browser?: string;
    ipAddress?: string;
    location?: string;
    loginAt?: string;
    lastActive?: string;
    current?: boolean;
};
export default function DevicesLoginTab({ devices, loadingDevices, onRefresh, }: {
    devices: DeviceSession[];
    loadingDevices: boolean;
    onRefresh: () => void;
}) {
    const { t, locale } = useSettingsText();
    const isBangla = String(locale || "").toLowerCase().startsWith("bn");
    const formatTime = (value?: string) => {
        if (!value)
            return t("Unknown");
        const date = new Date(value);
        if (Number.isNaN(date.getTime()))
            return t("Unknown");
        return date.toLocaleString(isBangla ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
    };
    const translateName = (name?: string) => name
        ? name.split(" • ").map((part) => t(part)).join(" • ")
        : t("Unknown device");
    return (<div className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3">
        <div>
          <h2 className="text-base font-bold text-[color:var(--t-ink)]"><T>{"Devices login"}</T></h2>

          <p className="text-[13px] text-[color:var(--t-muted)] mt-1"><T>{"Review the devices currently associated with your account."}</T></p>
        </div>

        <button type="button" onClick={onRefresh} disabled={loadingDevices} className="border border-[color:var(--t-line)] hover:bg-[color:var(--t-card-2)] disabled:opacity-60 rounded-lg px-3 py-1.5 text-sm font-bold flex items-center gap-1.5">
          <RefreshCw size={12} className={loadingDevices ? "animate-spin" : ""}/><T>{"Refresh"}</T></button>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)]/70 px-3 py-2.5 text-[13px] text-[color:var(--t-ink-2)]">
        <Info size={15} className="mt-0.5 shrink-0 text-[color:var(--t-accent)]"/>
        <p><T>{"Your account can be logged in on only one device at a time. If you log in on another device, this device will be logged out automatically."}</T></p>
      </div>

      {loadingDevices ? (<div className="py-10 flex items-center justify-center gap-2 text-sm text-[color:var(--t-ink-3)] font-semibold">
          <Loader2 size={15} className="animate-spin text-[color:var(--t-accent)]"/><T>{"Loading devices..."}</T></div>) : devices.length === 0 ? (<div className="py-10 text-center">
          <p className="text-sm font-bold text-[color:var(--t-ink-2)]"><T>{"No device data found"}</T></p>

          <p className="text-[13px] text-[color:var(--t-muted)] mt-1"><T>{"Your devices API returned no active sessions."}</T></p>
        </div>) : (<div className="space-y-3">
          {devices.map((device) => (<div key={device.id} className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)]/70 p-3 space-y-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-[color:var(--t-ink)]">
                  {translateName(device.deviceName)}
                </p>

                {device.current && (<span className="text-[11px] font-bold rounded-full px-2 py-0.5 bg-emerald-100 text-emerald-700"><T>{"Current device"}</T></span>)}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
                <div>
                  <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Browser"}</T></p>
                  <p className="text-[color:var(--t-ink-2)] font-semibold mt-0.5">{device.browser || t("Unknown")}</p>
                </div>

                <div>
                  <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Location"}</T></p>
                  <p className="text-[color:var(--t-ink-2)] font-semibold mt-0.5">{device.location || t("Unknown")}</p>
                </div>

                <div>
                  <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"IP address"}</T></p>
                  <p className="text-[color:var(--t-ink-2)] font-semibold mt-0.5 break-all">{device.ipAddress || t("Unknown")}</p>
                </div>

                <div>
                  <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Logged in at"}</T></p>
                  <p className="text-[color:var(--t-ink-2)] font-semibold mt-0.5">{formatTime(device.loginAt)}</p>
                </div>

                <div>
                  <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Last active"}</T></p>
                  <p className="text-[color:var(--t-ink-2)] font-semibold mt-0.5">{formatTime(device.lastActive)}</p>
                </div>
              </div>
            </div>))}
        </div>)}
    </div>);
}
