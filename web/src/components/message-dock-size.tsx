"use client";

const sizeKey = "uabc-message-dock-size";
export type MessageDockSize = "compact" | "expanded";
export const messageDockSizeEvent = "uabc:message-dock-size";

export function getMessageDockSize(): MessageDockSize {
  try {
    const stored = window.localStorage.getItem(sizeKey);
    if (stored === "compact" || stored === "expanded") return stored;
  } catch { /* Private browsing can block storage. */ }
  try { return window.matchMedia("(max-width: 600px)").matches ? "compact" : "expanded"; }
  catch { return "expanded"; }
}

export function setMessageDockSize(size: MessageDockSize) {
  try { window.localStorage.setItem(sizeKey, size); } catch { /* Private browsing can block storage. */ }
  window.dispatchEvent(new Event(messageDockSizeEvent));
}
