"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FilePicker, ProfilePhoto } from "@/features/portal/components/loader";
import { InviteShare } from "@/features/portal/components/invite-tools";
import { portalLanguages } from "@/features/portal/i18n";
import { Phrase, usePhrase } from "./phrase";
import {
  addExpense,
  addInsurance,
  adjustRent,
  askAssistant,
  assignManager,
  createBill,
  createProperty,
  createRepair,
  createTenancyInvite,
  recordRentPayment,
  renewAgreement,
  saveHandover,
  saveInspection,
  sendChat,
  settleDeposit,
  deleteAssignment,
  deleteBill,
  deleteDocument,
  deleteExpense,
  deleteInsurance,
  updateAssignment,
  updateBill,
  updateDocument,
  updateExpense,
  updateInsurance,
  updateReminders,
  updateRentRecord,
  updateRentReminderSettings,
  updateRentSchedule,
  updateRepair,
  updateSettings,
  uploadIdentity,
  uploadTenantIdentity,
  verifyIdentity,
} from "@/features/portal/actions";
import { propertyTypeOptions } from "@/features/portal/nav";
import { idleForm, type NamedRecord, type PortalProfile } from "@/features/portal/types";
import { Field, Notice, fieldClass } from "./ui";

export function PropertyForm({
  countries,
  cities,
  units,
  currencies,
  organizations,
  pakistanId,
}: {
  countries: NamedRecord[];
  cities: NamedRecord[];
  units: NamedRecord[];
  currencies: NamedRecord[];
  organizations: NamedRecord[];
  pakistanId?: string;
}) {
  const [state, action, pending] = useActionState(createProperty, idleForm);
  const [countryId, setCountryId] = useState(pakistanId ?? "");
  const [cityRows, setCityRows] = useState(cities);
  const phrase = usePhrase();
  useEffect(() => {
    if (!countryId) return;
    let cancelled = false;
    fetch(`/portal/geo/cities?countryId=${countryId}`)
      .then((response) => response.json())
      .then((payload: { data?: NamedRecord[] }) => {
        if (!cancelled) setCityRows(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => {
        if (!cancelled) setCityRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [countryId]);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} />
      <Field label="Property type">
        <select name="propertyType" className={fieldClass} defaultValue="APT">
          {propertyTypeOptions.map((type) => (
            <option key={type.value} value={type.value}>
              {type.value} · <Phrase text={type.label} />
            </option>
          ))}
        </select>
      </Field>
      <Field label="Name">
        <input name="name" required placeholder="DHA Phase 5" className={fieldClass} />
      </Field>
      <Field label="Country">
        <select name="countryId" required className={fieldClass} value={countryId} onChange={(event) => setCountryId(event.target.value)}>
          <option value="" disabled><Phrase text="Choose a country" /></option>
          {countries.map((country) => (
            <option key={country.id} value={country.id}>
              {String(country.name ?? country.code ?? country.id)}
            </option>
          ))}
        </select>
      </Field>
      {countryId ? (
        <Field label="City">
          <select name="cityId" className={fieldClass} defaultValue="">
            <option value=""><Phrase text="Optional" /></option>
            {cityRows.map((city) => (
              <option key={city.id} value={city.id}>
                {String(city.name ?? city.id)}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field label="Area">
        <input name="area" placeholder="DHA, Gulberg, Blue Area" className={fieldClass} />
      </Field>
      <Field label="Address">
        <input name="addressLine" required className={fieldClass} />
      </Field>
      <Field label="Unit or shop number">
        <input name="unit" className={fieldClass} placeholder={phrase("Optional")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Size">
          <input name="sizeValue" inputMode="decimal" className={fieldClass} />
        </Field>
        <Field label="Unit">
          <select name="measurementUnitCode" className={fieldClass} defaultValue="">
            <option value=""><Phrase text="Optional" /></option>
            {units.map((unit) => (
              <option key={String(unit.code ?? unit.id)} value={String(unit.code ?? unit.id)}>
                {String(unit.name ?? unit.code ?? unit.id)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Currency">
        <select name="currencyCode" className={fieldClass} defaultValue="PKR">
          {(currencies.length ? currencies : [{ id: "PKR", code: "PKR", name: "Pakistani Rupee" }]).map((currency) => (
            <option key={String(currency.code ?? currency.id)} value={String(currency.code ?? currency.id)}>
              {String(currency.code ?? currency.name ?? currency.id)}
            </option>
          ))}
        </select>
      </Field>
      {organizations.length ? (
        <Field label="Organization">
          <select name="organizationId" className={fieldClass} defaultValue="">
            <option value=""><Phrase text="Personal property" /></option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {String(organization.name ?? organization.id)}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <label className="flex items-center gap-2 text-sm text-navy">
        <input name="tenantInsuranceRequired" type="checkbox" />
        <Phrase text="Tenant insurance required" />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add property"}
      </Button>
    </form>
  );
}

export function InviteForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(createTenancyInvite, idleForm);
  const phrase = usePhrase();
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <PropertySelect properties={properties} />
      <Field label="How to invite">
        <select name="channel" className={fieldClass} defaultValue="CONTACT">
          <option value="CONTACT"><Phrase text="Name and email or phone" /></option>
          <option value="LINK"><Phrase text="Secure link" /></option>
          <option value="QR"><Phrase text="QR code" /></option>
        </select>
      </Field>
      <Field label="Tenant name">
        <input name="tenantName" className={fieldClass} />
      </Field>
      <Field label="Start date">
        <input name="startDate" type="date" required className={fieldClass} />
      </Field>
      <Field label="End date">
        <input name="endDate" type="date" className={fieldClass} />
      </Field>
      <Field label="Monthly rent">
        <input name="monthlyRent" inputMode="decimal" className={fieldClass} placeholder={phrase("Optional")} />
      </Field>
      <Field label="Note for the tenant">
        <input name="notes" className={fieldClass} placeholder={phrase("Optional")} />
      </Field>
      <Field label="Tenant email">
        <input name="email" type="email" className={fieldClass} placeholder={phrase("Required for a contact invite by email")} />
      </Field>
      <Field label="Or phone">
        <input name="phone" className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send invitation"}
      </Button>
      {state.link ? <InviteShare url={state.link} expiresAt={state.expiresAt} /> : null}
    </form>
  );
}

export function IdentityDecisionForm({ documentId, propertyId }: { documentId: string; propertyId: string }) {
  const phrase = usePhrase();
  return (
    <form action={verifyIdentity} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={documentId} />
      <input type="hidden" name="propertyId" value={propertyId} />
      <button name="status" value="VERIFIED" className="rounded-full bg-accent px-3 py-2 text-xs font-semibold text-white"><Phrase text="Verify" /></button>
      <input name="reason" maxLength={200} placeholder={phrase("Reason if rejecting")} className="h-9 min-w-40 flex-1 rounded-2xl border border-line bg-card px-3 text-xs" />
      <button name="status" value="REJECTED" className="rounded-full bg-card px-3 py-2 text-xs font-semibold text-navy"><Phrase text="Reject" /></button>
    </form>
  );
}

export function TenantIdentityForm({ tenancyId, propertyId }: { tenancyId: string; propertyId: string }) {
  const [state, action, pending] = useActionState(uploadTenantIdentity, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-3 border-t border-line pt-4">
      <h3 className="text-sm font-semibold text-navy"><Phrase text="Upload tenant ID" /></h3>
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <input type="hidden" name="tenancyId" value={tenancyId} />
      <input type="hidden" name="propertyId" value={propertyId} />
      <Field label="Document">
        <select name="documentType" className={fieldClass} defaultValue="CNIC">
          <option value="CNIC"><Phrase text="CNIC" /></option>
          <option value="NATIONAL_ID"><Phrase text="National ID" /></option>
          <option value="DRIVING_LICENSE"><Phrase text="Driving license" /></option>
        </select>
      </Field>
      <Field label="Side">
        <select name="side" className={fieldClass} defaultValue="FRONT">
          <option value="FRONT"><Phrase text="Front" /></option>
          <option value="BACK"><Phrase text="Back side" /></option>
        </select>
      </Field>
      <Field label="Photo or PDF">
        <FilePicker name="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save on tenant account"}
      </Button>
    </form>
  );
}

export function IdentityForm({ documentNumber = "" }: { documentNumber?: string }) {
  const [state, action, pending] = useActionState(uploadIdentity, idleForm);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <Field label="Document">
        <select name="documentType" className={fieldClass} defaultValue="CNIC">
          <option value="CNIC"><Phrase text="CNIC" /></option>
          <option value="NATIONAL_ID"><Phrase text="National ID" /></option>
          <option value="DRIVING_LICENSE"><Phrase text="Driving license" /></option>
        </select>
      </Field>
      <Field label="Document number">
        <input name="documentNumber" required minLength={4} defaultValue={documentNumber} className={fieldClass} />
      </Field>
      <Field label="Side">
        <select name="side" className={fieldClass} defaultValue="FRONT">
          <option value="FRONT"><Phrase text="Front" /></option>
          <option value="BACK"><Phrase text="Back side" /></option>
        </select>
      </Field>
      <Field label="Photo or PDF">
        <FilePicker name="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save this side"}
      </Button>
    </form>
  );
}

export function BillForm({ properties, providers }: { properties: NamedRecord[]; providers: NamedRecord[] }) {
  const [state, action, pending] = useActionState(createBill, idleForm);
  return (
    <div className="grid gap-8">
      <form action={action} className="grid gap-4">
        <h2 className="text-lg font-semibold text-navy"><Phrase text="Fetch a bill" /></h2>
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <PropertySelect properties={properties} />
        <Field label="Provider">
          <select name="providerId" className={fieldClass} defaultValue="">
            <option value=""><Phrase text="Choose a provider" /></option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {String(provider.name ?? provider.id)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Consumer number">
          <input name="consumerNumber" className={fieldClass} />
        </Field>
        <Button type="submit" name="intent" value="fetch" variant="secondary" disabled={pending}>
          Fetch bill
        </Button>
      </form>
      <form action={action} className="grid gap-4">
        <h2 className="text-lg font-semibold text-navy"><Phrase text="Or enter it yourself" /></h2>
        <PropertySelect properties={properties} />
        <Field label="Category">
          <select name="category" className={fieldClass} defaultValue="ELECTRICITY">
            {([
              ["ELECTRICITY", "Electricity"],
              ["GAS", "Gas"],
              ["WATER", "Water"],
              ["INTERNET", "Internet"],
              ["MAINTENANCE", "Maintenance"],
              ["TAX", "Tax"],
              ["CHALLAN", "Challan"],
              ["OTHER", "Other"],
            ] as const).map(([value, label]) => (
              <option key={value} value={value}><Phrase text={label} /></option>
            ))}
          </select>
        </Field>
        <Field label="Amount">
          <input name="amount" inputMode="decimal" required className={fieldClass} />
        </Field>
        <Field label="Due date">
          <input name="dueDate" type="date" className={fieldClass} />
        </Field>
        <Field label="Who pays">
          <select name="responsibilityMode" className={fieldClass} defaultValue="TENANT">
            {([
              ["TENANT", "Tenant"],
              ["OWNER", "Owner"],
              ["MANAGER", "Manager"],
              ["SHARED", "Shared"],
            ] as const).map(([value, label]) => (
              <option key={value} value={value}><Phrase text={label} /></option>
            ))}
          </select>
        </Field>
        <Button type="submit" name="intent" value="manual" disabled={pending}>
          {pending ? "Saving…" : "Save bill"}
        </Button>
      </form>
    </div>
  );
}

export function RepairForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(createRepair, idleForm);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} />
      <PropertySelect properties={properties} />
      <Field label="Category">
        <input name="category" defaultValue="Plumbing" className={fieldClass} />
      </Field>
      <Field label="What needs repair">
        <textarea name="description" required className={`${fieldClass} h-28 py-3`} />
      </Field>
      <Field label="Priority">
        <select name="priority" className={fieldClass} defaultValue="NORMAL">
          <option value="LOW"><Phrase text="Low" /></option>
          <option value="NORMAL"><Phrase text="Normal" /></option>
          <option value="HIGH"><Phrase text="High" /></option>
        </select>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Report issue"}
      </Button>
    </form>
  );
}

export function PaymentForm({ id, remaining }: { id: string; remaining?: string }) {
  const [state, action, pending] = useActionState(recordRentPayment, idleForm);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <Field label="Amount">
        <input name="amount" defaultValue={remaining} required className={fieldClass} />
      </Field>
      <Field label="Method">
        <input name="method" defaultValue="BANK_TRANSFER" className={fieldClass} />
      </Field>
      <Field label="Reference">
        <input name="reference" className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Record payment"}
      </Button>
    </form>
  );
}

export function SettingsForm({
  profile,
  phone,
  language = "en",
  avatarSrc,
  displayName = "",
  currentAddress = "",
  emergencyContactName = "",
  emergencyContactPhone = "",
  emergencyContactRelationship = "",
}: {
  profile: PortalProfile;
  phone?: string;
  language?: string;
  avatarSrc?: string | null;
  displayName?: string;
  currentAddress?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
}) {
  const [state, action, pending] = useActionState(updateSettings, idleForm);
  const phrase = usePhrase();
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="activeRole" value={profile.activeRole} />
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <div className="flex items-center gap-4">
        <ProfilePhoto name={name} src={avatarSrc} large />
        <div>
          <p className="font-semibold text-navy">{name}</p>
          <p className="text-sm text-muted">{profile.email}</p>
        </div>
      </div>
      <Field label="Profile photo">
        <FilePicker name="file" accept="image/jpeg,image/png,image/webp" />
      </Field>
      <Field label="First name">
        <input name="firstName" defaultValue={profile.firstName} required className={fieldClass} />
      </Field>
      <Field label="Last name">
        <input name="lastName" defaultValue={profile.lastName} required className={fieldClass} />
      </Field>
      <Field label="Phone">
        <input name="phone" defaultValue={phone} className={fieldClass} />
      </Field>
      <Field label="Display name">
        <input name="displayName" defaultValue={displayName} className={fieldClass} />
      </Field>
      {profile.activeRole === "TENANT" ? (
        <>
          <Field label="Current address">
            <input name="currentAddress" defaultValue={currentAddress} className={fieldClass} />
          </Field>
          <Field label="Emergency contact">
            <input name="emergencyContactName" defaultValue={emergencyContactName} className={fieldClass} />
          </Field>
          <Field label="Emergency phone">
            <input name="emergencyContactPhone" defaultValue={emergencyContactPhone} className={fieldClass} />
          </Field>
          <Field label="Relationship">
            <input name="emergencyContactRelationship" defaultValue={emergencyContactRelationship} className={fieldClass} placeholder={phrase("Sister, parent, friend")} />
          </Field>
        </>
      ) : null}
      <Field label="Language">
        <select name="preferredLanguage" defaultValue={language} className={fieldClass}>
          {portalLanguages.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}

export function RentScheduleReminderForm({ settings }: { settings: NamedRecord | null }) {
  const [state, action, pending] = useActionState(updateRentReminderSettings, idleForm);
  const channels = settings?.channels && typeof settings.channels === "object" ? (settings.channels as NamedRecord) : null;
  return (
    <form action={action} className="grid gap-4 rounded-[24px] bg-card p-4">
      <h2 className="text-lg font-semibold text-navy"><Phrase text="Defaults for new rent schedules" /></h2>
      <p className="text-sm leading-6 text-muted"><Phrase text="These days are copied when a tenancy is activated. An existing schedule keeps its own reminder days until you change that schedule." /></p>
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <Field label="Days before the due date">
        <input name="daysBefore" defaultValue={listText(settings?.daysBefore, "3, 1")} className={fieldClass} />
      </Field>
      <Field label="Days after the due date">
        <input name="daysAfter" defaultValue={listText(settings?.daysAfter, "1, 3, 7")} className={fieldClass} />
      </Field>
      <Check name="onDueDate" label="Also remind on the due date" defaultChecked={String(settings?.onDueDate ?? "true") !== "false"} />
      <Check name="email" label="Email" defaultChecked={String(channels?.email ?? "true") !== "false"} />
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save rent defaults"}</Button>
    </form>
  );
}

function listText(value: unknown, fallback: string) {
  return Array.isArray(value) ? value.join(", ") : fallback;
}

export function ReminderForm({ preferences }: { preferences: NamedRecord | null }) {
  const [state, action, pending] = useActionState(updateReminders, idleForm);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <Check name="emailEnabled" label="Email" defaultChecked={preferences?.emailEnabled !== false} />
      <Check name="pushEnabled" label="Push" defaultChecked={Boolean(preferences?.pushEnabled)} />
      <Check name="smsEnabled" label="SMS" defaultChecked={Boolean(preferences?.smsEnabled)} />
      <Check name="autoRemind" label="Automatic reminders" defaultChecked={preferences?.autoRemind !== false} />
      <Field label="Rent reminder, days before">
        <input name="rentReminderDays" type="number" min={0} max={30} defaultValue={String(preferences?.rentReminderDays ?? 3)} className={fieldClass} />
      </Field>
      <Field label="Bill reminder, days before">
        <input name="billReminderDays" type="number" min={0} max={30} defaultValue={String(preferences?.billReminderDays ?? 3)} className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save reminders"}
      </Button>
    </form>
  );
}

export function ExpenseForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(addExpense, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <PropertySelect properties={properties} />
      <Field label="Category">
        <input name="category" defaultValue="REPAIR" className={fieldClass} />
      </Field>
      <Field label="Amount">
        <input name="amount" required className={fieldClass} />
      </Field>
      <Field label="Date">
        <input name="incurredOn" type="date" required className={fieldClass} />
      </Field>
      <Field label="Note">
        <input name="note" className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add expense"}
      </Button>
    </form>
  );
}

export function InsuranceForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(addInsurance, idleForm);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <PropertySelect properties={properties} />
      <Field label="Holder">
        <select name="holderRole" className={fieldClass} defaultValue="TENANT">
          <option value="TENANT"><Phrase text="Tenant" /></option>
          <option value="OWNER"><Phrase text="Owner" /></option>
        </select>
      </Field>
      <Field label="Provider">
        <input name="providerName" required className={fieldClass} />
      </Field>
      <Field label="Policy number">
        <input name="policyNumber" required className={fieldClass} />
      </Field>
      <Field label="Start">
        <input name="startDate" type="date" required className={fieldClass} />
      </Field>
      <Field label="End">
        <input name="endDate" type="date" required className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save insurance"}
      </Button>
    </form>
  );
}

export function ManagerForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(assignManager, idleForm);
  const phrase = usePhrase();
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <PropertySelect properties={properties} />
      <Field label="Manager email">
        <input name="email" type="email" required className={fieldClass} />
      </Field>
      <Field label="Name">
        <input name="name" className={fieldClass} placeholder={phrase("Optional")} />
      </Field>
      <fieldset className="grid gap-2 text-sm text-navy">
        <legend className="font-medium"><Phrase text="Permissions" /></legend>
        {[
          ["TENANT_DETAILS", "Tenant details"],
          ["MANAGE_PROPERTY", "Manage property"],
          ["INVITE_TENANTS", "Invite tenants"],
          ["VIEW_AGREEMENTS", "View agreements"],
          ["MANAGE_AGREEMENTS", "Manage agreements"],
          ["RENT", "Rent"],
          ["REPAIRS", "Repairs"],
          ["OWNER_FINANCES", "Owner finances"],
        ].map(([permission, label]) => (
          <label key={permission} className="flex items-center gap-2">
            <input type="checkbox" name="permissions" value={permission} defaultChecked={permission === "TENANT_DETAILS"} />
            <Phrase text={label} />
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-muted"><Phrase text="The current portal decides the side. A tenant can grant view agreements, rent, and repairs on a property they actively rent." /></p>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Assign manager"}
      </Button>
    </form>
  );
}

export function AgreementForms({ agreements }: { agreements: NamedRecord[] }) {
  const phrase = usePhrase();
  const [renewState, renew, renewing] = useActionState(renewAgreement, idleForm);
  const [adjustState, adjust, adjusting] = useActionState(adjustRent, idleForm);
  return (
    <div className="grid gap-8">
      <form action={renew} className="grid gap-4">
        <h2 className="text-lg font-semibold text-navy"><Phrase text="Renew" /></h2>
        <Notice message={renewState.message} tone={renewState.status === "success" ? "ok" : "error"} />
        <AgreementSelect agreements={agreements} />
        <Field label="Term">
          <select name="years" className={fieldClass} defaultValue="1">
            {Array.from({ length: 30 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1} {phrase(index ? "years" : "year")}
              </option>
            ))}
            <option value="custom"><Phrase text="Custom end date" /></option>
          </select>
        </Field>
        <Field label="Custom end date">
          <input name="customEndDate" type="date" className={fieldClass} />
        </Field>
        <Button type="submit" disabled={renewing}>
          {renewing ? "Renewing…" : "Renew agreement"}
        </Button>
      </form>
      <form action={adjust} className="grid gap-4">
        <h2 className="text-lg font-semibold text-navy"><Phrase text="Early rent increase" /></h2>
        <Notice message={adjustState.message} tone={adjustState.status === "success" ? "ok" : "error"} />
        <AgreementSelect agreements={agreements} />
        <Field label="New monthly rent">
          <input name="monthlyRent" required className={fieldClass} />
        </Field>
        <Field label="Effective date">
          <input name="effectiveDate" type="date" required className={fieldClass} />
        </Field>
        <Field label="Reason">
          <input name="reason" required className={fieldClass} />
        </Field>
        <Button type="submit" variant="secondary" disabled={adjusting}>
          {adjusting ? "Saving…" : "Record increase"}
        </Button>
      </form>
    </div>
  );
}

export function AssistantForm() {
  const [state, action, pending] = useActionState(askAssistant, idleForm);
  return (
    <form action={action} className="grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <Field label="Ask about a property you can read">
        <textarea name="question" required className={`${fieldClass} h-28 py-3`} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Asking…" : "Ask"}
      </Button>
    </form>
  );
}

export function ChatForm({ threadId }: { threadId: string }) {
  const [state, action, pending] = useActionState(sendChat, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-3">
      <input type="hidden" name="threadId" value={threadId} />
      <Notice message={state.message} />
      <Field label="Message">
        <input name="body" className={fieldClass} />
      </Field>
      <FilePicker name="file" accept=".jpg,.jpeg,.png,.webp,.heic,.mp4,.mov,.3gp,.webm,.pdf,.doc,.docx,.xls,.xlsx,.txt,image/jpeg,image/png,image/webp,application/pdf,text/plain" />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}

export function InspectionForm({ properties }: { properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(saveInspection, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <PropertySelect properties={properties} />
      <Field label="Scheduled at">
        <input name="scheduledAt" type="datetime-local" required className={fieldClass} />
      </Field>
      <Field label="Notes">
        <textarea name="notes" className={`${fieldClass} h-24 py-3`} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Schedule inspection"}
      </Button>
    </form>
  );
}

export function HandoverForm({ tenancies }: { tenancies: NamedRecord[] }) {
  const [state, action, pending] = useActionState(saveHandover, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <TenancySelect tenancies={tenancies} />
      <Field label="Record">
        <select name="kind" className={fieldClass} defaultValue="MOVE_IN">
          <option value="MOVE_IN"><Phrase text="Move-in" /></option>
          <option value="MOVE_OUT"><Phrase text="Move-out" /></option>
        </select>
      </Field>
      <Field label="Condition">
        <textarea name="notes" className={`${fieldClass} h-24 py-3`} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save handover"}
      </Button>
    </form>
  );
}

export function DepositForm({ tenancies }: { tenancies: NamedRecord[] }) {
  const [state, action, pending] = useActionState(settleDeposit, idleForm);
  return (
    <form action={action} className="mt-4 grid gap-4">
      <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
      <TenancySelect tenancies={tenancies} />
      <Field label="Deposit received">
        <input name="depositReceived" required className={fieldClass} />
      </Field>
      <Field label="Approved deductions">
        <input name="deductions" defaultValue="0" className={fieldClass} />
      </Field>
      <Field label="Reason">
        <input name="notes" className={fieldClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Settle deposit"}
      </Button>
    </form>
  );
}

function PropertySelect({ properties }: { properties: NamedRecord[] }) {
  return (
    <Field label="Property">
      <select name="propertyId" required className={fieldClass} defaultValue="">
        <option value="" disabled><Phrase text="Choose a property" /></option>
        {properties.map((property) => (
          <option key={property.id} value={property.id}>
            {String(property.visibleCode ?? "")} {String(property.name ?? property.id)}
          </option>
        ))}
      </select>
    </Field>
  );
}

function TenancySelect({ tenancies }: { tenancies: NamedRecord[] }) {
  return (
    <Field label="Tenancy">
      <select name="tenancyId" required className={fieldClass} defaultValue="">
        <option value="" disabled><Phrase text="Choose a tenancy" /></option>
        {tenancies.map((tenancy) => (
          <option key={tenancy.id} value={tenancy.id}>
            {String(tenancy.id)}
          </option>
        ))}
      </select>
    </Field>
  );
}

function AgreementSelect({ agreements }: { agreements: NamedRecord[] }) {
  return (
    <Field label="Agreement">
      <select name="id" required className={fieldClass} defaultValue="">
        <option value="" disabled><Phrase text="Choose an agreement" /></option>
        {agreements.map((agreement) => (
          <option key={agreement.id} value={agreement.id}>
            {String(agreement.id)} · {String(agreement.status ?? "")}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function BillEditor({ bill }: { bill: NamedRecord }) {
  const [state, action, pending] = useActionState(updateBill, idleForm);
  return (
    <details className="mt-4 rounded-[22px] bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold text-navy"><Phrase text="Edit or remove" /></summary>
      <form action={action} className="mt-4 grid gap-3">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={bill.id} />
        <Field label="Amount"><input name="amount" defaultValue={String(bill.amount ?? "")} className={fieldClass} /></Field>
        <Field label="Due date"><input name="dueDate" type="date" defaultValue={String(bill.dueDate ?? "").slice(0, 10)} className={fieldClass} /></Field>
        <Field label="Category"><input name="category" defaultValue={String(bill.category ?? "")} className={fieldClass} /></Field>
        <Field label="Consumer number"><input name="consumerNumber" defaultValue={String(bill.consumerNumber ?? "")} className={fieldClass} /></Field>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save bill"}</Button>
      </form>
      <form action={deleteBill} className="mt-3">
        <input type="hidden" name="id" value={bill.id} />
        <Button type="submit" variant="secondary">Remove bill</Button>
      </form>
    </details>
  );
}

export function RepairEditor({ repair }: { repair: NamedRecord }) {
  const [state, action, pending] = useActionState(updateRepair, idleForm);
  return (
    <details className="mt-4 rounded-[22px] bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold text-navy"><Phrase text="Edit" /></summary>
      <form action={action} className="mt-4 grid gap-3">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={repair.id} />
        <Field label="Description"><textarea name="description" defaultValue={String(repair.description ?? "")} className={`${fieldClass} h-24 py-3`} /></Field>
        <Field label="Category"><input name="category" defaultValue={String(repair.category ?? "")} className={fieldClass} /></Field>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save repair"}</Button>
      </form>
    </details>
  );
}

export function ExpenseEditor({ expense }: { expense: NamedRecord }) {
  const [state, action, pending] = useActionState(updateExpense, idleForm);
  return (
    <li className="rounded-2xl bg-card px-4 py-3 text-sm">
      <p className="font-semibold text-navy">{String(expense.category ?? "Expense")} · {String(expense.amount ?? "")}</p>
      <p className="mt-1 text-muted">{String(expense.incurredOn ?? "").slice(0, 10)} · {String(expense.description ?? "")}</p>
      <details className="mt-2">
        <summary className="cursor-pointer font-semibold text-accent-ink"><Phrase text="Edit or remove" /></summary>
        <form action={action} className="mt-3 grid gap-3">
          <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
          <input type="hidden" name="id" value={expense.id} />
          <input name="category" defaultValue={String(expense.category ?? "")} className={fieldClass} />
          <input name="amount" defaultValue={String(expense.amount ?? "")} className={fieldClass} />
          <input name="incurredOn" type="date" defaultValue={String(expense.incurredOn ?? "").slice(0, 10)} className={fieldClass} />
          <input name="description" defaultValue={String(expense.description ?? "")} className={fieldClass} />
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save expense"}</Button>
        </form>
        <form action={deleteExpense} className="mt-2">
          <input type="hidden" name="id" value={expense.id} />
          <button className="text-sm font-semibold text-notice-err"><Phrase text="Remove" /></button>
        </form>
      </details>
    </li>
  );
}

export function DocumentEditor({ document }: { document: NamedRecord }) {
  const [state, action, pending] = useActionState(updateDocument, idleForm);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-navy"><Phrase text="Edit or remove" /></summary>
      <form action={action} className="mt-3 grid gap-2">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={document.id} />
        <input name="title" defaultValue={String(document.title ?? "")} className={fieldClass} />
        <input name="category" defaultValue={String(document.category ?? "")} className={fieldClass} />
        <input name="expiresAt" type="date" defaultValue={String(document.expiresAt ?? "").slice(0, 10)} className={fieldClass} />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save document"}</Button>
      </form>
      <form action={deleteDocument} className="mt-2">
        <input type="hidden" name="id" value={document.id} />
        <button className="text-sm font-semibold text-notice-err"><Phrase text="Remove" /></button>
      </form>
    </details>
  );
}

export function InsuranceEditor({ policy }: { policy: NamedRecord }) {
  const [state, action, pending] = useActionState(updateInsurance, idleForm);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-navy"><Phrase text="Edit or remove" /></summary>
      <form action={action} className="mt-3 grid gap-2">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={policy.id} />
        <input name="providerName" defaultValue={String(policy.providerName ?? "")} className={fieldClass} />
        <input name="policyNumber" defaultValue={String(policy.policyNumber ?? "")} className={fieldClass} />
        <input name="startDate" type="date" defaultValue={String(policy.startDate ?? "").slice(0, 10)} className={fieldClass} />
        <input name="endDate" type="date" defaultValue={String(policy.endDate ?? "").slice(0, 10)} className={fieldClass} />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save insurance"}</Button>
      </form>
      <form action={deleteInsurance} className="mt-2">
        <input type="hidden" name="id" value={policy.id} />
        <button className="text-sm font-semibold text-notice-err"><Phrase text="Remove" /></button>
      </form>
    </details>
  );
}

const managerPermissionLabels: Record<string, string> = {
  TENANT_DETAILS: "Tenant details",
  MANAGE_PROPERTY: "Manage property",
  INVITE_TENANTS: "Invite tenants",
  VIEW_AGREEMENTS: "View agreements",
  MANAGE_AGREEMENTS: "Manage agreements",
  RENT: "Rent",
  REPAIRS: "Repairs",
  OWNER_FINANCES: "Owner finances",
};

export function AssignmentEditor({ assignment, properties }: { assignment: NamedRecord; properties: NamedRecord[] }) {
  const [state, action, pending] = useActionState(updateAssignment, idleForm);
  const chosenProperties = new Set((Array.isArray(assignment.propertyIds) ? assignment.propertyIds : []).map(String));
  const chosenPermissions = new Set((Array.isArray(assignment.permissions) ? assignment.permissions : []).map(String));
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-accent-ink"><Phrase text="Edit or remove" /></summary>
      <form action={action} className="mt-3 grid gap-2">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={assignment.id} />
        {properties.map((property) => (
          <label key={property.id} className="flex items-center gap-2 text-sm text-navy">
            <input type="checkbox" name="propertyIds" value={property.id} defaultChecked={chosenProperties.has(property.id)} />
            {String(property.visibleCode || property.name || property.id)}
          </label>
        ))}
        {Object.entries(managerPermissionLabels).map(([permission, label]) => (
          <label key={permission} className="flex items-center gap-2 text-sm text-navy">
            <input type="checkbox" name="permissions" value={permission} defaultChecked={chosenPermissions.has(permission)} />
            <Phrase text={label} />
          </label>
        ))}
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save assignment"}</Button>
      </form>
      <form action={deleteAssignment} className="mt-2">
        <input type="hidden" name="id" value={assignment.id} />
        <button className="text-sm font-semibold text-notice-err"><Phrase text="Remove" /></button>
      </form>
    </details>
  );
}

export function RentScheduleEditor({ tenancyId, amount, dueDay, graceDays }: { tenancyId: string; amount: string; dueDay: string; graceDays: string }) {
  const [state, action, pending] = useActionState(updateRentSchedule, idleForm);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-accent-ink"><Phrase text="Edit schedule" /></summary>
      <form action={action} className="mt-3 grid gap-2">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="tenancyId" value={tenancyId} />
        <Field label="Monthly amount"><input name="amount" defaultValue={amount} className={fieldClass} /></Field>
        <Field label="Due day"><input name="dueDay" type="number" min={1} max={28} defaultValue={dueDay} className={fieldClass} /></Field>
        <Field label="Grace days"><input name="graceDays" type="number" min={0} max={28} defaultValue={graceDays} className={fieldClass} /></Field>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save schedule"}</Button>
      </form>
    </details>
  );
}

export function RentRecordEditor({ record }: { record: NamedRecord }) {
  const [state, action, pending] = useActionState(updateRentRecord, idleForm);
  return (
    <details className="mt-4 rounded-[22px] bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold text-navy"><Phrase text="Edit this month" /></summary>
      <form action={action} className="mt-4 grid gap-3">
        <Notice message={state.message} tone={state.status === "success" ? "ok" : "error"} />
        <input type="hidden" name="id" value={record.id} />
        <Field label="Amount due"><input name="amountDue" defaultValue={String(record.amountDue ?? record.amount ?? "")} className={fieldClass} /></Field>
        <Field label="Note"><input name="note" defaultValue={String(record.note ?? "")} className={fieldClass} /></Field>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save rent record"}</Button>
      </form>
    </details>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm text-navy">
      <input name={name} type="checkbox" defaultChecked={defaultChecked} />
      <Phrase text={label} />
    </label>
  );
}
