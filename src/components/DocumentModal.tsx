import React, { useEffect, useState } from 'react';
import { BellRing, Trash2, X } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { DocumentItem, RemindUnit } from '../types/checklist';
import { formatLocalDate, parseLocalDate, subtractReminderPeriod } from '../utils/documentStatus';

interface DocumentModalProps {
  language: Language;
  isOpen: boolean;
  editingDoc: DocumentItem | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    docNumber: string;
    expiryDate: string;
    remindBeforeValue: number;
    remindBeforeUnit: RemindUnit;
    notes: string;
    resetDismissed?: boolean;
  }) => void;
  onDelete?: (id: string) => void;
  onReactivateAlert?: (id: string) => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  language,
  isOpen,
  editingDoc,
  onClose,
  onSave,
  onDelete,
  onReactivateAlert,
}) => {
  const [name, setName] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [remindBeforeValue, setRemindBeforeValue] = useState('1');
  const [remindBeforeUnit, setRemindBeforeUnit] = useState<RemindUnit>('months');
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const t = TRANSLATIONS[language];

  useEffect(() => {
    if (isOpen) {
      if (editingDoc) {
        setName(editingDoc.name);
        setDocNumber(editingDoc.docNumber || '');
        setExpiryDate(editingDoc.expiryDate);
        setRemindBeforeValue(String(editingDoc.remindBeforeValue));
        setRemindBeforeUnit(editingDoc.remindBeforeUnit);
        setNotes(editingDoc.notes || '');
      } else {
        const nextYear = new Date();
        nextYear.setFullYear(nextYear.getFullYear() + 1);
        setName('');
        setDocNumber('');
        setExpiryDate(formatLocalDate(nextYear));
        setRemindBeforeValue('1');
        setRemindBeforeUnit('months');
        setNotes('');
      }
      setConfirmDelete(false);
    }
  }, [isOpen, editingDoc]);

  if (!isOpen) return null;

  const numericVal = Math.max(1, Math.floor(Number(remindBeforeValue) || 1));
  const parsedExpiry = parseLocalDate(expiryDate);
  const remindStartPreview = parsedExpiry
    ? formatLocalDate(subtractReminderPeriod(parsedExpiry, numericVal, remindBeforeUnit))
    : '';

  const presets: Array<{ label: string; value: number; unit: RemindUnit }> = [
    { label: t.docRemindPreset3d, value: 3, unit: 'days' },
    { label: t.docRemindPreset1w, value: 1, unit: 'weeks' },
    { label: t.docRemindPreset2w, value: 2, unit: 'weeks' },
    { label: t.docRemindPreset1m, value: 1, unit: 'months' },
    { label: t.docRemindPreset3m, value: 3, unit: 'months' },
    { label: t.docRemindPreset6m, value: 6, unit: 'months' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !parsedExpiry) return;

    const scheduleChanged =
      editingDoc != null &&
      (editingDoc.expiryDate !== expiryDate ||
        editingDoc.remindBeforeValue !== numericVal ||
        editingDoc.remindBeforeUnit !== remindBeforeUnit);

    onSave({
      name: trimmedName,
      docNumber: docNumber.trim(),
      expiryDate,
      remindBeforeValue: numericVal,
      remindBeforeUnit,
      notes: notes.trim(),
      resetDismissed: scheduleChanged,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131A23] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 sm:hidden shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {editingDoc ? t.editDocTitle : t.newDocTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto pb-safe">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.docNameLabel}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.docNamePlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.docNumberLabel}
              </label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder={t.docNumberPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.docExpiryDateLabel}
            </label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
            />
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.docRemindBeforeLabel}
            </label>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {presets.map((preset) => {
                const active =
                  numericVal === preset.value && remindBeforeUnit === preset.unit;
                return (
                  <button
                    key={`${preset.value}-${preset.unit}`}
                    type="button"
                    onClick={() => {
                      setRemindBeforeValue(String(preset.value));
                      setRemindBeforeUnit(preset.unit);
                    }}
                    className={`min-h-[38px] px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-50 dark:bg-[#0D1117] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                max={3650}
                required
                value={remindBeforeValue}
                onChange={(e) => setRemindBeforeValue(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              />
              <select
                value={remindBeforeUnit}
                onChange={(e) => setRemindBeforeUnit(e.target.value as RemindUnit)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              >
                <option value="days">{t.docRemindUnitDays}</option>
                <option value="weeks">{t.docRemindUnitWeeks}</option>
                <option value="months">{t.docRemindUnitMonths}</option>
                <option value="years">{t.docRemindUnitYears}</option>
              </select>
            </div>

            {remindStartPreview && (
              <p className="text-xs font-mono-tabular text-amber-700 dark:text-amber-400">
                {t.docWillRemindOn(remindStartPreview)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.docNotesLabel}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.docNotesPlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] p-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 resize-none"
            />
          </div>

          {editingDoc && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              {editingDoc.dismissed && onReactivateAlert ? (
                <button
                  type="button"
                  onClick={() => onReactivateAlert(editingDoc.id)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{t.reEnableReminderBtn}</span>
                </button>
              ) : (
                <span />
              )}

              {onDelete && (
                <div>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.deleteDocBtn}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDelete(editingDoc.id)}
                        className="min-h-[40px] px-3 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
                      >
                        {t.confirmDeleteDocBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              {editingDoc ? t.saveDocBtn : t.createDocBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
