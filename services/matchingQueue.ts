/**
 * Waiting-room queue. A Map keeps insertion order (fair-ish FIFO for sweeps)
 * and gives O(1) add / remove / has by session id.
 *
 * In practice the queue is tiny: as soon as two compatible users are waiting
 * they are paired, so it only holds users with no compatible partner.
 */
const queue = new Map<string, number>();

export const matchingQueue = {
  add(id: string): void {
    if (!queue.has(id)) queue.set(id, Date.now());
  },
  remove(id: string): boolean {
    return queue.delete(id);
  },
  has(id: string): boolean {
    return queue.has(id);
  },
  size(): number {
    return queue.size;
  },
  ids(): string[] {
    return [...queue.keys()];
  },
  entries(): MapIterator<[string, number]> {
    return queue.entries();
  },
};
