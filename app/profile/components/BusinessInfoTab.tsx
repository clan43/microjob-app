import { T, useProfileText } from "./profileI18n";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Loader2, Save, Store } from "lucide-react";
import { InputField } from "./FormFields";
export type BusinessFormData = {
    businessName: string;
    businessType: string;
    tradeLicense: string;
    businessPhone: string;
    businessAddress: string;
    website: string;
};
type BusinessInfo = {
    businessName?: string;
    businessType?: string;
    tradeLicense?: string;
    businessPhone?: string;
    businessAddress?: string;
    website?: string;
};
export default function BusinessInfoTab({ business, businessForm, setBusinessForm, savingBusiness, onSubmit, }: {
    business: BusinessInfo;
    businessForm: BusinessFormData;
    setBusinessForm: Dispatch<SetStateAction<BusinessFormData>>;
    savingBusiness: boolean;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
    const { t } = useProfileText();
    return (<form onSubmit={onSubmit} className="bg-[color:var(--t-card)] border border-[color:var(--t-line)] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-[color:var(--t-line)] pb-3">
        <div className="flex items-center gap-2 text-base font-bold text-[color:var(--t-ink)]">
          <Store size={17} className="text-[color:var(--t-accent)]"/><T>{"Shop / Business Information\n        "}</T></div>

        <button type="submit" disabled={savingBusiness} className="bg-[color:var(--t-accent)] hover:bg-[color:var(--t-accent)] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
          {savingBusiness ? (<Loader2 size={12} className="animate-spin"/>) : (<Save size={12}/>)}

          {savingBusiness ? <T>{"Saving..."}</T> : <T>{"Save Changes"}</T>}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InputField label="Business Name" value={businessForm.businessName} onChange={(value) => setBusinessForm((previous) => ({
            ...previous,
            businessName: value,
        }))} placeholder="Enter business name"/>

        <InputField label="Business Type" value={businessForm.businessType} onChange={(value) => setBusinessForm((previous) => ({
            ...previous,
            businessType: value,
        }))} placeholder="e.g. Retail, Agency, Shop"/>

        <InputField label="Trade License" value={businessForm.tradeLicense} onChange={(value) => setBusinessForm((previous) => ({
            ...previous,
            tradeLicense: value,
        }))} placeholder="Enter trade license number"/>

        <InputField label="Business Phone" value={businessForm.businessPhone} onChange={(value) => setBusinessForm((previous) => ({
            ...previous,
            businessPhone: value,
        }))} placeholder="Enter business phone" type="tel"/>

        <InputField label="Website" value={businessForm.website} onChange={(value) => setBusinessForm((previous) => ({
            ...previous,
            website: value,
        }))} placeholder="https://example.com" type="url"/>

        <div className="md:col-span-2">
          <label className="block text-sm font-bold text-[color:var(--t-ink-2)] mb-1.5"><T>{"Business Address\n          "}</T></label>

          <textarea rows={4} value={businessForm.businessAddress} onChange={(event) => setBusinessForm((previous) => ({
            ...previous,
            businessAddress: event.target.value,
        }))} placeholder={t("Enter complete business address")} className="w-full resize-y rounded-xl border border-[color:var(--t-line)] bg-[color:var(--t-card-2)] px-3 py-2.5 text-sm outline-none focus:border-[color:var(--t-accent)] focus:ring-2 focus:ring-[color:var(--t-accent)]/20"/>
        </div>
      </div>

      {!business.businessName && (<p className="text-[13px] text-[color:var(--t-muted)]"><T>{"Business information is empty right now. Add your shop/business\n          details above.\n        "}</T></p>)}
    </form>);
}
