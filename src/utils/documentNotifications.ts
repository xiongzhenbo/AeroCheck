import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Badge } from '@capawesome/capacitor-badge';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { DocumentItem } from '../types/checklist';
import {
  evaluateDocument,
  formatLocalDate,
  sortEvaluatedDocuments,
} from './documentStatus';

const CHANNEL_ID = 'aerocheck-cert-expiry';
const SUMMARY_NOTIFICATION_ID = 900001;
const TEST_NOTIFICATION_ID = 900002;
const LAST_NOTIFIED_KEY = 'aerocheck_doc_last_notified_v1';

export type AppNotificationPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface LauncherBadgeResult {
  applied: boolean;
  honorApplied?: boolean;
  huaweiApplied?: boolean;
  shortcutApplied?: boolean;
  notificationsEnabled?: boolean;
  channelBadgeEnabled?: boolean;
}

interface LauncherBadgePluginInterface {
  setBadge(options: { count: number }): Promise<LauncherBadgeResult>;
  openNotificationSettings(): Promise<void>;
}

const LauncherBadge = registerPlugin<LauncherBadgePluginInterface>('LauncherBadge');

function hashStringToPositiveInt(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  // Keep ID in [1000, 899999] so it never collides with SUMMARY/TEST IDs
  return (Math.abs(hash) % 890000) + 1000;
}

export async function getNotificationPermissionState(): Promise<AppNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export async function requestNotificationPermissionState(): Promise<AppNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return 'granted';
      const req = await LocalNotifications.requestPermissions();
      if (req.display === 'granted') return 'granted';
      if (req.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    if (res === 'granted') return 'granted';
    if (res === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

async function ensureAndroidNotificationChannel(language: Language): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: language === 'en' ? 'Certificate Expiry Alerts' : '证件到期提醒',
      description:
        language === 'en'
          ? 'Reminders before and on certificate expiration dates'
          : '证件预到期与到期当日系统提醒',
      importance: 4,
      visibility: 1,
      lights: true,
      lightColor: '#F59E0B',
      vibration: true,
    });
  } catch {
    // Ignore channel errors on unsupported platforms
  }
}

export async function syncAppBadgeCount(alertCount: number): Promise<LauncherBadgeResult | null> {
  const safeCount = Math.max(0, Math.floor(alertCount));
  let nativeResult: LauncherBadgeResult | null = null;

  if (Capacitor.isNativePlatform()) {
    try {
      nativeResult = await LauncherBadge.setBadge({ count: safeCount });
    } catch {
      // Ignore if native LauncherBadge plugin is unavailable
    }

    try {
      if (safeCount > 0) {
        await Badge.set({ count: safeCount });
      } else {
        await Badge.clear();
      }
    } catch {
      // Ignore if launcher blocks ShortcutBadger
    }
  }

  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    try {
      if (safeCount > 0 && typeof nav.setAppBadge === 'function') {
        await nav.setAppBadge(safeCount);
      } else if (safeCount === 0 && typeof nav.clearAppBadge === 'function') {
        await nav.clearAppBadge();
      }
    } catch {
      // Ignore unsupported Badging API
    }
  }

  return nativeResult;
}

export async function openNativeNotificationSettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await LauncherBadge.openNotificationSettings();
    return true;
  } catch {
    return false;
  }
}

