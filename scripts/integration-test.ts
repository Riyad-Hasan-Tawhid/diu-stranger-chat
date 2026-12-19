// Integration tests: real Socket.IO server + real socket.io-client connections.
// Run: npm test
Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  MAX_CONNECTIONS_PER_IP: '100',
  SWEEP_INTERVAL_MS: '200',
  REPORT_BLOCK_THRESHOLD: '3',
  IP_HASH_SECRET: 'test-secret-test-secret-test-secret',
});

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { io as ioc, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../lib/socketTypes.js';
import type { ReportReason } from '../lib/types.js';
import type { TypingPayload } from '../lib/socketTypes.js';

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ServerEvent = keyof ServerToClientEvents;
type ServerEventPayload<E extends ServerEvent> = Parameters<ServerToClientEvents[E]>[0];
interface EventEntry {
  ev: string;
  data: unknown;
  used: boolean;
}
interface EventWaiter {
  ev: string;
  resolve: (data: unknown) => void;
  reject: (error: Error) => void;
}
interface TestClient {
  name: string;
  socket: TestSocket;
  log: EventEntry[];
  count: (event: string) => number;
  wait: <E extends ServerEvent>(event: E, ms?: number) => Promise<ServerEventPayload<E>>;
  emitAck: (event: typeof EVENTS.MESSAGE | typeof EVENTS.REPORT, payload: unknown) => Promise<{ ok: boolean; error?: string; ts?: number }>;
}

const { attachSocketServer } = await import('../socket/index.js');
const { EVENTS, LIMITS } = await import('../lib/constants.js');
const { sessionCount } = await import('../services/sessionManager.js');
const { roomCount } = await import('../services/roomManager.js');
const { matchingQueue } = await import('../services/matchingQueue.js');

const httpServer = createServer();
const { close } = attachSocketServer(httpServer);
await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
const address = httpServer.address();
if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port');
const url = `http://127.0.0.1:${(address as AddressInfo).port}`;

const clients: Array<{ socket: TestSocket }> = [];
function makeClient(name: string, deviceId = randomUUID()): Promise<TestClient> {
  const socket = ioc(url, { transports: ['websocket'], auth: { deviceId }, reconnection: false }) as TestSocket;
  const log: EventEntry[] = [];
  const waiters: EventWaiter[] = [];
  socket.onAny((ev, ...args: unknown[]) => {
    const data = args[0];
    const entry: EventEntry = { ev, data, used: false };
    log.push(entry);
    for (const waiter of [...waiters]) {
      if (waiter.ev === ev && !entry.used) {
        entry.used = true;
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(data);
      }
    }
  });
  const client: TestClient = {
    name,
    socket,
    log,
    count: (ev) => log.filter((entry) => entry.ev === ev).length,
    wait<E extends ServerEvent>(ev: E, ms = 2000): Promise<ServerEventPayload<E>> {
      const existing = log.find((e) => e.ev === ev && !e.used);
      if (existing) {
        existing.used = true;
        return Promise.resolve(existing.data as ServerEventPayload<E>);
      }
      return new Promise<ServerEventPayload<E>>((resolve, reject) => {
        const waiter: EventWaiter = {
          ev,
          resolve: (data) => resolve(data as ServerEventPayload<E>),
          reject,
        };
        waiters.push(waiter);
        setTimeout(() => {
          const index = waiters.indexOf(waiter);
          if (index >= 0) {
            waiters.splice(index, 1);
            waiter.reject(new Error(`${name}: timeout waiting for ${ev}`));
          }
        }, ms);
      });
    },
    emitAck(event, payload) {
      if (event === EVENTS.MESSAGE) {
        const message = payload && typeof payload === 'object' ? payload as { id?: string; text?: unknown } : {};
        return new Promise((resolve) =>
          socket.emit(EVENTS.MESSAGE, { id: message.id || randomUUID(), text: message.text as string }, resolve)
        );
      }
      return new Promise((resolve) => socket.emit(EVENTS.REPORT, payload as { reason: ReportReason; detail?: string }, resolve));
    },
  };
  clients.push({ socket });
  return new Promise<TestClient>((resolve, reject) => {
    socket.once('connect', () => resolve(client));
    socket.once('connect_error', reject);
  });
}
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let passed = 0;
let failed = 0;
async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL ${name}\n       ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await disconnectAll();
  }
}
function assert(cond: unknown, msg = 'assertion failed'): asserts cond { if (!cond) throw new Error(msg); }
async function pair(a: Pick<TestClient, 'socket' | 'wait'>, b: Pick<TestClient, 'socket' | 'wait'>): Promise<void> {
  a.socket.emit(EVENTS.FIND);
  b.socket.emit(EVENTS.FIND);
  await Promise.all([a.wait(EVENTS.MATCHED), b.wait(EVENTS.MATCHED)]);
}
async function disconnectAll(): Promise<void> {
  for (const c of clients) c.socket.disconnect();
  clients.length = 0;
  await sleep(150);
}

