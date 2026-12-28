"use client";

export type SyncEventType =
  | "project_created"
  | "project_updated"
  | "project_deleted"
  | "brief_analyzed"
  | "answers_submitted"
  | "canvas_updated";

export interface SyncMessage {
  type: SyncEventType;
  projectId?: string;
  timestamp: string;
  sourceTabId: string;
}

const CHANNEL_NAME = "briefready-live-sync";
const STORAGE_PING_KEY = "briefready:last-sync-event";
const LOCAL_CACHE_KEY = "briefready:projects-cache";

let tabIdCache: string | null = null;
function getTabId(): string {
  if (tabIdCache) return tabIdCache;
  tabIdCache =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `tab_${Math.random().toString(36).slice(2, 10)}`;
  return tabIdCache;
}

/**
 * Broadcasts a project change across all open /client and /freelancer tabs
 * using BroadcastChannel + localStorage event fallback at $0 cost.
 */
export function broadcastProjectSync(type: SyncEventType, projectId?: string): void {
  if (typeof window === "undefined") return;

  const payload: SyncMessage = {
    type,
    projectId,
    timestamp: new Date().toISOString(),
    sourceTabId: getTabId(),
  };

  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }

  try {
    window.localStorage.setItem(STORAGE_PING_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Subscribes to cross-tab project updates (BroadcastChannel + storage event + window focus).
 */
export function subscribeProjectSync(onSync: (message: SyncMessage) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const currentTabId = getTabId();
  let channel: BroadcastChannel | null = null;

  const handleMessage = (msg: SyncMessage | null | undefined) => {
    if (!msg || typeof msg !== "object" || msg.sourceTabId === currentTabId) {
      return;
    }
    onSync(msg);
  };

  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        handleMessage(event.data);
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_PING_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as SyncMessage;
      handleMessage(parsed);
    } catch {
      // Ignore malformed storage payload
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    if (channel) {
      channel.close();
    }
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveProjectsCache<T>(projects: T[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota overflow (e.g., multiple large images)
  }
}

export function loadProjectsCache<T>(): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}
