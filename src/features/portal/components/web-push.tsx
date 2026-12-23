"use client";

import { useEffect, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { Phrase } from "@/features/portal/components/phrase";

const firebaseConfig = {
  apiKey: "AIzaSyAUG9Lcsz6JB-JjSMxuSg4eekxH9DA2vO0",
  authDomain: "air-rental-7d00c.firebaseapp.com",
  projectId: "air-rental-7d00c",
  storageBucket: "air-rental-7d00c.firebasestorage.app",
  messagingSenderId: "731490109917",
  appId: "1:731490109917:web:f8d220b2d9a9bfeadd4e34",
};

const TOKEN_KEY = "portal_push_token";
let pending: Promise<string | null> | null = null;

async function registerToken() {
  if (!pending) pending = registerTokenOnce().finally(() => { pending = null; });
  return pending;
}

async function registerTokenOnce() {
  if (!(await isSupported())) return null;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return null;
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const messaging = getMessaging(app);
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  const token = await getToken(messaging, {
    serviceWorkerRegistration: registration,
    ...(vapidKey ? { vapidKey } : {}),
  });
  if (!token) return null;
  const response = await fetch("/portal/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, platform: "WEB" }),
  });
  if (!response.ok) return null;
  sessionStorage.setItem(TOKEN_KEY, token);
  onMessage(messaging, (payload) => {
    const title = payload.notification?.title || "Air Rental";
    const body = payload.notification?.body || "";
    if (Notification.permission === "granted") new Notification(title, { body });
  });
  return token;
}

export async function clearWebPush() {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return;
  await fetch(`/portal/devices/${encodeURIComponent(token)}`, { method: "DELETE" });
  sessionStorage.removeItem(TOKEN_KEY);
}

export function WebPush({ compact = false }: { compact?: boolean }) {
  const [note, setNote] = useState("");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!("Notification" in window)) {
      setHidden(true);
      return;
    }
    if (Notification.permission === "granted") {
      setHidden(true);
      registerToken().catch(() => undefined);
    }
  }, []);

  if (hidden) return null;

  const enable = () => {
    registerToken()
      .then((token) => setNote(token ? "Notifications are on." : "Notifications were not enabled."))
      .catch(() => setNote("Notifications were not enabled."));
  };

  if (compact) {
    return (
      <div className="mt-1">
        <button
          type="button"
          className="w-full rounded-2xl px-3 py-2 text-left text-sm font-medium text-navy hover:bg-background"
          onClick={enable}
        >
          <Phrase text="Enable notifications" />
        </button>
        {note ? <p className="px-3 text-xs text-muted"><Phrase text={note} /></p> : null}
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-2xl bg-card px-3 py-3">
      <p className="text-xs text-muted"><Phrase text="Turn on browser notifications for chat and rent alerts." /></p>
      <button
        type="button"
        className="mt-2 text-sm font-semibold text-accent-ink"
        onClick={enable}
      >
        <Phrase text="Enable notifications" />
      </button>
      {note ? <p className="mt-1 text-xs text-muted"><Phrase text={note} /></p> : null}
    </div>
  );
}

export function SignOutLink({ className, label }: { className: string; label: string }) {
  return (
    <a
      href="/portal/session/logout"
      className={className}
      onClick={(event) => {
        event.preventDefault();
        clearWebPush().finally(() => {
          window.location.href = "/portal/session/logout";
        });
      }}
    >
      <Phrase text={label} />
    </a>
  );
}
