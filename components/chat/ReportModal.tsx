'use client';
import { useState } from 'react';
import { LIMITS, REPORT_REASONS, ERROR_CODES } from '@/lib/constants';
import type { ReportReason, ReportResult } from '@/lib/types';

interface ReportModalProps {
  onClose: (sent: boolean) => void;
  onSubmit: (reason: ReportReason, detail: string) => Promise<ReportResult>;
}

export function ReportModal({ onClose, onSubmit }: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!reason || busy) return;
    setBusy(true);
    setError('');
    const res = await onSubmit(reason, detail);
    setBusy(false);
    if (res?.ok) return onClose(true);
    if (res?.error === ERROR_CODES.ALREADY_REPORTED) setError('You already reported this stranger.');
    else if (res?.error === ERROR_CODES.NOTHING_TO_REPORT) setError('There is no recent stranger to report.');
    else if (res?.error === ERROR_CODES.RATE_LIMITED) setError('Too many reports. Please wait a while.');
    else setError('Could not send the report. Please try again.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Report stranger" onClick={() => onClose(false)}>
      <div className="w-full max-w-md animate-pop rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-[#17131f] sm:rounded-3xl"       onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-extrabold">Report this stranger</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Reports never include what was said. Repeated reports from different people lead to a temporary block.</p>
        <fieldset className="mt-4 space-y-1.5">
          <legend className="sr-only">Reason</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${reason === r.value ? 'border-brand-400 bg-brand-50 dark:bg-brand-400/10' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}>
              <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="accent-brand-500" />
              {r.label}
            </label>
          ))}
        </fieldset>
        <textarea
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          maxLength={LIMITS.MAX_REPORT_DETAIL_LENGTH}
          rows={2}
          placeholder="Optional note (max 200 characters)"
          className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 dark:border-white/10"
        />
        {error && <p className="mt-2 text-sm text-rose-500" role="alert">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => onClose(false)}>Cancel</button>
          <button className="btn btn-danger" disabled={!reason || busy} onClick={submit}>{busy ? 'Sending…' : 'Submit report'}</button>
        </div>
      </div>
    </div>
  );
}
