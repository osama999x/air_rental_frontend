"use client";

import { useActionState } from "react";
import { BrandLockup, BrandMark } from "@/components/brand/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { submitAdminLogin } from "@/features/admin/actions";
import type { LoginState } from "@/features/admin/types";

const initialState: LoginState = { step: "credentials", status: "idle", message: "" };

export function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState(submitAdminLogin, initialState);

  return (
    <div className="portal-auth admin-shell">
      <aside className="portal-auth-panel">
        <div>
          <div className="inline-flex rounded-[28px] bg-white px-5 py-4 shadow-[0_16px_40px_rgba(8,20,40,0.18)]">
            <BrandLockup className="h-28 w-auto" />
          </div>
          <h2 className="mt-6 max-w-md text-4xl font-semibold tracking-tight">Operator console</h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/80">
            Platform staff review users, properties, subscriptions, and support. Owner and tenant accounts stay on the portal.
          </p>
        </div>
      </aside>
      <section className="portal-auth-main">
      <div className="admin-card w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <BrandMark href="/admin/login" compact />
          <ThemeToggle />
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-navy">Admin sign in</h1>
        <p className="mt-2 text-sm text-muted">
          Platform operators sign in here. Owner, tenant, and manager accounts use the portal.
        </p>
        {expired && state.status === "idle" ? (
          <p className="mt-4 text-sm text-alert" role="alert">
            Your session expired. Sign in again.
          </p>
        ) : null}
        {state.message ? (
          <p className={`mt-4 text-sm ${state.status === "error" ? "text-alert" : "text-muted"}`} role="status">
            {state.message}
          </p>
        ) : null}
        {state.step === "mfa" ? (
          <form action={action} className="mt-6 grid gap-4">
            {state.otpauthUrl ? (
              <p className="rounded-2xl bg-background px-3 py-3 text-sm break-all">
                <a className="text-accent-ink underline" href={state.otpauthUrl}>
                  Open authenticator setup
                </a>
              </p>
            ) : null}
            <label className="grid gap-1 text-sm font-medium">
              Authentication code
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                className="h-12 rounded-2xl border border-line bg-background px-3 outline-none focus:border-accent"
              />
            </label>
            <Button type="submit" name="intent" value="mfa" disabled={pending}>
              {pending ? "Checking…" : "Verify"}
            </Button>
            <Button type="submit" name="intent" value="restart" variant="secondary" formNoValidate disabled={pending}>
              Use a different account
            </Button>
          </form>
        ) : (
          <form action={action} className="mt-6 grid gap-4">
            <label className="grid gap-1 text-sm font-medium">
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                className="h-12 rounded-2xl border border-line bg-background px-3 outline-none focus:border-accent"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="h-12 rounded-2xl border border-line bg-background px-3 outline-none focus:border-accent"
              />
            </label>
            <Button type="submit" disabled={pending}>
              {pending ? "Signing in…" : "Continue"}
            </Button>
          </form>
        )}
      </div>
      </section>
    </div>
  );
}