console.log('DIU Stranger Chat integration tests');

await test('lone user waits and is never matched with themselves', async () => {
  const a = await makeClient('a');
  a.socket.emit(EVENTS.FIND);
  a.socket.emit(EVENTS.FIND); // duplicate request must be harmless
  await a.wait(EVENTS.SEARCHING);
  await sleep(400);
  assert(a.count(EVENTS.MATCHED) === 0, 'matched with self');
  assert(matchingQueue.size() === 1, 'queue should hold exactly one entry');
  await disconnectAll();
  assert(matchingQueue.size() === 0, 'queue not cleaned on disconnect');
});

await test('two users are matched and exactly one MATCHED event each', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  await sleep(200);
  assert(a.count(EVENTS.MATCHED) === 1 && b.count(EVENTS.MATCHED) === 1, 'duplicate match events');
  assert(roomCount() === 1, 'expected one room');
  await disconnectAll();
  assert(roomCount() === 0, 'room not cleaned');
});

await test('messages are relayed both ways, sanitised and validated', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  const messageId = randomUUID();
  const p = b.wait(EVENTS.MESSAGE);
  const ack = await a.emitAck(EVENTS.MESSAGE, { id: messageId, text: '  hello\u0000 <b>world</b>\u202E  ' });
  assert(ack.ok, 'ack not ok');
  const got = await p;
  assert(got.text === 'hello <b>world</b>', `unexpected text: ${JSON.stringify(got.text)}`);
  assert(got.id === messageId, 'message id did not reach partner');
  const seen = a.wait(EVENTS.SEEN);
  b.socket.emit(EVENTS.SEEN, { id: 'not-a-sent-message' });
  await sleep(100);
  assert(a.count(EVENTS.SEEN) === 0, 'unknown message was marked as seen');
  b.socket.emit(EVENTS.SEEN, { id: messageId });
  assert((await seen).id === messageId, 'seen receipt was not relayed to sender');
  const p2 = a.wait(EVENTS.MESSAGE);
  await b.emitAck(EVENTS.MESSAGE, { text: 'hi back' });
  assert((await p2).text === 'hi back');
  assert((await a.emitAck(EVENTS.MESSAGE, { text: '   ' })).error === 'INVALID_MESSAGE', 'empty accepted');
  assert((await a.emitAck(EVENTS.MESSAGE, { text: 'x'.repeat(LIMITS.MAX_MESSAGE_LENGTH + 1) })).error === 'MESSAGE_TOO_LONG', 'long accepted');
  assert((await a.emitAck(EVENTS.MESSAGE, { text: { $ne: 1 } })).error === 'INVALID_MESSAGE', 'object accepted');
  assert((await a.emitAck(EVENTS.MESSAGE, { text: 'a'.repeat(LIMITS.MAX_MESSAGE_LENGTH) })).ok, 'max length rejected');
  await disconnectAll();
});

await test('messages outside a chat are rejected', async () => {
  const a = await makeClient('a');
  assert((await a.emitAck(EVENTS.MESSAGE, { text: 'hey' })).error === 'NOT_IN_CHAT');
  await disconnectAll();
});

await test('typing indicator is relayed to the partner only', async () => {
  const [a, b, c] = [await makeClient('a'), await makeClient('b'), await makeClient('c')];
  await pair(a, b);
  const p = b.wait(EVENTS.TYPING);
  a.socket.emit(EVENTS.TYPING, { isTyping: true });
  assert((await p).isTyping === true);
  a.socket.emit(EVENTS.TYPING, { isTyping: 'yes' } as unknown as TypingPayload); // invalid, ignored
  await sleep(150);
  assert(c.count(EVENTS.TYPING) === 0, 'bystander received typing');
  assert(b.count(EVENTS.TYPING) === 1, 'invalid typing payload relayed');
  await disconnectAll();
});

