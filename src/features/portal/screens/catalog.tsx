import Link from "next/link";
import { connection } from "next/server";
import {
  changeTenancy,
  confirmHandover,
  decideBillProof,
  decideProof,
  deleteChatMessage,
  deletePropertyMedia,
  extractDocument,
  withdrawRentPayment,
  logoutAll,
  markChatRead,
  markNotificationRead,
  openSubscriptionInvoice,
  recalculateSubscription,
  remindRent,
  respondAssignment,
  revokeInvitation,
  revokeSession,
  transitionRepair,
} from "@/features/portal/actions";
import { asList, portalCall } from "@/features/portal/api";
import { readAvatarDataUrl } from "@/features/portal/avatar";
import { ThemeChoiceControl } from "@/components/theme/theme-toggle";
import { PortalIcon } from "@/features/portal/components/icons";
import { linksFor } from "@/features/portal/nav";
import { linkText, portalCopy } from "@/features/portal/portal-copy";
import { OpenInviteForm } from "@/features/portal/components/invite-tools";
import { SignOutLink, WebPush } from "@/features/portal/components/web-push";
import { readOnboarding, readPortalProfile } from "@/features/portal/session";
import type { NamedRecord, PortalProfile } from "@/features/portal/types";
import {
  AgreementCreateForm,
  AgreementDeleteForm,
  AgreementEditForm,
  BillPayForm,
  BillProofForm,
  ChatEditForm,
  DeactivateForm,
  DocumentForm,
  HandoverItemForm,
  InspectionExtraForms,
  OrganizationForms,
  PhoneForms,
  DeletePropertyForm,
  PropertyEditForm,
  PropertyMediaForm,
  RentGenerateForm,
  RentProofForm,
  RepairFileForm,
  SupportForm,
  TransferForm,
} from "../components/api-forms";
import {
  AgreementForms,
  AssignmentEditor,
  AssistantForm,
  BillEditor,
  BillForm,
  ChatForm,
  DepositForm,
  DocumentEditor,
  ExpenseEditor,
  ExpenseForm,
  HandoverForm,
  InspectionForm,
  IdentityDecisionForm,
  IdentityForm,
  InsuranceEditor,
  InsuranceForm,
  TenantIdentityForm,
  InviteForm,
  ManagerForm,
  PaymentForm,
  PropertyForm,
  RentRecordEditor,
  RentScheduleEditor,
  RepairEditor,
  ReminderForm,
  RentScheduleReminderForm,
  RepairForm,
  SettingsForm,
} from "../components/work-forms";
import { money } from "../components/home-screen";
import { PropertyPhoto } from "../components/loader";
import { Phrase } from "../components/phrase";
import { BackLink, Chip, EmptyState, MoneyCard, Notice, PageTitle, RecordLink, Screen, StatRow, labelize, statusTone } from "../components/ui";

export async function PropertiesScreen({ rentStatus }: { rentStatus?: string }) {
  const profile = await readPortalProfile();
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>(rentStatus ? `/properties?rentStatus=${encodeURIComponent(rentStatus)}` : "/properties");
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  const tenant = profile?.activeRole === "TENANT";
  const me = tenant ? await portalCall<{ tenantProfile?: { category?: string } }>("/users/me") : null;
  const category = me && me.ok ? me.data.tenantProfile?.category : undefined;
  const title = tenant
    ? category === "BUSINESS"
      ? `${copy.properties} (${rows.length})`
      : copy.properties
    : copy.properties;
  return (
    <Screen>
      <PageTitle
        kicker="PROPERTIES"
        title={title}
        action={
          tenant ? undefined : (
            <Link href="/portal/properties/new" className="text-sm font-semibold text-accent-ink">
              {copy.add}
            </Link>
          )
        }
      />
      {!result.ok ? <Notice message={result.message} /> : null}
      <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold">
        {[
          ["", "All"],
          ["DUE", "Rent due"],
          ["OVERDUE", "Overdue"],
          ["DUE,OVERDUE", "Due or overdue"],
        ].map(([value, name]) => (
          <Link
            key={name}
            href={value ? `/portal/properties?rentStatus=${value}` : "/portal/properties"}
            className={`rounded-full px-3 py-2 ${(rentStatus ?? "") === value ? "bg-accent text-white" : "bg-card text-navy"}`}
          >
            {name}
          </Link>
        ))}
      </div>
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((property) => (
            <li key={property.id}>
              <RecordLink
                href={`/portal/properties/${property.id}`}
                mark={String(property.propertyType ?? property.visibleCode ?? "P")}
                title={`${property.visibleCode ?? ""} ${property.name ?? "Property"}`.trim()}
                subtitle={[placeName(property.city), placeName(property.country), property.area, property.addressLine].filter(Boolean).join(" · ")}
                status={String(property.status ?? "")}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={rentStatus ? "No properties in that rent status" : "No properties yet"}
          body={rentStatus ? "A property appears here when one of its rent records is due or overdue." : "Add a house, apartment, shop, or office. The visible code, such as R-1000, is assigned when it is saved."}
          href={rentStatus ? undefined : "/portal/properties/new"}
          label={rentStatus ? undefined : copy.addProperty}
        />
      )}
    </Screen>
  );
}

export async function NewPropertyScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const [countries, units, currencies, organizations, nextCode] = await Promise.all([
    portalCall<unknown>("/countries", { auth: false }),
    portalCall<unknown>("/measurement-units"),
    portalCall<unknown>("/currencies"),
    portalCall<unknown>("/organizations"),
    portalCall<{ visibleCode?: string; estimate?: boolean }>("/properties/next-code"),
  ]);
  const countryRows = asList<NamedRecord>(countries.ok ? countries.data : []);
  const pakistan = countryRows.find(
    (country) => String(country.iso2 ?? "") === "PK" || String(country.name ?? "").toLowerCase() === "pakistan",
  );
  const cities = pakistan
    ? await portalCall<unknown>(`/countries/${pakistan.id}/cities`, { auth: false })
    : { ok: true as const, data: [] };
  return (
    <Screen>
      <BackLink href="/portal/properties" />
      <PageTitle kicker="STEP 1 OF 3" title={copy.addProperty} />
      <p className="mb-4 text-sm leading-6 text-muted">
        Choose the type, then the country, city, and local size. The permanent id stays hidden. The visible code is generated for you.
        {nextCode.ok && nextCode.data.visibleCode ? ` The next code is estimated as ${nextCode.data.visibleCode}. The saved property gets the code from the create response.` : ""}
      </p>
      {!countries.ok ? <Notice message={countries.message} /> : null}
      <PropertyForm
        countries={countryRows}
        cities={asList<NamedRecord>(cities.ok ? cities.data : [])}
        units={asList<NamedRecord>(units.ok ? units.data : [])}
        currencies={asList<NamedRecord>(currencies.ok ? currencies.data : [])}
        organizations={asList<NamedRecord>(organizations.ok ? organizations.data : [])}
        pakistanId={pakistan?.id}
      />
    </Screen>
  );
}

