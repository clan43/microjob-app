import { T, useProfileText } from "./profileI18n";
import { Loader2, RefreshCw } from "lucide-react";
type DeviceSession = {
    id: string;
    deviceName?: string;
    browser?: string;
    ipAddress?: string;
    location?: string;
    lastActive?: string;
    current?: boolean;
};
export default function DevicesLoginTab({ devices, loadingDevices, onRefresh, }: {
    devices: DeviceSession[];
    loadingDevices: boolean;
    onRefresh: () => void;
}) {
    const { t } = useProfileText();
    return (<div className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3">
        <div>
          <h2 className="text-base font-bold text-[color:var(--t-ink)]"><T>{"Devices login"}</T></h2>

          <p className="text-[13px] text-[color:var(--t-muted)] mt-1"><T>{"Review the devices currently associated with your account.\n          "}</T></p>
        </div>

        <button type="button" onClick={onRefresh} disabled={loadingDevices} className="border border-[color:var(--t-line)] hover:bg-[color:var(--t-card-2)] disabled:opacity-60 rounded-lg px-3 py-1.5 text-sm font-bold flex items-center gap-1.5">
          <RefreshCw size={12} className={loadingDevices ? "animate-spin" : ""}/><T>{"Refresh\n        "}</T></button>
      </div>

      {loadingDevices ? (<div className="py-10 flex items-center justify-center gap-2 text-sm text-[color:var(--t-ink-3)] font-semibold">
          <Loader2 size={15} className="animate-spin text-[color:var(--t-accent)]"/><T>{"Loading devices...\n        "}</T></div>) : devices.length === 0 ? (<div className="py-10 text-center">
          <p className="text-sm font-bold text-[color:var(--t-ink-2)]"><T>{"No device data found"}</T></p>

          <p className="text-[13px] text-[color:var(--t-muted)] mt-1"><T>{"Your devices API returned no active sessions.\n          "}</T></p>
        </div>) : (<div className="space-y-3">
          {devices.map((device) => (<div key={device.id} className="rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)]/70 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-[color:var(--t-ink)]">
                    {device.deviceName || <T>{"Unknown device"}</T>}
                  </p>

                  {device.current && (<span className="text-[11px] font-bold rounded-full px-2 py-0.5 bg-emerald-100 text-emerald-700"><T>{"Current device\n                    "}</T></span>)}
                </div>

                <p className="text-[13px] text-[color:var(--t-ink-3)] mt-1">
                  {[device.browser, device.location, device.ipAddress]
                    .filter(Boolean)
                    .join(" • ") || t("Device details unavailable")}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-[12px] font-bold text-[color:var(--t-muted)] uppercase"><T>{"Last active\n                "}</T></p>

                <p className="text-[13px] text-[color:var(--t-ink-2)] font-semibold mt-0.5">
                  {device.lastActive || <T>{"Unknown"}</T>}
                </p>
              </div>
            </div>))}
        </div>)}
    </div>);
}