await test('Next: notifies partner, requeues requester, no instant rematch', async () => {
  const [a, b, c] = [await makeClient('a'), await makeClient('b'), await makeClient('c')];
  await pair(a, b);
  c.socket.emit(EVENTS.FIND);
  await c.wait(EVENTS.SEARCHING);
  a.socket.emit(EVENTS.NEXT);
  const left = await b.wait(EVENTS.PARTNER_LEFT);
  assert(left.reason === 'next', 'wrong reason');
  await a.wait(EVENTS.SEARCHING);
  await a.wait(EVENTS.MATCHED); // pairs with c, not b (b is idle)
  await c.wait(EVENTS.MATCHED);
  assert(b.count(EVENTS.MATCHED) === 1, 'b must not be matched again automatically');
  // b is idle and can search again; cooldown prevents b<->a rematch while a is with c
  const ack = await b.emitAck(EVENTS.MESSAGE, { text: 'still here?' });
  assert(ack.error === 'NOT_IN_CHAT', 'b should be out of the room');
  await disconnectAll();
});

await test('Rematch cooldown stops the same two strangers being paired again', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  a.socket.emit(EVENTS.NEXT);
  await b.wait(EVENTS.PARTNER_LEFT);
  b.socket.emit(EVENTS.NEXT);
  await sleep(800); // several sweeps
  assert(a.count(EVENTS.MATCHED) === 1 && b.count(EVENTS.MATCHED) === 1, 'rematched within cooldown');
  await disconnectAll();
});

await test('Stop: leaves room and queue, partner notified, user idle', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  a.socket.emit(EVENTS.STOP);
  await a.wait(EVENTS.STOPPED);
  assert((await b.wait(EVENTS.PARTNER_LEFT)).reason === 'stopped');
  assert(roomCount() === 0 && matchingQueue.size() === 0, 'state left behind');
  // stop while searching removes from queue
  a.socket.emit(EVENTS.FIND);
  await sleep(150);
  assert(matchingQueue.size() === 1, 'searching user not queued');
  a.socket.emit(EVENTS.STOP);
  await a.wait(EVENTS.STOPPED);
  assert(matchingQueue.size() === 0, 'still queued after stop');
  await disconnectAll();
});

await test('Disconnect notifies partner and cleans up', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  a.socket.disconnect();
  assert((await b.wait(EVENTS.PARTNER_LEFT)).reason === 'disconnected');
  assert(roomCount() === 0, 'room remains');
  await disconnectAll();
  assert(sessionCount() === 0, 'sessions leaked');
});

await test('40 simultaneous users form 20 isolated pairs with one match event each', async () => {
  const users = await Promise.all(Array.from({ length: 40 }, (_, i) => makeClient(`u${i}`)));
  users.forEach((u) => u.socket.emit(EVENTS.FIND));
  await Promise.all(users.map((u) => u.wait(EVENTS.MATCHED, 4000)));
  await sleep(300);
  assert(users.every((u) => u.count(EVENTS.MATCHED) === 1), 'duplicate or missing match event');
  assert(roomCount() === 20, `expected 20 rooms, got ${roomCount()}`);
  assert(matchingQueue.size() === 0, 'queue should be empty');
  // isolation: everyone sends a unique token; each user must receive exactly one message
  await Promise.all(users.map((u, i) => u.emitAck(EVENTS.MESSAGE, { id: randomUUID(), text: `token-${i}` })));
  await sleep(300);
  const tokens = users.map((u) => u.log.filter((e) => e.ev === EVENTS.MESSAGE).map((entry) => (entry.data as { text: string }).text));
  assert(tokens.every((t) => t.length === 1), 'a user received 0 or >1 messages');
  const senders = new Set(tokens.map((t) => t[0]));
  assert(senders.size === 40, 'messages crossed between rooms');
  await disconnectAll();
  assert(roomCount() === 0 && sessionCount() === 0, 'leak after mass disconnect');
});

await test('rate limiting rejects message floods', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => a.emitAck(EVENTS.MESSAGE, { text: `m${i}` })));
  assert(results.some((r) => r.ok), 'nothing delivered');
  assert(results.some((r) => r.error === 'RATE_LIMITED'), 'flood not limited');
  await disconnectAll();
});