export async function syncDocumentRemindersAndBadge(
  documents: DocumentItem[],
  language: Language,
  options?: { allowPrompt?: boolean }
): Promise<{ permission: AppNotificationPermission; alertCount: number }> {
  const now = new Date();
  const sorted = sortEvaluatedDocuments(documents, now);
  const alerting = sorted.filter((ev) => ev.isAlerting);
  const alertCount = alerting.length;

  await syncAppBadgeCount(alertCount);

  let permission = await getNotificationPermissionState();
  if (permission === 'prompt' && options?.allowPrompt) {
    permission = await requestNotificationPermissionState();
  }

  if (permission !== 'granted') {
    return { permission, alertCount };
  }

  const todayStr = formatLocalDate(now);
  const alertSignature = `${todayStr}|${alerting
    .map((ev) => `${ev.doc.id}:${ev.status}:${ev.doc.expiryDate}`)
    .join(',')}`;

  let shouldNotifySummaryNow = false;
  if (alertCount > 0) {
    try {
      const prevSig = localStorage.getItem(LAST_NOTIFIED_KEY);
      if (prevSig !== alertSignature) {
        shouldNotifySummaryNow = true;
        localStorage.setItem(LAST_NOTIFIED_KEY, alertSignature);
      }
    } catch {
      // Ignore storage access issues
    }
  } else {
    try {
      localStorage.removeItem(LAST_NOTIFIED_KEY);
    } catch {
      // Ignore
    }
  }

  if (Capacitor.isNativePlatform()) {
    await ensureAndroidNotificationChannel(language);

    // Clear all old pending schedules before re-syncing cleanly
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
    } catch {
      // Ignore cancel errors
    }

    // Clear active summary notification if everything is normal
    if (alertCount === 0) {
      try {
        await LocalNotifications.removeDeliveredNotificationsById({
          ids: [SUMMARY_NOTIFICATION_ID],
        });
      } catch {
        // Ignore
      }
    }

    const toSchedule: Array<{
      id: number;
      title: string;
      body: string;
      channelId: string;
      schedule: { at: Date; allowWhileIdle: boolean };
      isExactNotification: boolean;
      badge: number;
      foreground: boolean;
      autoCancel: boolean;
      extra: { page: string; docId?: string };
    }> = [];

    // 1. Schedule future 09:00 AM local notifications for active (non-dismissed) documents
    for (const rawDoc of documents) {
      if (rawDoc.dismissed) continue;
      const ev = evaluateDocument(rawDoc, now);

      if (ev.daysUntilRemind > 0) {
        const remindAt = new Date(
          ev.remindStartDate.getFullYear(),
          ev.remindStartDate.getMonth(),
          ev.remindStartDate.getDate(),
          9,
          0,
          0
        );
        if (remindAt.getTime() > Date.now()) {
          toSchedule.push({
            id: hashStringToPositiveInt(`${rawDoc.id}:warn:${rawDoc.expiryDate}`),
            title:
              language === 'en'
                ? `Certificate Pre-Expiry: ${rawDoc.name}`
                : `证件预到期提醒：${rawDoc.name}`,
            body:
              language === 'en'
                ? `Expires on ${rawDoc.expiryDate}. Please arrange renewal soon.`
                : `将于 ${rawDoc.expiryDate} 到期，请及时安排换证或复审。`,
            channelId: CHANNEL_ID,
            schedule: { at: remindAt, allowWhileIdle: true },
            isExactNotification: false,
            badge: Math.max(1, alertCount + 1),
            foreground: true,
            autoCancel: true,
            extra: { page: 'documents', docId: rawDoc.id },
          });
        }
      }

      if (ev.daysUntilExpiry > 0) {
        const expiryAt = new Date(
          ev.expiryDate.getFullYear(),
          ev.expiryDate.getMonth(),
          ev.expiryDate.getDate(),
          9,
          0,
          0
        );
        if (expiryAt.getTime() > Date.now()) {
          toSchedule.push({
            id: hashStringToPositiveInt(`${rawDoc.id}:exp:${rawDoc.expiryDate}`),
            title:
              language === 'en'
                ? `Certificate Expired Today: ${rawDoc.name}`
                : `证件今日到期：${rawDoc.name}`,
            body:
              language === 'en'
                ? `${rawDoc.name} reaches expiry today (${rawDoc.expiryDate}).`
                : `「${rawDoc.name}」今日（${rawDoc.expiryDate}）到期，请注意核查。`,
            channelId: CHANNEL_ID,
            schedule: { at: expiryAt, allowWhileIdle: true },
            isExactNotification: false,
            badge: Math.max(1, alertCount + 1),
            foreground: true,
            autoCancel: true,
            extra: { page: 'documents', docId: rawDoc.id },
          });
        }
      }
    }

    // 2. Post an active summary notification with exact badge count when alerts exist
    if (shouldNotifySummaryNow && alertCount > 0) {
      const expiredCount = alerting.filter((ev) => ev.status === 'expired').length;
      const warningCount = alerting.filter((ev) => ev.status === 'warning').length;
      const previewNames = alerting
        .slice(0, 3)
        .map((ev) => ev.doc.name)
        .join(language === 'en' ? ', ' : '、');
      const moreSuffix =
        alerting.length > 3
          ? language === 'en'
            ? ` +${alerting.length - 3} more`
            : ` 等 ${alerting.length} 项`
          : '';

      const title =
        language === 'en'
          ? `${alertCount} Certificate Alert${alertCount > 1 ? 's' : ''}`
          : `有 ${alertCount} 项证件需要关注`;
      const body =
        language === 'en'
          ? `Expired: ${expiredCount}, Pre-expiry: ${warningCount} (${previewNames}${moreSuffix})`
          : `已到期 ${expiredCount} 项，预到期 ${warningCount} 项：${previewNames}${moreSuffix}`;

      toSchedule.push({
        id: SUMMARY_NOTIFICATION_ID,
        title,
        body,
        channelId: CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 600), allowWhileIdle: true },
        isExactNotification: false,
        badge: alertCount,
        foreground: true,
        autoCancel: true,
        extra: { page: 'documents' },
      });
    }

    if (toSchedule.length > 0) {
      try {
        await LocalNotifications.schedule({ notifications: toSchedule });
      } catch {
        // Ignore schedule failures on restricted devices
      }
    }
  } else if (shouldNotifySummaryNow && alertCount > 0 && 'Notification' in window) {
    try {
      const previewNames = alerting
        .slice(0, 3)
        .map((ev) => ev.doc.name)
        .join(language === 'en' ? ', ' : '、');
      new Notification(
        language === 'en'
          ? `AeroCheck: ${alertCount} Certificate Alert(s)`
          : `AeroCheck：有 ${alertCount} 项证件提醒`,
        {
          body: previewNames,
          icon: '/pwa-192x192.png',
          tag: 'aerocheck-cert-summary',
        }
      );
    } catch {
      // Ignore web Notification restrictions (e.g. Android browsers requiring SW registration)
    }
  }

  return { permission, alertCount };
}

export async function sendTestDocumentNotification(
  language: Language,
  alertCount: number
): Promise<boolean> {
  const t = TRANSLATIONS[language];
  let permission = await getNotificationPermissionState();
  if (permission === 'prompt') {
    permission = await requestNotificationPermissionState();
  }
  if (permission !== 'granted') return false;

  await syncAppBadgeCount(alertCount);

  if (Capacitor.isNativePlatform()) {
    await ensureAndroidNotificationChannel(language);
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIFICATION_ID,
            title: t.notifTestTitle,
            body: t.notifTestBody(alertCount),
            channelId: CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true },
            isExactNotification: false,
            badge: alertCount > 0 ? alertCount : 1,
            foreground: true,
            autoCancel: true,
            extra: { page: 'documents' },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      new Notification(t.notifTestTitle, {
        body: t.notifTestBody(alertCount),
        icon: '/pwa-192x192.png',
        tag: 'aerocheck-cert-test',
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
