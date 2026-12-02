import { T } from "./profileI18n";
import { Edit, Loader2, Mail, User } from "lucide-react";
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
function renderField(label: string, value: string | number | undefined, className = "bg-[color:var(--t-card-2)]/80 border-[color:var(--t-line)]") {
    const standardValue = typeof value === "string" && ["male", "female", "other", "bangladesh"].includes(value.trim().toLowerCase());
    return (<div className={`p-2.5 rounded-xl border ${className}`}>
      <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{label}</T></p>
      <p className="font-semibold text-[color:var(--t-ink)] mt-0.5 break-words">
        {!value ? <T>{"Not provided"}</T> : standardValue ? <T>{String(value)}</T> : value}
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
    return (<div className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3 gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[color:var(--t-ink-2)] min-w-0">
          <User size={16} className="text-[color:var(--t-accent)] shrink-0"/>

          <span className="truncate">{user?.fullName || <T>{"Guest User"}</T>}</span>
        </div>

        <button type="button" onClick={onEdit} className="bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent)] text-white text-sm font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shrink-0">
          <Edit size={12}/>
          <span><T>{"Edit"}</T></span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        {renderField("Full Name", user?.fullName)}

        {renderField("Phone Number", user?.phoneNumber)}

        {renderField("Country", user?.country || "বাংলাদেশ")}

        <div className={`p-2.5 rounded-xl border ${isEmailVerified
            ? "bg-emerald-50/50 border-emerald-100"
            : "bg-[color:var(--t-accent-soft)]/50 border-[color:var(--t-accent-border)]"}`}>
          <p className="text-[12px] font-bold text-[color:var(--t-muted)]"><T>{"Email"}</T></p>

          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className="font-semibold text-[color:var(--t-ink)] break-all">
              {user?.email || "Not provided"}
            </span>

            <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${isEmailVerified
            ? "bg-emerald-100 text-emerald-700"
            : "bg-[color:var(--t-accent-border)]/50 text-red-600"}`}>
              {isEmailVerified ? <T>{"Verified"}</T> : <T>{"Not verified"}</T>}
            </span>
          </div>

          {!isEmailVerified && user?.email && (<div className="flex items-center justify-between gap-2 pt-1.5 mt-1.5 border-t border-[color:var(--t-accent-border)]/60">
              <span className="text-[12px] text-red-500 font-medium"><T>{"Verify your email to earn the bonus\n              "}</T></span>

              <button type="button" onClick={onSendVerification} disabled={verifyingEmail} className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] hover:bg-[color:var(--t-card-2)] disabled:opacity-60 disabled:cursor-not-allowed text-[color:var(--t-ink-2)] text-[12px] font-bold px-2 py-1 rounded flex items-center gap-1 shrink-0">
                {verifyingEmail ? (<Loader2 size={10} className="animate-spin"/>) : (<Mail size={10}/>)}

                <span>{verifyingEmail ? <T>{"Sending..."}</T> : <T>{"Verify"}</T>}</span>
              </button>
            </div>)}
        </div>

        {renderField("Profession / Designation", user?.profession, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Gender", user?.gender, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Date of Birth", user?.dob ? user.dob.slice(0, 10) : "", "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Address", user?.address, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("District", user?.district)}

        {renderField("Thana / Upazila", user?.thana, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("Postcode", user?.postcode, "bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}

        {renderField("About yourself", user?.about, "md:col-span-2 bg-[color:var(--t-line)]/40 border-[color:var(--t-line)]/50")}
      </div>
    </div>);
}
