import { T, useSettingsText } from "./settingsI18n";
import { Edit, User } from "lucide-react";
type UserInfo = {
    fullName?: string;
    phoneNumber?: string;
    email?: string;
    country?: string;
    district?: string;
    profession?: string;
    gender?: string;
    dob?: string;
    address?: string;
    thana?: string;
    postcode?: string;
    about?: string;
};
function renderField(label: string, value: string | number | undefined, t: (value: string) => string, className = "bg-[color:var(--t-card-2)]/80 border-[color:var(--t-line)]") {
    const displayValue = !value
        ? t("Not provided")
        : label === "Country" && String(value).toLowerCase() === "bangladesh"
            ? t("Bangladesh")
            : label === "Gender"
                ? t(String(value))
                : value;
    return (<div className={`p-2.5 rounded-xl border ${className}`}>
      <p className="text-[12px] font-bold text-[color:var(--t-muted)]">{t(label)}</p>

      <p className="font-semibold text-[color:var(--t-ink)] mt-0.5 break-words">
        {displayValue}
      </p>
    </div>);
}
export default function UserInfoCard({ user, isEmailVerified, verifyingEmail, onEdit, onSendVerification, }: {
    user: UserInfo | null;
    isEmailVerified: boolean;
    verifyingEmail: boolean;
    onEdit: () => void;
    onSendVerification: () => void;
}) {
    const { t } = useSettingsText();
    return (<div className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3 gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[color:var(--t-ink-2)] min-w-0">
          <User size={16} className="text-[color:var(--t-accent)] shrink-0"/>

          <span className="truncate">{user?.fullName || t("Guest User")}</span>
        </div>

        <button type="button" onClick={onEdit} className="bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent)] text-white text-sm font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shrink-0">
          <Edit size={12}/>
          <span><T>{"Edit"}</T></span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        {renderField("Full Name", user?.fullName, t)}

        {renderField("Phone Number", user?.phoneNumber, t)}

        {renderField("Country", user?.country ? (user.country.toLowerCase() === "bangladesh" ? "Bangladesh" : user.country) : "Bangladesh", t)}

        <div className={`p-2.5 rounded-xl border ${isEmailVerified
            ? "bg-emerald-50/50 border-emerald-100"
            : "bg-[color:var(--t-accent-soft)]/50 border-[color:var(--t-accent-border)]"}`}>
          <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Email"}</T></p>

          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className="font-semibold text-[color:var(--t-ink)] break-all">
              {user?.email || t("Not provided")}
            </span>

            <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${isEmailVerified
            ? "bg-emerald-100 text-emerald-700"
            : "bg-[color:var(--t-accent-border)]/50 text-red-600"}`}>
              {isEmailVerified ? <T>{"Verified"}</T> : <T>{"Not verified"}</T>}
            </span>
          </div>

          
        </div>

        {renderField("Profession / Designation", user?.profession, t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Gender", user?.gender ? t(user.gender) : user?.gender, t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Date of Birth", user?.dob ? user.dob.slice(0, 10) : "", t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Address", user?.address, t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("District", user?.district, t)}

        {renderField("Thana / Upazila", user?.thana, t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Postcode", user?.postcode, t, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("About yourself", user?.about, t, "md:col-span-2 bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}
      </div>
    </div>);
}
