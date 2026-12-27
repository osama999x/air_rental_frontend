/* global importScripts, firebase */
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAUG9Lcsz6JB-JjSMxuSg4eekxH9DA2vO0",
  authDomain: "air-rental-7d00c.firebaseapp.com",
  projectId: "air-rental-7d00c",
  storageBucket: "air-rental-7d00c.firebasestorage.app",
  messagingSenderId: "731490109917",
  appId: "1:731490109917:web:f8d220b2d9a9bfeadd4e34",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "Rentencil";
  const body = payload.notification?.body || "";
  const data = payload.data || {};
  self.registration.showNotification(title, {
    body,
    data,
    icon: "/brand/rentencil-mark.png",
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let path = "/portal/notifications";
  if (data.type === "chat.message" || data.chatId) path = "/portal/chat";
  else if (data.rentRecordId) path = "/portal/rent/" + data.rentRecordId;
  event.waitUntil(self.clients.openWindow(path));
});