export async function PropertyDetailScreen({ id, notice }: { id: string; notice?: string }) {
  const profile = await readPortalProfile();
  const [property, tenancies, invitations] = await Promise.all([
    portalCall<NamedRecord>(`/properties/${id}`),
    portalCall<unknown>(`/tenancies?propertyId=${id}`),
    portalCall<unknown>(`/tenancies/invitations?propertyId=${id}`),
  ]);
  if (!property.ok) {
    return (
      <Screen>
        <BackLink href="/portal/properties" />
        <Notice message={property.message} />
      </Screen>
    );
  }
  const item = property.data;
  const related = asList<NamedRecord>(tenancies.ok ? tenancies.data : []);
  const pendingInvites = asList<NamedRecord>(invitations.ok ? invitations.data : []).filter((row) => row.direction !== "incoming");
  const ownerView = profile?.activeRole !== "TENANT";
  const detailResults = await Promise.all(related.map((row) => portalCall<NamedRecord>(`/tenancies/${row.id}`)));
  const details = detailResults.flatMap((detail) => (detail.ok ? [detail.data] : []));
  return (
    <Screen>
      <BackLink href="/portal/properties" />
      {notice ? <Notice message={notice} /> : null}
      <p className="text-xs font-semibold tracking-[0.16em] text-accent-ink">{String(item.visibleCode ?? item.propertyType ?? "")}</p>
      <h1 className="mt-1 text-2xl font-semibold text-navy">{String(item.name ?? "Property")}</h1>
      <div className="mt-3">
        <Chip tone={statusTone(String(item.status ?? ""))}>{labelize(String(item.status ?? "vacant"))}</Chip>
      </div>
      <dl className="mt-5 grid gap-3 rounded-[24px] bg-card p-4 text-sm">
        <Fact label="Country" value={placeName(item.country) || "—"} />
        <Fact label="City" value={placeName(item.city) || "—"} />
        <Fact label="Address" value={String(item.addressLine ?? "")} />
        <Fact label="Area" value={String(item.area ?? item.region ?? "—")} />
        <Fact label="Size" value={[item.sizeValue, item.measurementUnitCode].filter(Boolean).join(" ") || "—"} />
        <Fact label="Insurance required" value={item.tenantInsuranceRequired ? "On" : "Off"} />
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-semibold lg:grid-cols-4">
        {ownerView ? <Link className="rounded-2xl bg-card px-4 py-3 text-center leading-5 text-navy" href="/portal/invitations">Invite tenant</Link> : null}
        <Link className="rounded-2xl bg-card px-4 py-3 text-center leading-5 text-navy" href="/portal/rent">Rent</Link>
        <Link className="rounded-2xl bg-card px-4 py-3 text-center leading-5 text-navy" href="/portal/bills">Bills</Link>
        <Link className="rounded-2xl bg-card px-4 py-3 text-center leading-5 text-navy" href="/portal/repairs/new">Report a repair</Link>
      </div>
      <PropertyPhotos media={item.media} propertyId={id} />
      {ownerView ? (
        <>
          <PropertyMediaForm id={id} />
          <PropertyEditForm property={item} />
          <TransferForm id={id} />
          <DeletePropertyForm id={id} />
        </>
      ) : null}
      <h2 className="mt-6 text-lg font-semibold text-navy">{ownerView ? "Tenancies" : "Your tenancy"}</h2>
      <ul className="mt-3 grid gap-3">
        {details.length ? details.map((tenancy) => (
          <li key={tenancy.id} className="rounded-[22px] bg-card px-4 py-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold text-navy">{labelize(String(tenancy.status ?? "Tenancy"))}</p>
              <Chip tone={statusTone(String(tenancy.status ?? ""))}>{labelize(String(tenancy.status ?? ""))}</Chip>
            </div>
            <TenancyFacts tenancy={tenancy} ownerView={ownerView} propertyId={id} />
            {ownerView && tenancy.tenant ? <TenantIdentityForm tenancyId={String(tenancy.id)} propertyId={id} /> : null}
            {ownerView ? <TenancyButtons id={String(tenancy.id)} propertyId={id} /> : null}
          </li>
        )) : <li className="text-sm text-muted">No tenancy on this property yet.</li>}
      </ul>
      {ownerView && pendingInvites.length ? (
        <>
          <h2 className="mt-6 text-lg font-semibold text-navy">Pending invitations</h2>
          <ul className="mt-3 grid gap-2">
            {pendingInvites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 text-sm">
                <span>
                  <span className="block font-semibold text-navy">{String(invite.tenantName || invite.channel || "Invite")}</span>
                  <span className="text-muted">{String(invite.expiresAt ?? "")}</span>
                  {invite.reviewMessage ? <span className="mt-1 block text-navy">Tenant asked to check: {String(invite.reviewMessage)}</span> : null}
                </span>
                <form action={revokeInvitation}>
                  <input type="hidden" name="id" value={String(invite.id)} />
                  <input type="hidden" name="returnTo" value={`/portal/properties/${id}`} />
                  <button className="font-semibold text-notice-err"><Phrase text="Revoke" /></button>
                </form>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Screen>
  );
}

export async function RentScreen() {
  await connection();
  const profile = await readPortalProfile();
  const copy = portalCopy((await readOnboarding()).language);
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const monthStart = `${today.slice(0, 8)}01`;
  const [summary, records, rent, receipts, properties, tenancies] = await Promise.all([
    portalCall<NamedRecord>(`/rent/summary?month=${month}`),
    portalCall<unknown>("/rent/records?pageSize=50&sort=dueDate:desc"),
    portalCall<unknown>("/rent/obligations"),
    portalCall<unknown>("/rent/receipts?pageSize=5"),
    portalCall<unknown>("/properties"),
    portalCall<unknown>("/tenancies"),
  ]);
  const propertiesById = new Map(asList<NamedRecord>(properties.ok ? properties.data : []).map((item) => [item.id, item]));
  const recordRows = records.ok ? asList<NamedRecord>(records.data) : [];
  const rows = recordRows.length || records.ok ? recordRows : asList<NamedRecord>(rent.ok ? rent.data : []);
  const tenancyRows = asList<NamedRecord>(tenancies.ok ? tenancies.data : []).filter((item) => item.status === "ACTIVE").slice(0, 6);
  const schedules = await Promise.all(tenancyRows.map((tenancy) => portalCall<NamedRecord>(`/tenancies/${tenancy.id}/rent-schedule`)));
  const ownerSummary = summary.ok && summary.data.expected != null;
  const nextDue = summary.ok && summary.data.nextDue && typeof summary.data.nextDue === "object" ? (summary.data.nextDue as NamedRecord) : null;
  return (
    <Screen>
      <PageTitle
        kicker="RENT"
        title={copy.rent}
        action={
          <a className="text-sm font-semibold text-accent-ink" href={`/portal/export/statement?from=${monthStart}&to=${today}&format=csv`}>
            Export
          </a>
        }
      />
      {!records.ok && !rent.ok ? <Notice message={records.message || rent.message} /> : null}
      {ownerSummary ? (
        <>
          <MoneyCard
            label="Collected this month"
            amount={money(String(summary.data.collected ?? 0))}
            detail={`Expected ${money(String(summary.data.expected ?? 0))} · outstanding ${money(String(summary.data.outstanding ?? 0))}`}
          />
          <StatRow items={[
            { label: "Expected", value: money(String(summary.data.expected ?? 0)) },
            { label: "To review", value: String(Number(summary.data.pendingReviewCount ?? 0)) },
            { label: "Overdue", value: String(Number(summary.data.overdueCount ?? 0)) },
          ]} />
        </>
      ) : null}
      {nextDue ? (
        <div className="mb-4">
          <RecordLink
            href={`/portal/rent/${nextDue.id}`}
            mark="R"
            title="Next rent due"
            subtitle={`Due ${String(nextDue.dueDate ?? "")}`}
            amount={money(String(nextDue.amountRemaining ?? nextDue.amountDue ?? ""))}
            status={String(nextDue.status ?? "")}
          />
        </div>
      ) : null}
      {schedules.some((item) => item.ok) ? (
        <ul className="mb-4 grid gap-3">
          {schedules.map((item, index) => item.ok ? (
            <li key={String(item.data.id)} className="rounded-[22px] bg-card p-4 text-sm">
              <p className="font-semibold text-navy">{money(String(item.data.amount ?? ""))} · due day {String(item.data.dueDay ?? "")}</p>
              <p className="mt-1 text-muted">Grace {String(item.data.graceDays ?? 0)} days · {String(item.data.startDate ?? "")} to {String(item.data.endDate ?? "open")}</p>
              {profile?.activeRole === "TENANT" ? null : (
                <RentScheduleEditor tenancyId={String(item.data.tenancyId ?? tenancyRows[index]?.id ?? "")} amount={String(item.data.amount ?? "")} dueDay={String(item.data.dueDay ?? "")} graceDays={String(item.data.graceDays ?? 0)} />
              )}
            </li>
          ) : <li key={tenancyRows[index]?.id ?? index} className="text-sm text-muted">{item.message}</li>)}
        </ul>
      ) : null}
      {profile?.activeRole === "TENANT" ? null : <RentGenerateForm tenancies={asList(tenancies.ok ? tenancies.data : [])} />}
      <div className="mb-4 flex gap-2 text-xs font-semibold">
        <a className="rounded-full bg-card px-3 py-2 text-navy" href={`/portal/export/statement?from=${monthStart}&to=${today}&format=pdf`}>PDF</a>
        <a className="rounded-full bg-card px-3 py-2 text-navy" href={`/portal/export/statement?from=${monthStart}&to=${today}&format=xls`}>Excel</a>
        <a className="rounded-full bg-card px-3 py-2 text-navy" href={`/portal/export/statement?from=${monthStart}&to=${today}&format=csv`}>CSV</a>
      </div>
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((row) => {
            const nested = row.property && typeof row.property === "object" ? (row.property as NamedRecord) : null;
            const property = nested ?? propertiesById.get(String(row.propertyId));
            const period = row.periodStart ? String(row.periodStart).slice(0, 7) : `${monthName(row.periodMonth)} ${row.periodYear ?? ""}`;
            return (
              <li key={row.id}>
                <RecordLink
                  href={`/portal/rent/${row.id}`}
                  mark={String(property?.visibleCode ?? property?.propertyType ?? "R")}
                  title={`${property?.visibleCode ?? ""} ${property?.name ?? "Rent"}`.trim()}
                  subtitle={`${period} · due ${row.dueDate ?? ""}${row.amountRemaining != null ? ` · left ${money(String(row.amountRemaining))}` : ""}`.trim()}
                  amount={money(String(row.amountDue ?? row.amount ?? ""))}
                  status={String(row.status ?? "")}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No rent periods" body="Rent periods appear after a tenancy is active and a schedule is generated." />
      )}
      <h2 className="mt-6 text-lg font-semibold text-navy">Receipts</h2>
      {receipts.ok && asList<NamedRecord>(receipts.data).length ? (
        <ul className="mt-3 grid gap-2">
          {asList<NamedRecord>(receipts.data).map((receipt) => (
            <li key={receipt.id} className="flex items-center justify-between rounded-2xl bg-card px-4 py-3 text-sm">
              <span className="text-navy">{String(receipt.number ?? "Receipt")} · {money(String(receipt.amount ?? ""))}</span>
              <a className="font-semibold text-accent-ink" href={`/portal/files/rent/receipts/${receipt.id}/download`}>Open</a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">Approved payments appear here with a receipt.</p>
      )}
    </Screen>
  );
}

export async function RentDetailScreen({ id, role, notice }: { id: string; role: PortalProfile["activeRole"]; notice?: string }) {
  const copy = portalCopy((await readOnboarding()).language);
  const [record, timeline, obligations] = await Promise.all([
    portalCall<NamedRecord>(`/rent/records/${id}`),
    portalCall<unknown>(`/rent/records/${id}/timeline`),
    portalCall<unknown>("/rent/obligations"),
  ]);
  const fallback = asList<NamedRecord>(obligations.ok ? obligations.data : []).find((item) => item.id === id);
  const row = record.ok ? record.data : fallback;
  if (!row) {
    return (
      <Screen>
        <BackLink href="/portal/rent" />
        <Notice message={record.ok || obligations.ok ? "That rent period was not found." : record.message} />
      </Screen>
    );
  }
  const transactions = Array.isArray(row.payments)
    ? (row.payments as NamedRecord[])
    : Array.isArray(row.transactions) ? (row.transactions as NamedRecord[]) : [];
  const events = timeline.ok ? asList<NamedRecord>(timeline.data) : [];
  const kicker = row.periodStart ? String(row.periodStart).slice(0, 7) : `${monthName(row.periodMonth)} ${row.periodYear ?? ""}`;
  return (
    <Screen>
      <BackLink href="/portal/rent" />
      {notice ? <Notice message={notice} /> : null}
      <PageTitle title={copy.rent} kicker={kicker} />
      <div className="rounded-[24px] bg-card p-4">
        <p className="text-3xl font-semibold text-navy">{money(String(row.amountDue ?? row.amount ?? ""))}</p>
        <p className="mt-1 text-sm text-muted">
          Paid {money(String(row.amountPaid ?? row.confirmedAmount ?? 0))} · pending {money(String(row.amountPending ?? 0))} · remaining {money(String(row.amountRemaining ?? row.remaining ?? 0))} · due {String(row.dueDate ?? "")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip tone={statusTone(String(row.status ?? ""))} celebrate={String(row.status ?? "").toUpperCase().includes("PAID")}>{labelize(String(row.status ?? ""))}</Chip>
          {row.isOverdue ? <Chip tone="overdue">Overdue {String(row.daysOverdue ?? "")} days</Chip> : null}
        </div>
      </div>
      {role === "OWNER" ? (
        <form action={remindRent} className="mt-4">
          <input type="hidden" name="id" value={id} />
          <button className="h-11 rounded-full bg-accent px-5 text-sm font-medium text-white">Send reminder</button>
        </form>
      ) : null}
      <h2 className="mt-6 text-lg font-semibold text-navy">Payments and proofs</h2>
      <ul className="mt-3 grid gap-3">
        {transactions.length ? transactions.map((transaction) => {
          const proof = transaction.proof && typeof transaction.proof === "object" ? (transaction.proof as NamedRecord) : null;
          const proofId = proof?.id ?? (["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED"].includes(String(transaction.status)) ? transaction.id : "");
          const receipt = transaction.receipt && typeof transaction.receipt === "object" ? (transaction.receipt as NamedRecord) : null;
          return (
            <li key={String(transaction.id)} className="rounded-[22px] bg-card p-4 text-sm">
              <p className="font-semibold text-navy">{money(String(transaction.amount ?? ""))} · {String(transaction.method ?? "")}</p>
              <p className="mt-1 text-muted">{labelize(String(transaction.status ?? ""))}{transaction.paidOn ? ` · ${transaction.paidOn}` : ""}</p>
              {transaction.file || proof ? <a className="mt-2 inline-block font-semibold text-accent-ink" href={`/portal/files/rent/payments/${proofId || transaction.id}/download`}>Open file</a> : null}
              {receipt?.id ? <a className="mt-2 ml-3 inline-block font-semibold text-accent-ink" href={`/portal/files/rent/receipts/${receipt.id}/download`}>Receipt</a> : null}
              {role === "TENANT" && String(transaction.status) === "SUBMITTED" ? (
                <form action={withdrawRentPayment} className="mt-2">
                  <input type="hidden" name="id" value={String(proofId || transaction.id)} />
                  <input type="hidden" name="recordId" value={id} />
                  <button className="font-semibold text-notice-err"><Phrase text="Withdraw proof" /></button>
                </form>
              ) : null}
              {proofId && role !== "TENANT" && ["SUBMITTED", "UNDER_REVIEW"].includes(String(transaction.status ?? proof?.status ?? "")) ? (
                <form action={decideProof} className="mt-3 grid gap-2">
                  <input type="hidden" name="proofId" value={String(proofId)} />
                  <input type="hidden" name="obligationId" value={id} />
                  <input name="notes" placeholder="Note for the tenant" className="h-11 rounded-2xl border border-line px-3" />
                  <div className="flex gap-2">
                    <button name="intent" value="approve" className="h-10 rounded-full bg-accent px-4 text-white">Approve</button>
                    <button name="intent" value="reject" className="h-10 rounded-full bg-alert-soft px-4 text-notice-err">Reject</button>
                  </div>
                </form>
              ) : null}
            </li>
          );
        }) : <li className="text-sm text-muted">No payment has been recorded for this period.</li>}
      </ul>
      {events.length ? (
        <>
          <h2 className="mt-6 text-lg font-semibold text-navy">Timeline</h2>
          <ul className="mt-3 grid gap-2">
            {events.map((event) => {
              const actor = event.actor && typeof event.actor === "object" ? (event.actor as NamedRecord) : null;
              const name = [actor?.firstName, actor?.lastName].filter(Boolean).join(" ");
              return (
                <li key={String(event.id ?? event.at)} className="rounded-2xl bg-card px-4 py-3 text-sm">
                  <p className="font-semibold text-navy">{labelize(String(event.type ?? ""))}</p>
                  <p className="mt-1 text-muted">{String(event.at ?? "")}{name ? ` · ${name}` : ""}{event.amount ? ` · ${money(String(event.amount))}` : ""}</p>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <div className="mt-6 grid gap-6">
        <div>
          <h2 className="mb-3 text-lg font-semibold text-navy">Upload proof</h2>
          <RentProofForm id={id} remaining={String(row.amountRemaining ?? row.remaining ?? row.amountDue ?? row.amount ?? "")} />
        </div>
        {role !== "TENANT" ? (
          <div>
            <h2 className="mb-3 text-lg font-semibold text-navy">Record a confirmed payment</h2>
            <PaymentForm id={id} remaining={String(row.amountRemaining ?? row.remaining ?? row.amountDue ?? row.amount ?? "")} />
            <RentRecordEditor record={row} />
          </div>
        ) : null}
      </div>
    </Screen>
  );
}

export async function BillsScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>("/bills");
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  return (
    <Screen>
      <PageTitle kicker="BILLS" title={copy.bills} action={<Link href="/portal/bills/new" className="text-sm font-semibold text-accent-ink">{copy.add}</Link>} />
      {!result.ok ? <Notice message={result.message} /> : null}
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((bill) => (
            <li key={bill.id}>
              <RecordLink
                href={`/portal/bills/${bill.id}`}
                mark={String(bill.category ?? "B")}
                title={labelize(String(bill.category ?? "Bill"))}
                subtitle={bill.dueDate ? `Due ${bill.dueDate}` : String(bill.consumerNumber ?? "")}
                amount={money(bill.amount)}
                status={String(bill.status ?? "")}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No bills" body="Fetch a utility bill or enter one. Fetching and paying stay separate." href="/portal/bills/new" label="Add a bill" />
      )}
    </Screen>
  );
}

export async function NewBillScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const [properties, providers] = await Promise.all([
    portalCall<unknown>("/properties"),
    portalCall<unknown>("/utility-providers"),
  ]);
  return (
    <Screen>
      <BackLink href="/portal/bills" />
      <PageTitle title={copy.bills} />
      <BillForm properties={asList(properties.ok ? properties.data : [])} providers={asList(providers.ok ? providers.data : [])} />
    </Screen>
  );
}

export async function BillDetailScreen({ id, role, notice }: { id: string; role: PortalProfile["activeRole"]; notice?: string }) {
  const [result, paymentStatus] = await Promise.all([
    portalCall<NamedRecord>(`/bills/${id}`),
    portalCall<{ provider?: string; live?: boolean; message?: string }>("/payments/status", { auth: false }),
  ]);
  if (!result.ok) {
    return <Screen><BackLink href="/portal/bills" /><Notice message={result.message} /></Screen>;
  }
  const bill = result.data;
  const proofs = Array.isArray(bill.proofs) ? (bill.proofs as NamedRecord[]) : [];
  return (
    <Screen>
      <BackLink href="/portal/bills" />
      {notice ? <Notice message={notice} /> : null}
      <PageTitle title={labelize(String(bill.category ?? "Bill"))} />
      <div className="rounded-[24px] bg-card p-4">
        <p className="text-3xl font-semibold text-navy">{money(bill.amount)}</p>
        <p className="mt-2 text-sm text-muted">Due {String(bill.dueDate ?? "—")} · {String(bill.consumerNumber ?? "No consumer number")}</p>
        <div className="mt-3"><Chip tone={statusTone(String(bill.status ?? ""))}>{labelize(String(bill.status ?? "issued"))}</Chip></div>
      </div>
      {paymentStatus.ok ? <p className="mt-4 text-sm leading-6 text-muted">{paymentStatus.data.message}</p> : null}
      <BillPayForm id={id} />
      <h2 className="mt-6 text-lg font-semibold text-navy">Proofs</h2>
      <ul className="mt-3 grid gap-3">
        {proofs.map((proof) => (
          <li key={proof.id} className="rounded-[22px] bg-card p-4 text-sm">
            <a className="font-semibold text-accent-ink" href={`/portal/files/bills/proofs/${proof.id}/download`}>Download proof</a>
            <p className="mt-1 text-muted">{labelize(String(proof.status ?? ""))}</p>
            {role === "OWNER" ? (
              <form action={decideBillProof} className="mt-3 grid gap-2">
                <input type="hidden" name="proofId" value={proof.id} />
                <input type="hidden" name="billId" value={id} />
                <input name="notes" placeholder="Required when rejecting" className="h-11 rounded-2xl border border-line px-3" />
                <div className="flex gap-2">
                  <button name="intent" value="approve" className="h-10 rounded-full bg-accent px-4 text-white">Approve</button>
                  <button name="intent" value="reject" className="h-10 rounded-full bg-alert-soft px-4 text-notice-err">Reject</button>
                </div>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      <BillProofForm id={id} amount={String(bill.amount ?? "")} />
      {role !== "TENANT" ? <BillEditor bill={bill} /> : null}
    </Screen>
  );
}

export async function RepairsScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>("/maintenance");
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  return (
    <Screen>
      <PageTitle kicker="REPAIRS" title={copy.repairs} action={<Link href="/portal/repairs/new" className="text-sm font-semibold text-accent-ink">{copy.reportIssue}</Link>} />
      {!result.ok ? <Notice message={result.message} /> : null}
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <RecordLink href={`/portal/repairs/${row.id}`} mark={String(row.category ?? "R")} title={String(row.description ?? "Repair").slice(0, 72)} subtitle={labelize(String(row.category ?? ""))} status={String(row.status ?? "NEW")} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No repairs" body="A tenant report moves from New to Approved, Assigned, In progress, and Completed." href="/portal/repairs/new" label="Report an issue" />
      )}
    </Screen>
  );
}

export async function NewRepairScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const properties = await portalCall<unknown>("/properties");
  return (
    <Screen>
      <BackLink href="/portal/repairs" />
      <PageTitle title={copy.reportIssue} />
      <RepairForm properties={asList(properties.ok ? properties.data : [])} />
    </Screen>
  );
}

export async function RepairDetailScreen({ id, role, notice }: { id: string; role: PortalProfile["activeRole"]; notice?: string }) {
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<NamedRecord>(`/maintenance/${id}`);
  if (!result.ok) return <Screen><BackLink href="/portal/repairs" /><Notice message={result.message} /></Screen>;
  const item = result.data;
  const next = ["NEW", "APPROVED", "ASSIGNED", "IN_PROGRESS", "COMPLETED"];
  return (
    <Screen>
      <BackLink href="/portal/repairs" />
      {notice ? <Notice message={notice} /> : null}
      <PageTitle title={copy.repairs} />
      <p className="text-sm leading-6 text-navy">{String(item.description ?? "")}</p>
      <div className="mt-3"><Chip tone={statusTone(String(item.status ?? ""))}>{labelize(String(item.status ?? "NEW"))}</Chip></div>
      {Array.isArray(item.attachments) ? (
        <ul className="mt-4 grid gap-2">
          {(item.attachments as NamedRecord[]).map((file) => (
            <li key={file.id}>
              <a className="text-sm font-semibold text-accent-ink" href={`/portal/files/maintenance/attachments/${file.id}/download`}>
                {String(file.originalName ?? "Attachment")}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <RepairFileForm id={id} />
      <RepairEditor repair={item} />
      {role === "OWNER" ? (
        <form action={transitionRepair} className="mt-5 grid gap-3">
          <input type="hidden" name="id" value={id} />
          <label className="grid gap-1 text-sm font-medium text-navy">
            Move to
            <select name="status" className="h-12 rounded-2xl border border-line bg-card px-3" defaultValue={String(item.status ?? "NEW")}>
              {next.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <input name="note" placeholder="Note" className="h-12 rounded-2xl border border-line bg-card px-3" />
          <button className="h-11 rounded-full bg-accent text-sm font-medium text-white">Update status</button>
        </form>
      ) : null}
    </Screen>
  );
}

export async function MoreScreen({ profile }: { profile: PortalProfile }) {
  const { language } = await readOnboarding();
  const copy = portalCopy(language);
  return (
    <Screen>
      <PageTitle kicker={profile.activeRole} title={copy.more} />
      <div className="mb-5"><ThemeChoiceControl /></div>
      <div className="mb-5"><OpenInviteForm compact /></div>
      <ul className="grid gap-2">
        {linksFor(profile.activeRole).map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="tilt-surface flex items-center gap-3 rounded-[22px] bg-card px-4 py-3.5 shadow-[0_8px_24px_rgba(18,48,92,0.05)]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
                <PortalIcon name={link.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-navy">{linkText(copy, link.href, link).label}</span>
                <span className="mt-0.5 block truncate text-sm text-muted">{linkText(copy, link.href, link).hint}</span>
              </span>
              <PortalIcon name="chevron" className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

export async function SimpleListScreen({
  title,
  kicker,
  path,
  empty,
  hrefFor,
}: {
  title: string;
  kicker: string;
  path: string;
  empty: string;
  hrefFor?: (row: NamedRecord) => string;
}) {
  const result = await portalCall<unknown>(path);
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  return (
    <Screen>
      <PageTitle kicker={kicker} title={title} />
      {!result.ok ? <Notice message={result.message} /> : null}
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <RecordLink
                href={hrefFor ? hrefFor(row) : "/portal/more"}
                mark={String(row.name ?? row.title ?? row.category ?? row.status ?? "•")}
                title={String(row.name ?? row.title ?? row.description ?? row.body ?? row.question ?? row.id)}
                subtitle={String(row.status ?? row.createdAt ?? row.email ?? "")}
                status={row.status ? String(row.status) : undefined}
              />
            </li>
          ))}
        </ul>
      ) : result.ok ? <EmptyState title={`No ${title.toLowerCase()}`} body={empty} /> : null}
    </Screen>
  );
}

export async function InvitationsScreen({ notice }: { notice?: string } = {}) {
  const copy = portalCopy((await readOnboarding()).language);
  const [invitations, properties] = await Promise.all([
    portalCall<unknown>("/tenancies/invitations"),
    portalCall<unknown>("/properties"),
  ]);
  const outgoing = asList<NamedRecord>(invitations.ok ? invitations.data : []).filter((row) => row.direction !== "incoming");
  return (
    <Screen>
      <PageTitle kicker="INVITE" title={copy.links["/portal/invitations"].label} />
      {notice ? <Notice message={notice} /> : null}
      <p className="mb-4 text-sm leading-6 text-muted">Send a contact invite, or share a secure link and its QR code. A pending invite can be revoked. Accept marks the tenancy accepted. The property becomes rented when you activate it.</p>
      {!invitations.ok ? <Notice message={invitations.message} /> : null}
      <InviteForm properties={asList(properties.ok ? properties.data : [])} />
      <h2 className="mt-6 text-lg font-semibold text-navy">Pending</h2>
      <ul className="mt-3 grid gap-2">
        {outgoing.length ? outgoing.map((invite) => (
          <li key={invite.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 text-sm">
            <span>
              <span className="block font-semibold text-navy">{String(invite.propertyName || invite.tenantName || "Invitation")}</span>
              <span className="text-muted">{labelize(String(invite.channel ?? ""))} · {String(invite.expiresAt ?? "")}</span>
              {invite.reviewMessage ? <span className="mt-1 block text-navy">Tenant asked to check: {String(invite.reviewMessage)}</span> : null}
            </span>
            <form action={revokeInvitation}>
              <input type="hidden" name="id" value={String(invite.id)} />
              <input type="hidden" name="returnTo" value="/portal/invitations" />
              <button className="font-semibold text-notice-err"><Phrase text="Revoke" /></button>
            </form>
          </li>
        )) : <li className="text-sm text-muted">No pending invitations.</li>}
      </ul>
    </Screen>
  );
}

export async function IdentityScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const [documents, me] = await Promise.all([
    portalCall<unknown>("/users/me/identity-documents"),
    portalCall<{ tenantProfile?: NamedRecord }>("/users/me"),
  ]);
  const rows = asList<NamedRecord>(documents.ok ? documents.data : []);
  const profile = me.ok ? me.data.tenantProfile : undefined;
  return (
    <Screen>
      <PageTitle kicker="IDENTITY" title={copy.identity} />
      <p className="mb-4 text-sm leading-6 text-muted">Add the number and a photo or PDF for each side. The file is stored encrypted. Your landlord can see the type, side, and verification status.</p>
      {!documents.ok ? <Notice message={documents.message} /> : null}
      <ul className="mb-6 grid gap-2">
        {rows.length ? rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-card px-4 py-3 text-sm">
            <span className="font-semibold text-navy">{labelize(String(row.documentType ?? ""))} · {labelize(String(row.side ?? ""))}</span>
            <span className="mt-1 block text-muted">{row.documentNumber ? String(row.documentNumber) : "Number hidden"} · {labelize(String(row.verificationStatus ?? "UNVERIFIED"))}</span>
            {row.rejectionReason ? <span className="mt-1 block text-navy">{String(row.rejectionReason)}</span> : null}
            <a className="mt-2 inline-block font-semibold text-accent-ink" href={`/portal/files/identity-documents/${row.id}/download`}>Open file</a>
          </li>
        )) : <li className="text-sm text-muted">No identity document yet.</li>}
      </ul>
      <IdentityForm documentNumber={String(rows.find((row) => row.documentNumber)?.documentNumber ?? "")} />
      <h2 className="mt-8 text-lg font-semibold text-navy">Emergency contact</h2>
      <p className="mb-3 text-sm text-muted">
        {profile?.emergencyContactName
          ? `${profile.emergencyContactName} · ${profile.emergencyContactRelationship ?? ""} · ${profile.emergencyContactPhone ?? ""}`
          : "Add the contact from Settings."}
      </p>
      <Link href="/portal/settings" className="text-sm font-semibold text-accent-ink">Edit in settings</Link>
    </Screen>
  );
}

export async function AgreementsScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const profile = await readPortalProfile();
  const canEdit = profile?.activeRole !== "TENANT";
  const tenancies = await portalCall<unknown>("/tenancies?expiringWithinDays=60");
  const allTenancies = await portalCall<unknown>("/tenancies");
  const rows = asList<NamedRecord>(allTenancies.ok ? allTenancies.data : []);
  const agreementLists = await Promise.all(rows.map((tenancy) => portalCall<unknown>(`/tenancies/${tenancy.id}/agreements`)));
  const agreements = agreementLists.flatMap((result) => asList<NamedRecord>(result.ok ? result.data : []));
  const due = asList<NamedRecord>(tenancies.ok ? tenancies.data : []);
  return (
    <Screen>
      <PageTitle kicker="AGREEMENT" title={copy.agreements} />
      {!tenancies.ok ? <Notice message={tenancies.message} /> : null}
      <h2 className="mb-3 text-lg font-semibold text-navy">Agreement renewals</h2>
      <ul className="mb-6 grid gap-2">
        {due.length ? due.map((agreement) => (
          <li key={agreement.id} className="rounded-2xl bg-card px-4 py-3 text-sm">
            <span className="font-semibold text-navy">{String(agreement.propertyCode || agreement.propertyName || "Property")}</span>
            <span className="mt-1 block text-muted">Ends {String(agreement.endDate ?? "—")} · {money(typeof agreement.monthlyRent === "string" || typeof agreement.monthlyRent === "number" ? agreement.monthlyRent : agreement.rent as string | number | undefined)} / month</span>
          </li>
        )) : <li className="text-sm text-muted">No agreement expires in the next two months.</li>}
      </ul>
      <AgreementCreateForm tenancies={rows} />
      {canEdit ? <AgreementEditForm agreements={agreements} /> : null}
      {canEdit ? <AgreementDeleteForm agreements={agreements} /> : null}
      <ul className="mb-6 grid gap-2">
        {agreements.map((agreement) => (
          <li key={agreement.id} className="tilt-surface rounded-2xl bg-card px-4 py-3 text-sm">
            <span className="font-semibold text-navy">{money(agreement.monthlyRent)} / month</span>
            <span className="mt-1 block text-muted">Ends {String(agreement.expiryDate ?? "—")} · {labelize(String(agreement.status ?? ""))}</span>
            {agreement.file ? <a className="mt-2 inline-block font-semibold text-accent-ink" href={`/portal/files/agreements/${agreement.id}/download`}>Open file</a> : null}
          </li>
        ))}
      </ul>
      <AgreementForms agreements={agreements} />
    </Screen>
  );
}

export async function AccountsScreen() {
  await connection();
  const copy = portalCopy((await readOnboarding()).language);
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;
  const properties = await portalCall<unknown>("/properties");
  const rows = asList<NamedRecord>(properties.ok ? properties.data : []);
  const first = rows[0];
  const [summary, statement, expenseLists] = await Promise.all([
    first ? portalCall<NamedRecord>(`/finances/properties/${first.id}`) : Promise.resolve(null),
    portalCall<NamedRecord>(`/rent/statement?from=${monthStart}&to=${today}`),
    Promise.all(rows.slice(0, 8).map((property) => portalCall<unknown>(`/finances/expenses?propertyId=${property.id}`))),
  ]);
  const expenses = expenseLists.flatMap((result) => asList<NamedRecord>(result.ok ? result.data : []));
  return (
    <Screen>
      <PageTitle kicker="ACCOUNTS" title={copy.links["/portal/accounts"].label} />
      {summary && !summary.ok ? <Notice message={summary.message} /> : null}
      {statement.ok || (!rows.length && /cannot view this statement/i.test(statement.message)) ? (
        <dl className="mb-4 grid gap-3 rounded-[24px] bg-card p-4 text-sm">
          <Fact label="Opening balance" value={money(String(statement.ok ? statement.data.openingBalance ?? 0 : 0))} />
          <Fact label="Charged this month" value={money(String(statement.ok ? (statement.data.totals as NamedRecord | undefined)?.due ?? 0 : 0))} />
          <Fact label="Paid this month" value={money(String(statement.ok ? (statement.data.totals as NamedRecord | undefined)?.paid ?? 0 : 0))} />
          <Fact label="Outstanding" value={money(String(statement.ok ? statement.data.closingBalance ?? 0 : 0))} />
        </dl>
      ) : (
        <Notice message={statement.message} />
      )}
      {summary && summary.ok ? (
        <dl className="mb-4 grid gap-3 rounded-[24px] bg-card p-4 text-sm">
          <Fact label="Confirmed rent" value={money(String(summary.data.confirmedRentIncome ?? ""))} />
          <Fact label="Expenses" value={money(String(summary.data.expenses ?? ""))} />
          <Fact label="Net" value={money(String(summary.data.netIncome ?? ""))} />
          <Fact label="Formula" value={String(summary.data.formula ?? "")} />
        </dl>
      ) : null}
      <h2 className="text-lg font-semibold text-navy">Expenses</h2>
      {expenses.length ? (
        <ul className="mb-4 grid gap-2">
          {expenses.map((expense) => <ExpenseEditor key={expense.id} expense={expense} />)}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-muted">Recorded expenses can be edited or removed here.</p>
      )}
      <h2 className="text-lg font-semibold text-navy">Add expense</h2>
      <ExpenseForm properties={rows} />
    </Screen>
  );
}

export async function ChatScreen() {
  await connection();
  const copy = portalCopy((await readOnboarding()).language);
  const tenancies = await portalCall<unknown>("/tenancies");
  const rows = asList<NamedRecord>(tenancies.ok ? tenancies.data : []);
  const chats = [];
  for (const tenancy of rows) {
    const thread = await portalCall<NamedRecord>(`/chat/tenancies/${tenancy.id}`);
    const threadId = thread.ok ? String((thread.data.id ?? (thread.data as { thread?: { id?: string } }).thread?.id) ?? "") : "";
    const messages = threadId ? await portalCall<unknown>(`/chat/threads/${threadId}/messages`) : null;
    chats.push({ tenancy, thread, threadId, messages });
  }
  return (
    <Screen>
      <PageTitle kicker="CHAT" title={copy.links["/portal/chat"].label} />
      {!tenancies.ok ? <Notice message={tenancies.message} /> : null}
      {!rows.length ? <EmptyState title="No tenancy chat" body="Chat opens once a tenancy exists." /> : null}
      <div className="grid gap-6">
        {chats.map(({ tenancy, thread, threadId, messages }) => (
          <section key={tenancy.id} className="grid gap-3">
            <h2 className="text-base font-semibold text-navy">{String(tenancy.propertyName ?? tenancy.visibleCode ?? tenancy.id)}</h2>
            {thread && !thread.ok ? <Notice message={thread.message} /> : null}
            <ul className="grid gap-2">
              {asList<NamedRecord>(messages && messages.ok ? messages.data : []).slice().reverse().map((message) => {
                const attachment = message.attachment && typeof message.attachment === "object" ? message.attachment as { originalName?: string } : null;
                return (
                  <li key={message.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
                    {message.body ? <p>{String(message.body)}</p> : null}
                    {attachment ? (
                      <a className="mt-1 inline-flex text-sm font-semibold text-accent-ink" href={`/portal/files/chat/messages/${message.id}/attachment`}>
                        {String(attachment.originalName || "Attachment")}
                      </a>
                    ) : null}
                    {!message.body && !attachment ? <p>{message.id}</p> : null}
                    <div className="mt-2 flex gap-3 text-xs font-semibold">
                      <form action={markChatRead}><input type="hidden" name="id" value={message.id} /><button className="text-accent-ink">Mark read</button></form>
                      <form action={deleteChatMessage}><input type="hidden" name="id" value={message.id} /><button className="text-notice-err">Delete</button></form>
                    </div>
                    <ChatEditForm id={message.id} body={String(message.body ?? "")} />
                  </li>
                );
              })}
            </ul>
            {threadId ? <ChatForm threadId={threadId} /> : null}
          </section>
        ))}
      </div>
    </Screen>
  );
}

export async function SettingsScreen({ profile }: { profile: PortalProfile }) {
  const copy = portalCopy((await readOnboarding()).language);
  const [me, sessions] = await Promise.all([
    portalCall<{
      user?: NamedRecord & { phone?: string; preferredLanguage?: string; updatedAt?: string; avatar?: { url?: string } | null };
      ownerProfile?: NamedRecord & { displayName?: string };
      tenantProfile?: NamedRecord & { displayName?: string; currentAddress?: string; emergencyContactName?: string; emergencyContactPhone?: string };
      managerProfile?: NamedRecord & { displayName?: string };
    }>("/users/me"),
    portalCall<unknown>("/auth/sessions"),
  ]);
  const user = me.ok ? me.data.user : undefined;
  const roleProfile = me.ok
    ? profile.activeRole === "TENANT"
      ? me.data.tenantProfile
      : profile.activeRole === "MANAGER"
        ? me.data.managerProfile
        : me.data.ownerProfile
    : undefined;
  const phone = String(user?.phone ?? "");
  const language = String(user?.preferredLanguage ?? "en");
  const avatarSrc = user?.avatar ? await readAvatarDataUrl() : null;
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/settings"].label} />
      <WebPush />
      <h2 className="mb-3 text-lg font-semibold text-navy"><Phrase text="Theme" /></h2>
      <div className="mb-6">
        <ThemeChoiceControl />
      </div>
      {!me.ok ? <Notice message={me.message} /> : null}
      <SettingsForm
        phone={phone}
        language={language}
        avatarSrc={avatarSrc}
        displayName={String(roleProfile?.displayName ?? "")}
        currentAddress={String(roleProfile?.currentAddress ?? "")}
        emergencyContactName={String(roleProfile?.emergencyContactName ?? "")}
        emergencyContactPhone={String(roleProfile?.emergencyContactPhone ?? "")}
        emergencyContactRelationship={String(roleProfile?.emergencyContactRelationship ?? "")}
        profile={{ ...profile, firstName: String(user?.firstName ?? profile.firstName), lastName: String(user?.lastName ?? profile.lastName) }}
      />
      {phone ? <p className="mt-3 text-sm text-muted"><Phrase text="Phone on file" />: {phone}</p> : null}
      <PhoneForms />
      <h2 className="mt-8 text-lg font-semibold text-navy"><Phrase text="Sessions" /></h2>
      <ul className="mt-3 grid gap-2">
        {asList<NamedRecord>(sessions.ok ? sessions.data : []).map((session) => (
          <li key={session.id} className="flex items-center justify-between rounded-2xl bg-card px-4 py-3 text-sm">
            <span className="text-navy">{session.deviceName ? String(session.deviceName) : <Phrase text="Device" />} · {String(session.platform ?? "")}</span>
            {session.revokedAt ? <span className="text-muted"><Phrase text="Revoked" /></span> : (
              <form action={revokeSession}>
                <input type="hidden" name="id" value={session.id} />
                <button className="font-semibold text-accent-ink"><Phrase text="Revoke" /></button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <form action={logoutAll} className="mt-4">
        <button className="h-11 rounded-full border border-line bg-card px-5 text-sm font-medium text-navy"><Phrase text="Sign out of every device" /></button>
      </form>
      <SignOutLink className="mt-3 inline-flex h-11 items-center rounded-full border border-line bg-card px-5 text-sm font-medium text-navy" label="Sign out" />
      <DeactivateForm />
    </Screen>
  );
}

export async function RemindersScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const [result, rentDefaults] = await Promise.all([
    portalCall<NamedRecord>("/notifications/preferences"),
    portalCall<NamedRecord>("/users/me/reminder-settings"),
  ]);
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/reminders"].label} />
      {!result.ok ? <Notice message={result.message} /> : null}
      <ReminderForm preferences={result.ok ? result.data : null} />
      {rentDefaults.ok ? <div className="mt-6"><RentScheduleReminderForm settings={rentDefaults.data} /></div> : null}
    </Screen>
  );
}

export async function AssistantScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const status = await portalCall<{ configured?: boolean; message?: string }>("/ai/status", { auth: false });
  return (
    <Screen>
      <PageTitle kicker="AI" title={copy.links["/portal/assistant"].label} />
      <p className="mb-4 text-sm leading-6 text-muted">Answers stay inside the properties your role can read.</p>
      {status.ok && status.data.configured === false ? <Notice message="The AI provider is not configured yet. A question returns that configuration state instead of a made-up answer." /> : null}
      <AssistantForm />
    </Screen>
  );
}

export async function SubscriptionScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const [me, invoices] = await Promise.all([portalCall<NamedRecord>("/subscriptions/me"), portalCall<unknown>("/subscriptions/invoices")]);
  return (
    <Screen>
      <PageTitle kicker="SUBSCRIPTION" title={copy.links["/portal/subscription"].label} />
      {!me.ok ? <Notice message={me.message} /> : (
        <dl className="grid gap-3 rounded-[24px] bg-card p-4 text-sm">
          <Fact label="Status" value={labelize(String((me.data.subscription as NamedRecord | undefined)?.status ?? me.data.status ?? ""))} />
          <Fact label="Plan" value={String((me.data.subscription as NamedRecord | undefined)?.planCode ?? "—")} />
          <Fact label="Active units" value={String((me.data.subscription as NamedRecord | undefined)?.activeUnitCount ?? "0")} />
        </dl>
      )}
      <div className="mt-4 flex gap-2">
        <form action={recalculateSubscription}><button className="h-11 rounded-full bg-accent px-4 text-sm font-medium text-white">Recalculate</button></form>
        <form action={openSubscriptionInvoice}><button className="h-11 rounded-full bg-card px-4 text-sm font-medium text-navy">Open invoice</button></form>
      </div>
      <h2 className="mt-5 text-lg font-semibold text-navy">Invoices</h2>
      <ul className="mt-3 grid gap-2">
        {asList<NamedRecord>(invoices.ok ? invoices.data : []).map((invoice) => (
          <li key={invoice.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">{money(invoice.amount)} · {labelize(String(invoice.status ?? ""))}</li>
        ))}
      </ul>
    </Screen>
  );
}

export async function DocumentsScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const properties = await portalCall<unknown>("/properties");
  const propertyRows = asList<NamedRecord>(properties.ok ? properties.data : []);
  const documentLists = await Promise.all(propertyRows.map((property) => portalCall<unknown>(`/documents?propertyId=${property.id}`)));
  const documents = documentLists.flatMap((result) => asList<NamedRecord>(result.ok ? result.data : []));
  return (
    <Screen>
      <PageTitle kicker="DOCUMENTS" title={copy.links["/portal/documents"].label} />
      <p className="mb-4 text-sm text-muted">PDF and image uploads keep an expiry date so a reminder can go out before a document lapses.</p>
      {!properties.ok ? <Notice message={properties.message} /> : null}
      <ul className="grid gap-2">
        {documents.map((doc) => (
          <li key={doc.id} className="tilt-surface rounded-2xl bg-card px-4 py-3 text-sm">
            <a className="font-semibold text-accent-ink" href={`/portal/files/documents/${doc.id}/download`}>{String(doc.title ?? doc.category ?? "Document")}</a>
            <span className="mt-1 block text-muted">{doc.expiresAt ? `Expires ${String(doc.expiresAt)}` : "No expiry"}</span>
            <DocumentEditor document={doc} />
            <form action={extractDocument} className="mt-2">
              <input type="hidden" name="id" value={doc.id} />
              <button className="text-sm font-semibold text-navy">Extract with AI</button>
            </form>
          </li>
        ))}
      </ul>
      <DocumentForm properties={propertyRows} />
    </Screen>
  );
}

export async function InsuranceScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const properties = await portalCall<unknown>("/properties");
  const propertyRows = asList<NamedRecord>(properties.ok ? properties.data : []);
  const policyLists = await Promise.all(propertyRows.map((property) => portalCall<{ policies?: NamedRecord[] }>(`/insurance?propertyId=${property.id}`)));
  const policies = policyLists.flatMap((result) => (result.ok && Array.isArray(result.data.policies) ? result.data.policies : []));
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/insurance"].label} />
      {!properties.ok ? <Notice message={properties.message} /> : null}
      <ul className="mb-4 grid gap-2">
        {policies.map((policy) => (
          <li key={policy.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
            {String(policy.providerName ?? "Policy")} · {String(policy.policyNumber ?? "")}
            <span className="mt-1 block text-muted">Ends {String(policy.endDate ?? "—")}</span>
            <InsuranceEditor policy={policy} />
          </li>
        ))}
      </ul>
      <InsuranceForm properties={propertyRows} />
    </Screen>
  );
}

export async function ManagersScreen({ notice }: { notice?: string } = {}) {
  const profile = await readPortalProfile();
  const copy = portalCopy((await readOnboarding()).language);
  const managerPortal = profile?.activeRole === "MANAGER";
  const [assignments, properties, mine, activity] = await Promise.all([
    portalCall<unknown>("/managers/assignments"),
    portalCall<unknown>("/properties"),
    managerPortal ? portalCall<NamedRecord>("/managers/me") : Promise.resolve(null),
    portalCall<unknown>("/managers/activity"),
  ]);
  const portal = mine && mine.ok ? mine.data : null;
  const assigned = Array.isArray(portal?.properties) ? portal.properties as NamedRecord[] : [];
  const tasks = Array.isArray(portal?.tasks) ? portal.tasks as NamedRecord[] : [];
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/managers"].label} />
      {notice ? <Notice message={notice} /> : null}
      {managerPortal ? (
        <>
          <h2 className="mb-3 text-lg font-semibold text-navy">Assigned properties</h2>
          <ul className="mb-6 grid gap-2">
            {assigned.length ? assigned.map((property) => (
              <li key={property.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">{String(property.visibleCode || property.name || property.id)}</li>
            )) : <li className="text-sm text-muted">No property is assigned yet.</li>}
          </ul>
          <h2 className="mb-3 text-lg font-semibold text-navy">Tasks</h2>
          <ul className="mb-6 grid gap-2">
            {tasks.length ? tasks.map((task) => (
              <li key={task.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
                {labelize(String(task.category ?? "Task"))}
                <span className="mt-1 block text-muted">{labelize(String(task.status ?? ""))} · {String(task.description ?? "")}</span>
              </li>
            )) : <li className="text-sm text-muted">No open task on your properties.</li>}
          </ul>
        </>
      ) : null}
      {!assignments.ok ? <Notice message={assignments.message} /> : null}
      <ul className="mb-4 grid gap-2">
        {asList<NamedRecord>(assignments.ok ? assignments.data : []).map((row) => {
          const manager = row.manager as NamedRecord | undefined;
          return (
          <li key={row.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
            <span className="font-semibold">{String(manager?.email || "Manager")}</span>
            <span className="mt-1 block text-muted">{labelize(String(row.side ?? ""))} · {labelize(String(row.status ?? "pending"))}</span>
            <span className="mt-1 block text-muted">{Array.isArray(row.permissions) ? row.permissions.join(", ") : ""}</span>
            {!managerPortal ? <AssignmentEditor assignment={row} properties={asList(properties.ok ? properties.data : [])} /> : null}
            <form action={respondAssignment} className="mt-2 flex gap-2">
              <input type="hidden" name="id" value={row.id} />
              <button name="intent" value="accept" className="font-semibold text-accent-ink"><Phrase text="Accept" /></button>
              <button name="intent" value="decline" className="font-semibold text-navy"><Phrase text="Decline" /></button>
              <button name="intent" value="revoke" className="font-semibold text-notice-err"><Phrase text="Revoke" /></button>
            </form>
          </li>
          );
        })}
      </ul>
      {activity && activity.ok ? (
        <>
          <h2 className="mb-3 text-lg font-semibold text-navy">Manager activity</h2>
          <ul className="mb-6 grid gap-2">
            {asList<NamedRecord>(activity.data).length ? asList<NamedRecord>(activity.data).map((row) => (
              <li key={row.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
                {labelize(String(row.action ?? "Update"))}
                <span className="mt-1 block text-muted">
                  {[row.actorName, row.actorRole, row.propertyCode || row.propertyName].filter(Boolean).map(String).join(" · ") || "Recorded"}
                  {" · "}{String(row.createdAt ?? "")}
                </span>
              </li>
            )) : <li className="text-sm text-muted">No manager activity yet.</li>}
          </ul>
        </>
      ) : null}
      <ManagerForm properties={asList(properties.ok ? properties.data : [])} />
    </Screen>
  );
}

export async function InspectionsScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const properties = await portalCall<unknown>("/properties");
  const propertyRows = asList<NamedRecord>(properties.ok ? properties.data : []);
  const inspectionLists = await Promise.all(propertyRows.map((property) => portalCall<unknown>(`/inspections?propertyId=${property.id}`)));
  const rows = inspectionLists.flatMap((result) => asList<NamedRecord>(result.ok ? result.data : []));
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/inspections"].label} />
      {!properties.ok ? <Notice message={properties.message} /> : null}
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">{String(row.scheduledAt ?? row.createdAt ?? row.id)} · {labelize(String(row.status ?? "scheduled"))}</li>
        ))}
      </ul>
      <InspectionForm properties={propertyRows} />
      <InspectionExtraForms inspections={rows} />
    </Screen>
  );
}

export async function HandoverScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const tenancies = await portalCall<unknown>("/tenancies");
  const tenancyRows = asList<NamedRecord>(tenancies.ok ? tenancies.data : []);
  const handoverLists = await Promise.all(tenancyRows.map((tenancy) => portalCall<unknown>(`/handovers?tenancyId=${tenancy.id}`)));
  const rows = handoverLists.flatMap((result) => asList<NamedRecord>(result.ok ? result.data : []));
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/handover"].label} />
      {!tenancies.ok ? <Notice message={tenancies.message} /> : null}
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-card px-4 py-3 text-sm text-navy">
            {labelize(String(row.type ?? "handover"))} · {labelize(String(row.status ?? ""))}
            <form action={confirmHandover} className="mt-2">
              <input type="hidden" name="id" value={row.id} />
              <button className="font-semibold text-accent-ink">Confirm</button>
            </form>
          </li>
        ))}
      </ul>
      <HandoverForm tenancies={tenancyRows} />
      <HandoverItemForm handovers={rows} />
    </Screen>
  );
}

export async function DepositScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const tenancies = await portalCall<unknown>("/tenancies");
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/deposit"].label} />
      <p className="mb-2 text-sm text-muted">Record what was received, the approved deductions, and the reason.</p>
      <DepositForm tenancies={asList(tenancies.ok ? tenancies.data : [])} />
    </Screen>
  );
}

export async function NotificationsScreen() {
  await connection();
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>("/notifications");
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  return (
    <Screen>
      <PageTitle kicker="ALERTS" title={copy.links["/portal/notifications"].label} />
      <WebPush />
      {!result.ok ? <Notice message={result.message} /> : null}
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-[22px] bg-card px-4 py-4">
              <p className="font-semibold text-navy">{String(row.title ?? "Alert")}</p>
              <p className="mt-1 text-sm text-muted">{String(row.body ?? "")}</p>
              {row.chatId ? <Link href="/portal/chat" className="mt-2 inline-flex text-sm font-semibold text-accent-ink">Open chat</Link> : null}
              {row.rentRecordId ? <Link href={`/portal/rent/${String(row.rentRecordId)}`} className="mt-2 inline-flex text-sm font-semibold text-accent-ink">Open rent</Link> : null}
              {row.readAt ? null : (
                <form action={markNotificationRead} className="mt-2">
                  <input type="hidden" name="id" value={row.id} />
                  <button className="text-sm font-semibold text-accent-ink">Mark read</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : result.ok ? <EmptyState title="No notifications" body="Alerts for your role and responsibilities show up here." /> : null}
    </Screen>
  );
}

export async function SupportScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>("/support/tickets");
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/support"].label} />
      {!result.ok ? <Notice message={result.message} /> : null}
      <ul className="mb-6 grid gap-2">
        {asList<NamedRecord>(result.ok ? result.data : []).map((ticket) => (
          <li key={ticket.id} className="rounded-2xl bg-card px-4 py-3 text-sm">
            <span className="font-semibold text-navy">{String(ticket.subject ?? "Ticket")}</span>
            <span className="mt-1 block text-muted">{labelize(String(ticket.status ?? "open"))}</span>
          </li>
        ))}
      </ul>
      <SupportForm />
    </Screen>
  );
}

export async function OrganizationScreen() {
  const copy = portalCopy((await readOnboarding()).language);
  const result = await portalCall<unknown>("/organizations");
  const rows = asList<NamedRecord>(result.ok ? result.data : []);
  return (
    <Screen>
      <PageTitle title={copy.links["/portal/organization"].label} />
      {!result.ok ? <Notice message={result.message} /> : null}
      <ul className="mb-6 grid gap-2">
        {rows.map((organization) => (
          <li key={organization.id} className="rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-navy">{String(organization.name ?? organization.id)}</li>
        ))}
      </ul>
      <OrganizationForms organizations={rows} />
    </Screen>
  );
}

function shownMoney(value: unknown, empty = "No active agreement") {
  return typeof value === "string" || typeof value === "number" ? money(value) : empty;
}

function textOf(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function TenancyFacts({ tenancy, ownerView, propertyId }: { tenancy: NamedRecord; ownerView: boolean; propertyId: string }) {
  const person = (ownerView ? tenancy.tenant : tenancy.owner) as NamedRecord | null | undefined;
  const emergency = [person?.emergencyContactName, person?.emergencyContactRelationship, person?.emergencyContactPhone].filter(Boolean).join(" · ");
  const documents = Array.isArray(tenancy.identityDocuments) ? tenancy.identityDocuments as NamedRecord[] : [];
  return (
    <dl className="mt-3 grid gap-2">
      <Fact label={ownerView ? "Tenant" : "Owner"} value={String(person?.name || "Waiting for acceptance")} />
      {ownerView && person?.email ? <Fact label="Email" value={String(person.email)} /> : null}
      {ownerView && person?.phone ? <Fact label="Phone" value={String(person.phone)} /> : null}
      {ownerView && emergency ? <Fact label="Emergency" value={emergency} /> : null}
      <Fact label="Rent" value={shownMoney(tenancy.rent)} />
      <Fact label="Deposit" value={shownMoney(tenancy.deposit, "—")} />
      <Fact label="Dates" value={[textOf(tenancy.agreementStart || tenancy.startDate), textOf(tenancy.agreementEnd || tenancy.endDate)].filter(Boolean).join(" → ") || "—"} />
      {ownerView && documents.length ? (
        <div>
          <dt className="text-muted">Identity</dt>
          {documents.map((document) => (
            <dd key={String(document.id)} className="text-navy">
              {labelize(String(document.documentType ?? ""))} {labelize(String(document.side ?? ""))} · {labelize(String(document.verificationStatus ?? ""))}
              {" "}
              <a className="font-semibold text-accent-ink" href={`/portal/files/identity-documents/${document.id}/download`}>View</a>
              {document.rejectionReason ? <span className="mt-1 block text-navy">{String(document.rejectionReason)}</span> : null}
              <IdentityDecisionForm documentId={String(document.id)} propertyId={propertyId} />
            </dd>
          ))}
        </div>
      ) : null}
    </dl>
  );
}

function TenancyButtons({ id, propertyId }: { id: string; propertyId: string }) {
  return (
    <form action={changeTenancy} className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="propertyId" value={propertyId} />
      <button name="intent" value="activate" className="rounded-full bg-accent px-3 py-2 text-white">Activate</button>
      <button name="intent" value="terminate" className="rounded-full bg-card px-3 py-2 text-navy">Terminate</button>
      <button name="intent" value="complete" className="rounded-full bg-card px-3 py-2 text-navy">Complete</button>
    </form>
  );
}

function placeName(value: unknown) {
  if (value && typeof value === "object" && "name" in value) return String((value as { name?: unknown }).name ?? "");
  return "";
}

function PropertyPhotos({ media, propertyId }: { media: unknown; propertyId?: string }) {
  const files = Array.isArray(media) ? media : [];
  if (!files.length) return null;
  return (
    <ul className={files.length === 1 ? "photo-grid mt-4 max-w-md" : "photo-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"}>
      {files.map((file) => {
        const row = file as { id?: string; mimeType?: string; originalName?: string; kind?: string };
        if (!row.id) return null;
        const href = `/portal/files/properties/media/${row.id}/download`;
        const image = String(row.mimeType ?? "").startsWith("image/");
        return (
          <li key={row.id} className="overflow-hidden rounded-[22px] bg-card">
            {image ? (
              <a href={href}>
                <PropertyPhoto src={href} alt={row.originalName || "Property photo"} />
              </a>
            ) : (
              <a href={href} className="block px-4 py-4 text-sm font-semibold text-navy">
                {row.originalName || row.kind || "Document"}
              </a>
            )}
            {propertyId ? (
              <form action={deletePropertyMedia} className="px-3 py-2">
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="propertyId" value={propertyId} />
                <button className="text-xs font-semibold text-notice-err">Remove</button>
              </form>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words text-navy">{value}</dd>
    </div>
  );
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthName(month?: number) {
  if (!month) return "";
  return monthNames[month - 1] ?? "";
}
