import { createHmac } from 'node:crypto';
import { config } from '../server/config.js';

/** One-way keyed hash so abuse tracking never stores raw IPs or device ids. */
export function hashIdentifier(value: string): string {
  return createHmac('sha256', config.ipHashSecret).update(String(value)).digest('hex').slice(0, 32);
}
