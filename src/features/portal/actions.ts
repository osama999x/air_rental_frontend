"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portalCall } from "./api";
import {
  clearPortalSession,
  readOnboarding,
  readPortalProfile,
  storePortalSession,
  storePreference,
  updatePortalProfile,
} from "./session";
import { authCopy, normalizeLanguage } from "./i18n";
import type { FormState, PortalRole, SessionPayload } from "./types";
import { idleForm } from "./types";

export async function chooseLanguage(_previous: FormState, formData: FormData): Promise<FormState> {
  const language = String(formData.get("language") ?? "en");
  await storePreference("language", language);
  redirect("/portal/role");
}

export async function chooseRole(_previous: FormState, formData: FormData): Promise<FormState> {
  const role = String(formData.get("role") ?? "");
  if (!isRole(role)) return { status: "error", message: (await messages()).roleError };
  await storePreference("role", role);
  redirect("/portal/account");
}

export async function chooseAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  const account = String(formData.get("account") ?? "");
  if (account !== "INDIVIDUAL" && account !== "BUSINESS") {
    return { status: "error", message: (await messages()).accountError };
  }
  await storePreference("account", account);
  redirect("/portal/signup");
}

export async function submitSignup(_previous: FormState, formData: FormData): Promise<FormState> {
  const firstName = text(formData, "firstName");
  const lastName = text(formData, "lastName");
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = text(formData, "phone");
  if (!firstName || !lastName || !email || password.length < 10) {
    return { status: "error", message: (await messages()).signupInvalid };
  }
  const onboarding = await readOnboarding();
  const result = await portalCall<{ userId: string }>("/auth/register", {
    method: "POST",
    auth: false,
    body: {
      email,
      password,
      firstName,
      lastName,
      phone: phone || undefined,
      preferredLanguage: onboarding.language,
      timezone: "Asia/Karachi",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  const invite = text(formData, "invite");
  const next = invite ? `&invite=${encodeURIComponent(invite)}` : "";
  redirect(`/portal/verify?email=${encodeURIComponent(email)}${next}`);
}

export async function submitVerify(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const code = text(formData, "code");
  if (!email || code.length !== 6) return { status: "error", message: (await messages()).verifyInvalid };
  const result = await portalCall<SessionPayload>("/auth/verify-email", {
    method: "POST",
    auth: false,
    body: { email, code },
  });
  if (!result.ok) return { status: "error", message: result.message };
  await finishSignIn(result.data);
  const invite = text(formData, "invite");
  redirect(invite ? `/portal/invite/${encodeURIComponent(invite)}` : "/portal/home");
}

export async function submitResendCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const copy = await messages();
  if (!email) return { status: "error", message: copy.forgotInvalid };
  const result = await portalCall("/auth/resend-verification", { method: "POST", auth: false, body: { email } });
  if (!result.ok) return { status: "error", message: result.message };
  return { status: "success", message: copy.resendOk };
}

export async function submitGoogle(_previous: FormState, formData: FormData): Promise<FormState> {
  const idToken = text(formData, "idToken");
  const accessToken = text(formData, "accessToken");
  if (!idToken && !accessToken) return { status: "error", message: (await messages()).googleError };
  const result = await portalCall<SessionPayload>("/auth/google", {
    method: "POST",
    auth: false,
    body: {
      ...(idToken ? { idToken } : {}),
      ...(accessToken ? { accessToken } : {}),
      deviceName: "Web portal",
      platform: "web",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  await finishSignIn(result.data);
  const invite = text(formData, "invite");
  redirect(invite ? `/portal/invite/${encodeURIComponent(invite)}` : "/portal/home");
}

export async function submitLogin(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { status: "error", message: (await messages()).loginInvalid };
  const result = await portalCall<SessionPayload>("/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password, deviceName: "Web portal", platform: "web" },
  });
  const invite = text(formData, "invite");
  if (!result.ok) {
    if (/verify your email/i.test(result.message)) {
      const next = invite ? `&invite=${encodeURIComponent(invite)}` : "";
      redirect(`/portal/verify?email=${encodeURIComponent(email)}&resent=1${next}`);
    }
    return { status: "error", message: result.message };
  }
  await finishSignIn(result.data);
  redirect(invite ? `/portal/invite/${encodeURIComponent(invite)}` : "/portal/home");
}

export async function submitForgot(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  if (!email) return { status: "error", message: (await messages()).forgotInvalid };
  const result = await portalCall("/auth/forgot-password", { method: "POST", auth: false, body: { email } });
  if (!result.ok) return { status: "error", message: result.message };
  redirect(`/portal/reset?email=${encodeURIComponent(email)}`);
}

export async function submitReset(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const code = text(formData, "code");
  const password = String(formData.get("password") ?? "");
  if (!email || code.length !== 6 || password.length < 10) {
    return { status: "error", message: (await messages()).resetInvalid };
  }
  const checked = await portalCall("/auth/verify-reset-code", {
    method: "POST",
    auth: false,
    body: { email, code },
  });
  if (!checked.ok) return { status: "error", message: checked.message };
  const result = await portalCall("/auth/reset-password", {
    method: "POST",
    auth: false,
    body: { email, code, password },
  });
  if (!result.ok) return { status: "error", message: result.message };
  redirect("/portal/login?reset=1");
}

export async function switchRole(formData: FormData) {
  const role = String(formData.get("role") ?? "");
  if (!isRole(role)) return;
  const profile = await readPortalProfile();
  if (!profile) redirect("/portal/login");
  if (!profile.roles.includes(role)) {
    await portalCall("/users/me/roles", { method: "POST", body: { role } });
  }
  const result = await portalCall("/auth/active-role", { method: "POST", body: { role } });
  if (!result.ok) return;
  const roles = profile.roles.includes(role) ? profile.roles : [...profile.roles, role];
  await updatePortalProfile({ ...profile, roles, activeRole: role });
  await applyAccountCategory(role);
  redirect("/portal/home");
}

export async function signOut() {
  await portalCall("/auth/logout", { method: "POST", body: {}, onUnauthorized: "return" });
  await clearPortalSession();
  redirect("/portal/login");
}

export async function updateSettings(_previous: FormState, formData: FormData): Promise<FormState> {
  const profile = await readPortalProfile();
  const body = new FormData();
  body.set("firstName", text(formData, "firstName"));
  body.set("lastName", text(formData, "lastName"));
  body.set("phone", text(formData, "phone"));
  body.set("preferredLanguage", text(formData, "preferredLanguage") || "en");
  body.set("timezone", "Asia/Karachi");
  const displayName = text(formData, "displayName");
  if (displayName) body.set("displayName", displayName);
  if (profile?.activeRole === "TENANT") {
    const address = text(formData, "currentAddress");
    const contact = text(formData, "emergencyContactName");
    const contactPhone = text(formData, "emergencyContactPhone");
    if (address) body.set("currentAddress", address);
    if (contact) body.set("emergencyContactName", contact);
    if (contactPhone) body.set("emergencyContactPhone", contactPhone);
    const relationship = text(formData, "emergencyContactRelationship");
    if (relationship) body.set("emergencyContactRelationship", relationship);
  }
  const file = formData.get("file");
  const hasPhoto = file instanceof Blob && file.size > 0;
  if (hasPhoto) body.set("file", file, file instanceof File && file.name ? file.name : "profile.jpg");
  const result = await portalCall("/users/me", { method: "PATCH", form: body });
  if (!result.ok) return { status: "error", message: result.message };
  const language = text(formData, "preferredLanguage");
  if (language) await storePreference("language", language);
  if (profile) {
    await updatePortalProfile({
      ...profile,
      firstName: text(formData, "firstName") || profile.firstName,
      lastName: text(formData, "lastName") || profile.lastName,
      avatarStamp: hasPhoto ? String(Date.now()) : profile.avatarStamp,
    });
  }
  revalidatePath("/portal", "layout");
  revalidatePath("/portal/settings");
  revalidatePath("/portal/home");
  return { status: "success", message: "Settings saved." };
}

export async function updateReminders(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/notifications/preferences", {
    method: "PATCH",
    body: {
      emailEnabled: formData.get("emailEnabled") === "on",
      pushEnabled: formData.get("pushEnabled") === "on",
      smsEnabled: formData.get("smsEnabled") === "on",
      inAppEnabled: true,
      autoRemind: formData.get("autoRemind") === "on",
      rentReminderDays: numberOr(formData, "rentReminderDays", 3),
      billReminderDays: numberOr(formData, "billReminderDays", 3),
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/reminders");
  return { status: "success", message: "Reminder settings saved." };
}

export async function updateRentReminderSettings(_previous: FormState, formData: FormData): Promise<FormState> {
  const daysBefore = dayList(formData, "daysBefore");
  const daysAfter = dayList(formData, "daysAfter");
  if (!daysBefore.length || !daysAfter.length) {
    return { status: "error", message: "Enter reminder days as numbers, separated by commas." };
  }
  const result = await portalCall("/users/me/reminder-settings", {
    method: "PATCH",
    body: {
      daysBefore,
      onDueDate: formData.get("onDueDate") === "on",
      daysAfter,
      channels: { email: formData.get("email") === "on", push: false },
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/reminders");
  return { status: "success", message: "Rent reminder defaults saved. New schedules use these days." };
}

function dayList(formData: FormData, name: string) {
  return String(formData.get(name) ?? "")
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item >= 0 && item <= 90);
}

export async function createProperty(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall<{ id: string }>("/properties", {
    method: "POST",
    body: {
      name: text(formData, "name"),
      propertyType: text(formData, "propertyType"),
      countryId: text(formData, "countryId"),
      cityId: text(formData, "cityId") || undefined,
      area: text(formData, "area") || undefined,
      addressLine: text(formData, "addressLine"),
      unit: text(formData, "unit") || undefined,
      sizeValue: text(formData, "sizeValue") || undefined,
      measurementUnitCode: text(formData, "measurementUnitCode") || undefined,
      currencyCode: text(formData, "currencyCode") || "PKR",
      timezone: "Asia/Karachi",
      organizationId: text(formData, "organizationId") || undefined,
      tenantInsuranceRequired: formData.get("tenantInsuranceRequired") === "on",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/properties");
  redirect(`/portal/properties/${result.data.id}`);
}

export async function createTenancyInvite(_previous: FormState, formData: FormData): Promise<FormState> {
  const created = await portalCall<{ id: string }>("/tenancies", {
    method: "POST",
    body: {
      propertyId: text(formData, "propertyId"),
      startDate: text(formData, "startDate"),
      endDate: text(formData, "endDate") || undefined,
      monthlyRent: text(formData, "monthlyRent") || undefined,
      currencyCode: "PKR",
    },
  });
  if (!created.ok) return { status: "error", message: created.message };
  const channel = text(formData, "channel") || "CONTACT";
  const invite = await portalCall<{ url?: string; expiresAt?: string; delivery?: { sent?: boolean; reason?: string | null } }>(`/tenancies/${created.data.id}/invitations`, {
    method: "POST",
    body: {
      email: text(formData, "email") || undefined,
      phone: text(formData, "phone") || undefined,
      tenantName: text(formData, "tenantName") || undefined,
      notes: text(formData, "notes") || undefined,
      channel,
    },
  });
  if (!invite.ok) return { status: "error", message: invite.message };
  revalidatePath("/portal/invitations");
  revalidatePath("/portal/properties");
  const delivery = invite.data.delivery;
  const sent = delivery?.sent ? "The server sent the contact invite." : delivery?.reason === "SMS_NOT_CONFIGURED"
    ? "SMS is not configured. Share the link or QR below."
    : delivery?.reason === "EMAIL_NOT_CONFIGURED"
      ? "Email is not configured. Share the link or QR below."
      : "Share the link or QR below.";
  return {
    status: "success",
    message: sent,
    link: invite.data.url,
    expiresAt: invite.data.expiresAt,
  };
}

export async function openInvite(formData: FormData) {
  const raw = text(formData, "invite").trim();
  const token = raw.includes("/") ? raw.split("/").filter(Boolean).pop() || "" : raw;
  if (token.length < 8) redirect("/portal/home?invite=invalid");
  redirect(`/portal/invite/${encodeURIComponent(token)}`);
}

export async function revokeInvitation(formData: FormData) {
  const id = text(formData, "id");
  const back = text(formData, "returnTo") || "/portal/invitations";
  const result = await portalCall(`/tenancies/invitations/${id}/revoke`, { method: "POST", body: {} });
  if (!result.ok) redirect(`${back}?error=${encodeURIComponent(result.message)}`);
  revalidatePath("/portal/invitations");
  revalidatePath("/portal/properties");
}

function identityReference(documentType: string) {
  const prefix = documentType === "DRIVING_LICENSE" ? "DL" : documentType === "NATIONAL_ID" ? "NID" : "CNIC";
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const suffix = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `${prefix}-${suffix}`;
}

export async function verifyIdentity(formData: FormData) {
  const id = text(formData, "id");
  const propertyId = text(formData, "propertyId");
  const status = text(formData, "status");
  const reason = text(formData, "reason").trim().slice(0, 200);
  const back = propertyId ? `/portal/properties/${propertyId}` : "/portal/properties";
  const result = await portalCall(`/identity-documents/${id}/verification`, {
    method: "PATCH",
    body: status === "REJECTED" && reason ? { status, reason } : { status },
  });
  if (!result.ok) redirect(`${back}?error=${encodeURIComponent(result.message)}`);
  revalidatePath("/portal/properties");
  revalidatePath(back);
  revalidatePath("/portal/identity");
}

export async function uploadTenantIdentity(_previous: FormState, formData: FormData): Promise<FormState> {
  const tenancyId = text(formData, "tenancyId");
  const propertyId = text(formData, "propertyId");
  const documentType = text(formData, "documentType") || "CNIC";
  const body = new FormData();
  body.set("documentType", documentType);
  body.set("side", text(formData, "side") || "FRONT");
  body.set("documentNumber", identityReference(documentType));
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) return { status: "error", message: "Choose the front or back file." };
  body.set("file", file, file instanceof File && file.name ? file.name : "identity");
  const result = await portalCall(`/tenancies/${tenancyId}/identity-documents`, { method: "POST", form: body });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/properties");
  if (propertyId) revalidatePath(`/portal/properties/${propertyId}`);
  return { status: "success", message: "Saved on the tenant's account. Status stays unverified." };
}

export async function uploadIdentity(_previous: FormState, formData: FormData): Promise<FormState> {
  const body = new FormData();
  body.set("documentType", text(formData, "documentType"));
  body.set("side", text(formData, "side"));
  body.set("documentNumber", text(formData, "documentNumber"));
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) return { status: "error", message: "Choose the front or back file." };
  body.set("file", file, file instanceof File && file.name ? file.name : "identity");
  const result = await portalCall("/users/me/identity-documents", { method: "POST", form: body });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/identity");
  return { status: "success", message: "Identity document saved. Status stays unverified until it is reviewed." };
}

export async function reviewInvitation(formData: FormData) {
  const token = text(formData, "token");
  const id = text(formData, "id");
  const message = text(formData, "message");
  const back = token ? `/portal/invite/${encodeURIComponent(token)}` : "/portal/home";
  if (!message) redirect(`${back}?error=${encodeURIComponent("Say what should be checked or corrected.")}`);
  const result = await portalCall(`/tenancies/invitations/${id}/review`, {
    method: "POST",
    body: { message, token: token || undefined },
  });
  if (!result.ok) redirect(`${back}?error=${encodeURIComponent(result.message)}`);
  revalidatePath("/portal/invitations");
  revalidatePath("/portal/home");
  revalidatePath("/portal/properties");
  redirect(token ? `${back}?reviewed=1` : "/portal/home?reviewed=1");
}

export async function respondToInvite(formData: FormData) {
  const token = text(formData, "token");
  const id = text(formData, "id");
  const accept = formData.get("intent") !== "decline";
  const path = token
    ? accept ? "/invitations/accept" : "/invitations/decline"
    : `/tenancies/invitations/${id}/${accept ? "accept" : "decline"}`;
  const result = await portalCall(path, {
    method: "POST",
    body: token ? { token } : {},
  });
  if (!result.ok) {
    const back = token ? `/portal/invite/${encodeURIComponent(token)}` : "/portal/home";
    redirect(`${back}?error=${encodeURIComponent(result.message)}`);
  }
  const me = await portalCall<{ roles?: string[] }>("/users/me");
  const profile = await readPortalProfile();
  if (me.ok && profile && Array.isArray(me.data.roles)) {
    const roles = me.data.roles.filter(isRole);
    if (roles.length) await updatePortalProfile({ ...profile, roles: roles.includes(profile.activeRole) ? roles : [...roles, profile.activeRole] });
  }
  revalidatePath("/portal/home");
  revalidatePath("/portal/properties");
  redirect("/portal/home");
}

export async function remindRent(formData: FormData) {
  const id = text(formData, "id");
  const result = await portalCall(`/rent/obligations/${id}/remind`, { method: "POST", body: {} });
  if (!result.ok) redirect(`/portal/rent/${id}?error=${encodeURIComponent(result.message)}`);
  revalidatePath(`/portal/rent/${id}`);
}

export async function decideProof(formData: FormData) {
  const id = text(formData, "proofId");
  const obligationId = text(formData, "obligationId");
  const approve = formData.get("intent") === "approve";
  const notes = text(formData, "notes");
  if (!approve && !notes) {
    redirect(`/portal/rent/${obligationId}?error=${encodeURIComponent("A note is required when rejecting a proof.")}`);
  }
  const result = await portalCall(`/rent/proofs/${id}/${approve ? "approve" : "reject"}`, {
    method: "POST",
    body: { notes: notes || undefined },
  });
  if (!result.ok) redirect(`/portal/rent/${obligationId}?error=${encodeURIComponent(result.message)}`);
  revalidatePath(`/portal/rent/${obligationId}`);
}

export async function recordRentPayment(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/rent/obligations/${id}/payments`, {
    method: "POST",
    body: {
      amount: text(formData, "amount"),
      method: text(formData, "method") || "BANK_TRANSFER",
      reference: text(formData, "reference") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/rent/${id}`);
  return { status: "success", message: "Payment recorded." };
}

export async function createBill(_previous: FormState, formData: FormData): Promise<FormState> {
  const intent = String(formData.get("intent") ?? "manual");
  if (intent === "fetch") {
    const result = await portalCall("/bills/fetch", {
      method: "POST",
      body: {
        propertyId: text(formData, "propertyId"),
        providerId: text(formData, "providerId"),
        consumerNumber: text(formData, "consumerNumber"),
      },
    });
    if (!result.ok) return { status: "error", message: result.message };
    revalidatePath("/portal/bills");
    return { status: "success", message: "Bill fetch requested. Review the extracted bill before anyone pays it." };
  }
  const result = await portalCall<{ id: string }>("/bills", {
    method: "POST",
    body: {
      propertyId: text(formData, "propertyId"),
      category: text(formData, "category"),
      amount: text(formData, "amount"),
      currencyCode: "PKR",
      consumerNumber: text(formData, "consumerNumber") || undefined,
      dueDate: text(formData, "dueDate") || undefined,
      responsibilityMode: text(formData, "responsibilityMode") || "TENANT",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/bills");
  redirect(`/portal/bills/${result.data.id}`);
}

export async function createRepair(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall<{ id: string }>("/maintenance", {
    method: "POST",
    body: {
      propertyId: text(formData, "propertyId"),
      description: text(formData, "description"),
      category: text(formData, "category") || "GENERAL",
      priority: text(formData, "priority") || "NORMAL",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/repairs");
  redirect(`/portal/repairs/${result.data.id}`);
}

export async function transitionRepair(formData: FormData) {
  const id = text(formData, "id");
  const result = await portalCall(`/maintenance/${id}/status`, {
    method: "POST",
    body: { status: text(formData, "status"), note: text(formData, "note") || undefined },
  });
  if (!result.ok) redirect(`/portal/repairs/${id}?error=${encodeURIComponent(result.message)}`);
  revalidatePath(`/portal/repairs/${id}`);
}

export async function sendChat(_previous: FormState, formData: FormData): Promise<FormState> {
  const threadId = text(formData, "threadId");
  const body = text(formData, "body");
  const file = formData.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (!body && !hasFile) return { status: "error", message: "Write a message or choose a file." };
  const payload = new FormData();
  if (body) payload.set("body", body);
  if (hasFile) payload.set("file", file);
  const result = await portalCall(`/chat/threads/${threadId}/messages`, {
    method: "POST",
    form: payload,
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/chat");
  return idleForm;
}

export async function addExpense(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/finances/expenses", {
    method: "POST",
    body: {
      propertyId: text(formData, "propertyId"),
      amount: text(formData, "amount"),
      category: text(formData, "category") || "OTHER",
      currencyCode: "PKR",
      incurredOn: text(formData, "incurredOn"),
      description: text(formData, "note") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/accounts");
  return { status: "success", message: "Expense added." };
}

export async function addInsurance(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/insurance", {
    method: "POST",
    body: {
      holderRole: text(formData, "holderRole") || "TENANT",
      propertyId: text(formData, "propertyId"),
      providerName: text(formData, "providerName"),
      policyNumber: text(formData, "policyNumber"),
      startDate: text(formData, "startDate"),
      endDate: text(formData, "endDate"),
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/insurance");
  return { status: "success", message: "Insurance saved. Expiry reminders use the policy end date." };
}

export async function assignManager(_previous: FormState, formData: FormData): Promise<FormState> {
  const permissions = formData.getAll("permissions").map(String).filter(Boolean);
  const result = await portalCall("/managers/assignments", {
    method: "POST",
    body: {
      email: text(formData, "email"),
      name: text(formData, "name") || undefined,
      propertyIds: [text(formData, "propertyId")],
      permissions: permissions.length ? permissions : ["TENANT_DETAILS"],
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/managers");
  return { status: "success", message: "Manager assignment sent." };
}

export async function renewAgreement(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const years = text(formData, "years");
  const result = await portalCall(`/agreements/${id}/renew`, {
    method: "POST",
    body: years === "custom" ? { customEndDate: text(formData, "customEndDate") } : { years: Number(years || 1) },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/agreements");
  return { status: "success", message: "Agreement renewed. The previous term stays in the history." };
}

export async function adjustRent(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/agreements/${id}/rent-adjustment`, {
    method: "POST",
    body: {
      monthlyRent: text(formData, "monthlyRent"),
      effectiveDate: text(formData, "effectiveDate"),
      reason: text(formData, "reason"),
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/agreements");
  return { status: "success", message: "Rent adjustment recorded." };
}

export async function askAssistant(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall<{ answer?: string | null; note?: string }>("/ai/ask", {
    method: "POST",
    body: { question: text(formData, "question") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  return {
    status: "success",
    message: result.data.answer || result.data.note || "The assistant stayed inside the properties you can read.",
  };
}

export async function saveInspection(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/inspections", {
    method: "POST",
    body: {
      propertyId: text(formData, "propertyId"),
      tenancyId: text(formData, "tenancyId") || undefined,
      scheduledAt: toIso(text(formData, "scheduledAt")),
      comments: text(formData, "notes") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/inspections");
  return { status: "success", message: "Inspection saved." };
}

export async function saveHandover(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/handovers", {
    method: "POST",
    body: {
      tenancyId: text(formData, "tenancyId"),
      type: text(formData, "kind") || "MOVE_OUT",
      conditionSummary: text(formData, "notes") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/handover");
  return { status: "success", message: "Handover record saved." };
}

export async function settleDeposit(_previous: FormState, formData: FormData): Promise<FormState> {
  const tenancyId = text(formData, "tenancyId");
  const result = await portalCall(`/tenancies/${tenancyId}/deposit-settlement`, {
    method: "POST",
    body: {
      depositReceived: text(formData, "depositReceived"),
      approvedDeductions: text(formData, "deductions") || "0",
      deductionReason: text(formData, "notes") || undefined,
      currencyCode: "PKR",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/deposit");
  return { status: "success", message: "Deposit settlement recorded." };
}

export async function submitRentProof(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await upload(`/rent/obligations/${id}/proofs`, formData, { amount: text(formData, "amount") });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/rent/${id}`);
  return { status: "success", message: "Proof submitted. The owner reviews it before it counts as paid." };
}

export async function submitBillProof(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await upload(`/bills/${id}/proofs`, formData, { amount: text(formData, "amount") });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/bills/${id}`);
  return { status: "success", message: "Bill proof submitted." };
}

export async function decideBillProof(formData: FormData) {
  const id = text(formData, "proofId");
  const billId = text(formData, "billId");
  const approve = formData.get("intent") === "approve";
  const notes = text(formData, "notes");
  if (!approve && !notes) {
    redirect(`/portal/bills/${billId}?error=${encodeURIComponent("A note is required when rejecting a proof.")}`);
  }
  const result = await portalCall(`/bills/proofs/${id}/${approve ? "approve" : "reject"}`, {
    method: "POST",
    body: { notes: notes || undefined },
  });
  if (!result.ok) redirect(`/portal/bills/${billId}?error=${encodeURIComponent(result.message)}`);
  revalidatePath(`/portal/bills/${billId}`);
}

export async function payBill(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const intent = await portalCall<{ id: string }>("/payments/intents", {
    method: "POST",
    body: { billId: id, idempotencyKey: crypto.randomUUID() },
  });
  if (!intent.ok) return { status: "error", message: intent.message };
  const settled = await portalCall(`/payments/sandbox/settle/${intent.data.id}`, { method: "POST", body: {} });
  if (!settled.ok) return { status: "error", message: settled.message };
  revalidatePath(`/portal/bills/${id}`);
  return { status: "success", message: "Sandbox payment settled. A live gateway still needs a verified webhook." };
}

export async function uploadRepairFile(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await upload(`/maintenance/${id}/attachments`, formData);
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/repairs/${id}`);
  return { status: "success", message: "Attachment stored." };
}

export async function uploadDocument(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await upload("/documents", formData, {
    propertyId: text(formData, "propertyId"),
    category: text(formData, "category") || "GENERAL",
    title: text(formData, "title"),
    expiresAt: text(formData, "expiresAt") || undefined,
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/documents");
  return { status: "success", message: "Document stored." };
}

export async function extractDocument(formData: FormData) {
  const id = text(formData, "id");
  await portalCall("/ai/extract", { method: "POST", body: { documentId: id } });
  revalidatePath("/portal/documents");
}

export async function uploadPropertyMedia(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await upload(`/properties/${id}/media`, formData, { kind: text(formData, "kind") || "PHOTO" });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/properties/${id}`);
  return { status: "success", message: "Photo stored." };
}

export async function updateProperty(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/properties/${id}`, {
    method: "PATCH",
    body: {
      name: text(formData, "name"),
      propertyType: text(formData, "propertyType"),
      countryId: text(formData, "countryId"),
      cityId: text(formData, "cityId") || undefined,
      area: text(formData, "area") || undefined,
      addressLine: text(formData, "addressLine"),
      unit: text(formData, "unit") || null,
      sizeValue: text(formData, "sizeValue") || undefined,
      measurementUnitCode: text(formData, "measurementUnitCode") || undefined,
      currencyCode: text(formData, "currencyCode") || "PKR",
      timezone: "Asia/Karachi",
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/properties/${id}`);
  return { status: "success", message: "Property updated." };
}

export async function deleteProperty(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  if (text(formData, "confirm") !== "DELETE") {
    return { status: "error", message: "Type DELETE to remove this property." };
  }
  const result = await portalCall(`/properties/${id}`, { method: "DELETE" });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/properties");
  redirect("/portal/properties");
}

export async function transferProperty(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/properties/${id}/transfer`, {
    method: "POST",
    body: { newOwnerUserId: text(formData, "newOwnerUserId") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/properties");
  return { status: "success", message: "Ownership transferred. The previous owner stays in the history." };
}

function agreementForm(fields: Record<string, string | undefined>, file: Blob) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value) body.set(key, value);
  }
  body.set("file", file, file instanceof File && file.name ? file.name : "agreement");
  return body;
}

export async function createAgreement(_previous: FormState, formData: FormData): Promise<FormState> {
  const tenancyId = text(formData, "tenancyId");
  const fields = {
    startDate: text(formData, "startDate"),
    expiryDate: text(formData, "expiryDate"),
    monthlyRent: text(formData, "monthlyRent"),
    currencyCode: "PKR",
    securityDeposit: text(formData, "securityDeposit") || "0",
    rentDueDay: text(formData, "rentDueDay") || "5",
    renewalTerms: text(formData, "renewalTerms") || undefined,
    additionalTerms: text(formData, "additionalTerms") || undefined,
  };
  const file = formData.get("file");
  const result = file instanceof Blob && file.size > 0
    ? await portalCall(`/tenancies/${tenancyId}/agreements`, {
        method: "POST",
        form: agreementForm(fields, file),
      })
    : await portalCall(`/tenancies/${tenancyId}/agreements`, {
        method: "POST",
        body: { ...fields, rentDueDay: Number(fields.rentDueDay) },
      });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/agreements");
  return { status: "success", message: "Agreement created. The previous version stays in the history when you renew." };
}

export async function updateAgreement(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const fields = {
    startDate: text(formData, "startDate") || undefined,
    expiryDate: text(formData, "expiryDate") || undefined,
    monthlyRent: text(formData, "monthlyRent") || undefined,
    securityDeposit: text(formData, "securityDeposit") || undefined,
    rentDueDay: text(formData, "rentDueDay") || undefined,
    renewalTerms: text(formData, "renewalTerms") || undefined,
    additionalTerms: text(formData, "additionalTerms") || undefined,
  };
  const file = formData.get("file");
  const result = file instanceof Blob && file.size > 0
    ? await portalCall(`/agreements/${id}`, { method: "PATCH", form: agreementForm(fields, file) })
    : await portalCall(`/agreements/${id}`, {
        method: "PATCH",
        body: { ...fields, rentDueDay: fields.rentDueDay ? Number(fields.rentDueDay) : undefined },
      });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/agreements");
  return { status: "success", message: "Agreement updated." };
}

export async function deleteAgreement(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/agreements/${id}`, { method: "DELETE" });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/agreements");
  return { status: "success", message: "Agreement deleted. A removed renewal puts the previous version back." };
}

export async function updateBill(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/bills/${id}`, {
    method: "PATCH",
    body: {
      amount: text(formData, "amount") || undefined,
      dueDate: text(formData, "dueDate") || undefined,
      category: text(formData, "category") || undefined,
      consumerNumber: text(formData, "consumerNumber") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/bills/${id}`);
  revalidatePath("/portal/bills");
  return { status: "success", message: "Bill updated." };
}

export async function deleteBill(formData: FormData) {
  const id = text(formData, "id");
  const result = await portalCall(`/bills/${id}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath("/portal/bills");
  redirect("/portal/bills");
}

export async function updateExpense(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/finances/expenses/${id}`, {
    method: "PATCH",
    body: {
      category: text(formData, "category") || undefined,
      amount: text(formData, "amount") || undefined,
      incurredOn: text(formData, "incurredOn") || undefined,
      description: text(formData, "description") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/accounts");
  return { status: "success", message: "Expense updated." };
}

export async function deleteExpense(formData: FormData) {
  const result = await portalCall(`/finances/expenses/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath("/portal/accounts");
}

export async function updateDocument(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall(`/documents/${text(formData, "id")}`, {
    method: "PATCH",
    body: {
      title: text(formData, "title") || undefined,
      category: text(formData, "category") || undefined,
      expiresAt: text(formData, "expiresAt") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/documents");
  return { status: "success", message: "Document updated." };
}

export async function deleteDocument(formData: FormData) {
  const result = await portalCall(`/documents/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath("/portal/documents");
}

export async function updateInsurance(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall(`/insurance/${text(formData, "id")}`, {
    method: "PATCH",
    body: {
      providerName: text(formData, "providerName") || undefined,
      policyNumber: text(formData, "policyNumber") || undefined,
      startDate: text(formData, "startDate") || undefined,
      endDate: text(formData, "endDate") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/insurance");
  return { status: "success", message: "Insurance updated." };
}

export async function deleteInsurance(formData: FormData) {
  const result = await portalCall(`/insurance/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath("/portal/insurance");
}

export async function updateRepair(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/maintenance/${id}`, {
    method: "PATCH",
    body: {
      description: text(formData, "description") || undefined,
      category: text(formData, "category") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/repairs/${id}`);
  return { status: "success", message: "Repair updated." };
}

export async function updateAssignment(_previous: FormState, formData: FormData): Promise<FormState> {
  const propertyIds = formData.getAll("propertyIds").map(String).filter(Boolean);
  const permissions = formData.getAll("permissions").map(String).filter(Boolean);
  if (!propertyIds.length || !permissions.length) {
    return { status: "error", message: "Choose at least one property and one permission." };
  }
  const result = await portalCall(`/managers/assignments/${text(formData, "id")}`, {
    method: "PATCH",
    body: { propertyIds, permissions },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/managers");
  return { status: "success", message: "Assignment updated." };
}

export async function deleteAssignment(formData: FormData) {
  const result = await portalCall(`/managers/assignments/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath("/portal/managers");
}

export async function updateRentSchedule(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall(`/tenancies/${text(formData, "tenancyId")}/rent-schedule`, {
    method: "PATCH",
    body: {
      amount: text(formData, "amount") || undefined,
      dueDay: numberOr(formData, "dueDay", 1),
      graceDays: numberOr(formData, "graceDays", 0),
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/rent");
  return { status: "success", message: "Rent schedule updated." };
}

export async function updateRentRecord(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/rent/records/${id}`, {
    method: "PATCH",
    body: {
      amountDue: text(formData, "amountDue") || undefined,
      note: text(formData, "note") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath(`/portal/rent/${id}`);
  return { status: "success", message: "Rent record updated." };
}

export async function withdrawRentPayment(formData: FormData) {
  const recordId = text(formData, "recordId");
  const result = await portalCall(`/rent/payments/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath(`/portal/rent/${recordId}`);
}

export async function deletePropertyMedia(formData: FormData) {
  const propertyId = text(formData, "propertyId");
  const result = await portalCall(`/properties/media/${text(formData, "id")}`, { method: "DELETE" });
  if (!result.ok) return;
  revalidatePath(`/portal/properties/${propertyId}`);
}

export async function generateRent(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/rent/obligations/generate", {
    method: "POST",
    body: {
      tenancyId: text(formData, "tenancyId"),
      from: text(formData, "from"),
      to: text(formData, "to"),
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/rent");
  return { status: "success", message: "Rent schedule generated from the active agreement." };
}

export async function changeTenancy(formData: FormData) {
  const id = text(formData, "id");
  const propertyId = text(formData, "propertyId");
  const intent = text(formData, "intent");
  const path =
    intent === "terminate" ? "terminate" : intent === "complete" ? "complete" : "activate";
  const result = await portalCall(`/tenancies/${id}/${path}`, { method: "POST", body: {} });
  const back = propertyId ? `/portal/properties/${propertyId}` : "/portal/properties";
  if (!result.ok) redirect(`${back}?error=${encodeURIComponent(result.message)}`);
  revalidatePath("/portal/invitations");
  revalidatePath("/portal/properties");
  revalidatePath(back);
}

export async function addInspectionItem(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/inspections/${id}/items`, {
    method: "POST",
    body: {
      kind: text(formData, "kind") || "NOTE",
      label: text(formData, "label"),
      valueText: text(formData, "valueText") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/inspections");
  return { status: "success", message: "Inspection item added." };
}

export async function completeInspection(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/inspections/${id}/complete`, {
    method: "POST",
    body: {
      generalCondition: text(formData, "generalCondition"),
      comments: text(formData, "comments") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/inspections");
  return { status: "success", message: "Inspection completed." };
}

export async function addHandoverItem(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/handovers/${id}/items`, {
    method: "POST",
    body: {
      kind: text(formData, "kind") || "METER",
      label: text(formData, "label"),
      valueText: text(formData, "valueText") || undefined,
      numericValue: text(formData, "numericValue") || undefined,
      unit: text(formData, "unit") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/handover");
  return { status: "success", message: "Handover item added." };
}

export async function confirmHandover(formData: FormData) {
  const id = text(formData, "id");
  await portalCall(`/handovers/${id}/confirm`, { method: "POST", body: {} });
  revalidatePath("/portal/handover");
}

export async function respondAssignment(formData: FormData) {
  const id = text(formData, "id");
  const intent = text(formData, "intent");
  const path = intent === "accept" ? "accept" : intent === "decline" ? "decline" : "revoke";
  const result = await portalCall(`/managers/assignments/${id}/${path}`, { method: "POST", body: {} });
  if (!result.ok) redirect(`/portal/managers?error=${encodeURIComponent(result.message)}`);
  revalidatePath("/portal/managers");
}

export async function markNotificationRead(formData: FormData) {
  await portalCall(`/notifications/${text(formData, "id")}/read`, { method: "PATCH" });
  revalidatePath("/portal/notifications");
}

export async function markChatRead(formData: FormData) {
  await portalCall(`/chat/messages/${text(formData, "id")}/read`, { method: "POST", body: {} });
  revalidatePath("/portal/chat");
}

export async function editChatMessage(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/chat/messages/${id}`, {
    method: "PATCH",
    body: { body: text(formData, "body") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/chat");
  return idleForm;
}

export async function deleteChatMessage(formData: FormData) {
  await portalCall(`/chat/messages/${text(formData, "id")}`, { method: "DELETE" });
  revalidatePath("/portal/chat");
}

export async function recalculateSubscription() {
  await portalCall("/subscriptions/recalculate", { method: "POST", body: {} });
  revalidatePath("/portal/subscription");
}

export async function openSubscriptionInvoice() {
  await portalCall("/subscriptions/invoices", { method: "POST", body: {} });
  revalidatePath("/portal/subscription");
}

export async function createSupportTicket(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/support/tickets", {
    method: "POST",
    body: { subject: text(formData, "subject"), body: text(formData, "body") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/support");
  return { status: "success", message: "Support ticket opened." };
}

export async function createOrganization(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/organizations", {
    method: "POST",
    body: {
      name: text(formData, "name"),
      organizationType: text(formData, "organizationType") || "BUSINESS",
      email: text(formData, "email") || undefined,
      phone: text(formData, "phone") || undefined,
      addressLine: text(formData, "addressLine") || undefined,
    },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/organization");
  return { status: "success", message: "Organization created." };
}

export async function addOrganizationMember(_previous: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const result = await portalCall(`/organizations/${id}/members`, {
    method: "POST",
    body: { userId: text(formData, "userId"), memberRole: text(formData, "memberRole") || "MEMBER" },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/organization");
  return { status: "success", message: "Member added." };
}

export async function sendPhoneCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall<{ reason?: string; sent?: boolean }>("/auth/phone/send", {
    method: "POST",
    body: { phone: text(formData, "phone") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  if (result.data.sent === false) {
    return { status: "error", message: result.data.reason === "SMS_NOT_CONFIGURED" ? "SMS is not configured, so the code was not delivered." : "The phone code was not delivered." };
  }
  return { status: "success", message: "Verification code sent." };
}

export async function verifyPhoneCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = await portalCall("/auth/phone/verify", {
    method: "POST",
    body: { phone: text(formData, "phone"), code: text(formData, "code") },
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/portal/settings");
  return { status: "success", message: "Phone verified." };
}

export async function revokeSession(formData: FormData) {
  await portalCall(`/auth/sessions/${text(formData, "id")}`, { method: "DELETE" });
  revalidatePath("/portal/settings");
}

export async function logoutAll() {
  await portalCall("/auth/logout-all", { method: "POST", body: {}, onUnauthorized: "return" });
  await clearPortalSession();
  redirect("/portal/login");
}

export async function deactivateAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  if (text(formData, "confirm") !== "DEACTIVATE") {
    return { status: "error", message: "Type DEACTIVATE to confirm." };
  }
  const result = await portalCall("/users/me/deactivate", { method: "POST", body: {} });
  if (!result.ok) return { status: "error", message: result.message };
  await clearPortalSession();
  redirect("/portal/login");
}

async function finishSignIn(session: SessionPayload) {
  const savedLanguage = normalizeLanguage(session.user.preferredLanguage);
  if (savedLanguage) await storePreference("language", savedLanguage);
  const onboarding = await readOnboarding();
  const roles = session.roles ?? [];
  await storePortalSession({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: session.user,
    roles,
    activeRole: session.user.preferredPortalRole ?? onboarding.role ?? roles[0],
  });
  const role = onboarding.role;
  if (role && !roles.includes(role)) {
    await portalCall("/users/me/roles", { method: "POST", body: { role } });
  }
  const active = role ?? session.user.preferredPortalRole ?? roles[0];
  if (active && isRole(active)) {
    await portalCall("/auth/active-role", { method: "POST", body: { role: active } });
    const profile = await readPortalProfile();
    if (profile) {
      const nextRoles = profile.roles.includes(active) ? profile.roles : [...profile.roles, active];
      await updatePortalProfile({ ...profile, roles: nextRoles, activeRole: active });
    }
    await applyAccountCategory(active);
  }
}

async function applyAccountCategory(role: PortalRole) {
  const onboarding = await readOnboarding();
  if (!onboarding.account || role === "MANAGER") return;
  const path = role === "TENANT" ? "/users/me/tenant-profile" : "/users/me/owner-profile";
  if (onboarding.account === "BUSINESS" && role === "OWNER") {
    const me = await portalCall<{ ownerProfile?: { organizationId?: string | null } }>("/users/me");
    let organizationId = me.ok ? me.data.ownerProfile?.organizationId ?? undefined : undefined;
    if (!organizationId) {
      const profile = await readPortalProfile();
      const org = await portalCall<{ id: string }>("/organizations", {
        method: "POST",
        body: { name: `${profile?.firstName ?? "Owner"} organization`, organizationType: "BUSINESS" },
      });
      if (!org.ok) return;
      organizationId = org.data.id;
    }
    await portalCall(path, { method: "PATCH", body: { category: "BUSINESS", organizationId } });
    return;
  }
  await portalCall(path, { method: "PATCH", body: { category: onboarding.account } });
}

async function upload(path: string, formData: FormData, fields: Record<string, string | undefined> = {}) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, status: 400, message: "Choose a file. Photos, PDF, audio, and video are accepted." };
  }
  const body = new FormData();
  body.append("file", file, file.name);
  for (const [key, value] of Object.entries(fields)) {
    if (value) body.append(key, value);
  }
  return portalCall(path, { method: "POST", form: body });
}

function toIso(value: string) {
  if (!value) return value;
  if (value.length === 16) return `${value}:00.000Z`;
  return value;
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function numberOr(formData: FormData, key: string, fallback: number) {
  const value = Number(text(formData, key));
  return Number.isFinite(value) ? value : fallback;
}

async function messages() {
  const { language } = await readOnboarding();
  return authCopy(language);
}

function isRole(value: string): value is PortalRole {
  return value === "OWNER" || value === "TENANT" || value === "MANAGER";
}