await test('repeated identical messages are treated as spam', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  const out = [];
  for (let i = 0; i < 5; i += 1) { out.push(await a.emitAck(EVENTS.MESSAGE, { text: 'buy now!!!' })); await sleep(700); }
  assert(out.some((r) => r.error === 'DUPLICATE_MESSAGE'), 'duplicates not blocked');
  await disconnectAll();
});

await test('sustained flooding gets the client temporarily blocked', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  const blocked = a.wait(EVENTS.BLOCKED, 3000);
  for (let i = 0; i < 40; i += 1) a.socket.emit(EVENTS.MESSAGE, { id: randomUUID(), text: `spam ${i}` });
  const info = await blocked;
  assert(info.until > Date.now(), 'block has no expiry');
  await sleep(200);
  assert((await b.wait(EVENTS.PARTNER_LEFT)).reason === 'disconnected');
  await disconnectAll();
});

await test('reports: validated, de-duplicated, and 3 distinct reporters block the reported user', async () => {
  const targetDevice = randomUUID();
  const target = await makeClient('target', targetDevice);
  for (let i = 0; i < 3; i += 1) {
    const r = await makeClient(`r${i}`);
    // fresh target connection per reporter (same deviceId => same identity)
    const t = i === 0 ? target : await makeClient(`target-${i}`, targetDevice);
    await pair(r, t);
    assert((await r.emitAck(EVENTS.REPORT, { reason: 'nonsense' })).error === 'INVALID_REPORT', 'invalid reason accepted');
    assert((await r.emitAck(EVENTS.REPORT, { reason: 'spam', detail: 'x'.repeat(500) })).ok, 'valid report refused');
    assert((await r.emitAck(EVENTS.REPORT, { reason: 'spam' })).error === 'ALREADY_REPORTED', 'duplicate report accepted');
    if (i < 2) { r.socket.emit(EVENTS.STOP); await sleep(100); if (i > 0) t.socket.disconnect(); }
  }
  // the target identity is now blocked: a new connection with the same device cannot match
  const again = await makeClient('again', targetDevice);
  const blocked = await again.wait(EVENTS.BLOCKED, 300);
  assert(blocked.until > Date.now(), 'reported user was not blocked');
  await disconnectAll();
});

await test('reporting with nobody to report fails cleanly', async () => {
  const a = await makeClient('a');
  assert((await a.emitAck(EVENTS.REPORT, { reason: 'spam' })).error === 'NOTHING_TO_REPORT');
  await disconnectAll();
});

await test('online counter reflects new connections and disconnects immediately', async () => {
  const a = await makeClient('a');
  const first = await a.wait(EVENTS.ONLINE);
  assert(first.count === 1, `expected 1 online, got ${first.count}`);
  const onJoin = a.wait(EVENTS.ONLINE);
  const b = await makeClient('b');
  assert((await onJoin).count === 2, 'existing client did not receive immediate online update');
  assert((await b.wait(EVENTS.ONLINE)).count === 2, 'new client received incorrect online count');
  const sharedDeviceId = randomUUID();
  const onDeviceJoin = a.wait(EVENTS.ONLINE);
  const tabOne = await makeClient('tab-one', sharedDeviceId);
  assert((await onDeviceJoin).count === 3, 'new device did not increase online count');
  const onDuplicateTab = a.wait(EVENTS.ONLINE);
  const tabTwo = await makeClient('tab-two', sharedDeviceId);
  assert((await onDuplicateTab).count === 3, 'multiple tabs on one device were counted more than once');
  const onFirstTabLeave = a.wait(EVENTS.ONLINE);
  tabOne.socket.disconnect();
  assert((await onFirstTabLeave).count === 3, 'device count dropped while another tab remained connected');
  const onDeviceLeave = a.wait(EVENTS.ONLINE);
  tabTwo.socket.disconnect();
  assert((await onDeviceLeave).count === 2, 'disconnect did not remove the device from online count');
  const onLeave = a.wait(EVENTS.ONLINE);
  b.socket.disconnect();
  assert((await onLeave).count === 1, 'disconnect did not immediately update online count');
  await disconnectAll();
});

await test('no state leaks after everything disconnects', async () => {
  await sleep(200);
  assert(sessionCount() === 0 && roomCount() === 0 && matchingQueue.size() === 0, 'leaked state');
});

await close();
httpServer.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
