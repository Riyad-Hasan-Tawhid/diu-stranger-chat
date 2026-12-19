import { LIMITS, REPORT_REASONS } from '../lib/constants.js';
import type { ReportReason } from '../lib/types.js';

// Control chars (except \n), zero-width chars and bidi overrides that are used to spoof or hide text.
const CONTROL_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const DEVICE_ID_RE = /^[A-Za-z0-9-]{16,64}$/;
const REPORT_VALUES: ReadonlySet<string> = new Set(REPORT_REASONS.map((reason) => reason.value));

function isReportReason(value: string): value is ReportReason {
  return REPORT_VALUES.has(value);
}

/**
 * Validate and normalise a chat message.
 * Returns { ok: true, text } or { ok: false, code }.
 * Output is plain text; the client renders it with React text nodes (never as HTML).
 */
export function sanitizeMessage(input: unknown):
  | { ok: true; text: string }
  | { ok: false; code: 'INVALID_MESSAGE' | 'MESSAGE_TOO_LONG' } {
  if (typeof input !== 'string') return { ok: false, code: 'INVALID_MESSAGE' };
  // Cheap guard before any regex work.
  if (input.length > LIMITS.MAX_MESSAGE_LENGTH * 4) return { ok: false, code: 'MESSAGE_TOO_LONG' };

  const text = input
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_RE, '')
    .replace(INVISIBLE_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!text) return { ok: false, code: 'INVALID_MESSAGE' };
  if ([...text].length > LIMITS.MAX_MESSAGE_LENGTH) return { ok: false, code: 'MESSAGE_TOO_LONG' };
  return { ok: true, text };
}

export function sanitizeReport(payload: unknown):
  | { ok: true; reason: ReportReason; detail: string }
  | { ok: false } {
  if (!payload || typeof payload !== 'object') return { ok: false };
  const report = payload as Record<string, unknown>;
  if (typeof report.reason !== 'string' || !isReportReason(report.reason)) return { ok: false };
  let detail = '';
  if (typeof report.detail === 'string') {
    detail = report.detail
      .normalize('NFC')
      .replace(CONTROL_RE, '')
      .replace(INVISIBLE_RE, '')
      .trim()
      .slice(0, LIMITS.MAX_REPORT_DETAIL_LENGTH);
  }
  return { ok: true, reason: report.reason, detail };
}

export function sanitizeDeviceId(value: unknown): string | null {
  return typeof value === 'string' && DEVICE_ID_RE.test(value) ? value : null;
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}
