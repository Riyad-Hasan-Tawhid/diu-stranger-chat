/** Classic token bucket. `take()` is O(1) and has no timers. */
export class TokenBucket {
  private capacity: number;
  private refillPerSec: number;
  private tokens: number;
  private last: number;

  constructor(capacity: number, refillPerSec: number) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.tokens = capacity;
    this.last = Date.now();
  }

  take(cost = 1): { ok: true; retryAfterMs: 0 } | { ok: false; retryAfterMs: number } {
    const now = Date.now();
    const elapsed = (now - this.last) / 1000;
    this.last = now;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec);
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return { ok: true, retryAfterMs: 0 };
    }
    const missing = cost - this.tokens;
    return { ok: false, retryAfterMs: Math.ceil((missing / this.refillPerSec) * 1000) };
  }
}
