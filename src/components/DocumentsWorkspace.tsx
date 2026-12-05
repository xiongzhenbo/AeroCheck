import { Capacitor } from '@capacitor/core';
import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { DocumentItem } from '../types/checklist';
import { AppNotificationPermission } from '../utils/documentNotifications';
import { sortEvaluatedDocuments } from '../utils/documentStatus';

interface DocumentsWorkspaceProps {
  language: Language;
  documents: DocumentItem[];
  referenceNow: Date;
  notificationPermission: AppNotificationPermission;
  testNotifMessage: string | null;
  onRequestNotifications: () => void;
  onSendTestNotification: () => void;
  onOpenNotificationSettings?: () => void;
  onOpenAddDocument: () => void;
  onOpenEditDocument: (doc: DocumentItem) => void;
  onRequestRestoreNormal: (doc: DocumentItem) => void;
  onReactivateAlert: (docId: string) => void;
}

export const DocumentsWorkspace: React.FC<DocumentsWorkspaceProps> = ({
  language,
  documents,
  referenceNow,
  notificationPermission,
  testNotifMessage,
  onRequestNotifications,
  onSendTestNotification,
  onOpenNotificationSettings,
  onOpenAddDocument,
  onOpenEditDocument,
  onRequestRestoreNormal,
  onReactivateAlert,
}) => {
  const t = TRANSLATIONS[language];
  const isNative = Capacitor.isNativePlatform();
  const sortedDocs = sortEvaluatedDocuments(documents, referenceNow);

  const expiredCount = sortedDocs.filter((ev) => ev.status === 'expired').length;
  const warningCount = sortedDocs.filter((ev) => ev.status === 'warning').length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-10 space-y-4">
      {/* Header & Summary Panel */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A23] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {t.docsPageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {t.docsPageSub}
            </p>
            <p className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 pt-0.5">
              {t.docAlertSummary(expiredCount, warningCount, sortedDocs.length)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notificationPermission === 'granted' && (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t.notifTestBtn}</span>
              </button>
            )}
            {isNative && onOpenNotificationSettings && (
              <button
                type="button"
                onClick={onOpenNotificationSettings}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>{t.notifBadgeSettingsBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddDocument}
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addDocBtn}</span>
            </button>
          </div>
        </div>

        {/* Notification Status / Prompt Bar */}
        {notificationPermission === 'prompt' && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed min-w-0 flex-1">
              <BellRing className="w-4 h-4 shrink-0" />
              <span>{t.notifEnablePrompt}</span>
            </div>
            <button
              type="button"
              onClick={onRequestNotifications}
              className="min-h-[38px] px-3.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-500 cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.notifEnableBtn}
            </button>
          </div>
        )}

        {notificationPermission === 'denied' && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-50/80 dark:bg-rose-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <BellOff className="w-4 h-4 shrink-0" />
              <span>{t.notifDeniedTip}</span>
            </div>
            {isNative && onOpenNotificationSettings && (
              <button
                type="button"
                onClick={onOpenNotificationSettings}
                className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.notifBadgeSettingsBtn}
              </button>
            )}
          </div>
        )}

        {testNotifMessage && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {testNotifMessage}
          </div>
        )}
      </section>

      {/* Documents List */}
      {sortedDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131A23] px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t.docEmptyTitle}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {t.docEmptySub}
          </p>
          <button
            type="button"
            onClick={onOpenAddDocument}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addFirstDocBtn}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedDocs.map((ev) => {
            const { doc, status, daysUntilExpiry, daysUntilRemind, isAlerting } = ev;

            const cardClass =
              status === 'expired'
                ? 'bg-rose-50 border-rose-400 dark:bg-rose-950/40 dark:border-rose-500/75'
                : status === 'warning'
                ? 'bg-amber-50 border-amber-400 dark:bg-amber-950/35 dark:border-amber-500/75'
                : 'bg-white border-slate-200 dark:bg-[#131A23] dark:border-slate-800';

            const statusLabel = doc.dismissed
              ? t.docStatusRestored
              : status === 'expired'
              ? daysUntilExpiry === 0
                ? t.docStatusDueToday
                : t.docStatusExpired
              : status === 'warning'
              ? t.docStatusWarning
              : t.docStatusNormal;

            const statusTextClass =
              status === 'expired'
                ? 'text-rose-700 dark:text-rose-300'
                : status === 'warning'
                ? 'text-amber-700 dark:text-amber-300'
                : doc.dismissed
                ? 'text-slate-600 dark:text-slate-400'
                : 'text-emerald-700 dark:text-emerald-400';

            const timingDetail = doc.dismissed
              ? daysUntilExpiry < 0
                ? t.docOverdueDays(Math.abs(daysUntilExpiry))
                : daysUntilExpiry === 0
                ? t.docStatusDueToday
                : t.docRemainingDays(daysUntilExpiry)
              : status === 'expired'
              ? daysUntilExpiry < 0
                ? t.docOverdueDays(Math.abs(daysUntilExpiry))
                : t.docStatusDueToday
              : status === 'warning'
              ? t.docRemainingDays(daysUntilExpiry)
              : `${t.docDaysUntilRemind(daysUntilRemind)} · ${t.docRemainingDays(daysUntilExpiry)}`;

            const leadText = t.docRemindLeadText(doc.remindBeforeValue, doc.remindBeforeUnit);

            return (
              <div
                key={doc.id}
                className={`rounded-xl border px-4 py-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cardClass}`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${statusTextClass}`}
                    >
                      {status === 'expired' ? (
                        <AlertOctagon className="w-4 h-4 shrink-0" />
                      ) : status === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      <span>{statusLabel}</span>
                    </span>

                    <span className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                      {doc.name}
                    </span>

                    {doc.docNumber && (
                      <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        · {doc.docNumber}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-slate-600 dark:text-slate-400">
                    <span>
                      {t.docExpiryLabel} {doc.expiryDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.docRemindLeadLabel} {leadText}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${statusTextClass}`}>{timingDetail}</span>
                  </div>

                  {doc.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {doc.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {isAlerting && (
                    <button
                      type="button"
                      onClick={() => onRequestRestoreNormal(doc)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#0D1117] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{t.restoreNormalBtn}</span>
                    </button>
                  )}

                  {doc.dismissed && (
                    <button
                      type="button"
                      onClick={() => onReactivateAlert(doc.id)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-amber-700 dark:text-amber-300 border border-amber-400/50 hover:bg-amber-500/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.reactivateAlertBtn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenEditDocument(doc)}
                    aria-label={t.edit}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t.edit}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
