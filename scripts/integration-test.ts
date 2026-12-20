// Integration tests: real Socket.IO server + real socket.io-client connections.
// Run: npm test
Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  MAX_CONNECTIONS_PER_IP: '100',
  SWEEP_INTERVAL_MS: '200',
  REPORT_BLOCK_THRESHOLD: '3',
  IP_HASH_SECRET: 'test-secret-test-secret-test-secret',
  SOCKET_RECOVERY_GRACE_MS: '500',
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
  predicate?: (data: unknown) => boolean;
  resolve: (data: unknown) => void;
  reject: (error: Error) => void;
}
interface TestClient {
  name: string;
  socket: TestSocket;
  log: EventEntry[];
  count: (event: string) => number;
  wait: <E extends ServerEvent>(event: E, ms?: number) => Promise<ServerEventPayload<E>>;
  waitWhere: <E extends ServerEvent>(event: E, predicate: (data: ServerEventPayload<E>) => boolean, ms?: number) => Promise<ServerEventPayload<E>>;
  emitAck: (
    event: typeof EVENTS.MESSAGE
      | typeof EVENTS.MESSAGE_UNSEND
      | typeof EVENTS.REPORT
      | typeof EVENTS.GROUP_JOIN
      | typeof EVENTS.GROUP_LEAVE
      | typeof EVENTS.GROUP_MESSAGE_SEND
      | typeof EVENTS.GROUP_MESSAGE_UNSEND,
    payload?: unknown
  ) => Promise<{ ok: boolean; error?: string; ts?: number }>;
}

const { attachSocketServer } = await import('../socket/index.js');
const { EVENTS, GROUP_LIMITS, LIMITS } = await import('../lib/constants.js');
const { sessionCount } = await import('../services/sessionManager.js');
const { roomCount } = await import('../services/roomManager.js');
const { matchingQueue } = await import('../services/matchingQueue.js');
const { groupParticipantCount, groupMessageRecordCount } = await import('../services/groupChatService.js');

const httpServer = createServer();
const { close } = attachSocketServer(httpServer);
await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
const address = httpServer.address();
if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port');
const url = `http://127.0.0.1:${(address as AddressInfo).port}`;

const clients: Array<{ socket: TestSocket }> = [];
function makeClient(
  name: string,
  deviceId = randomUUID(),
  options: { transports?: Array<'polling' | 'websocket'>; reconnection?: boolean } = {}
): Promise<TestClient> {
  const socket = ioc(url, {
    transports: options.transports || ['polling', 'websocket'],
    auth: { deviceId },
    reconnection: options.reconnection || false,
    reconnectionDelay: 20,
    reconnectionDelayMax: 50,
    timeout: 2000,
  }) as TestSocket;
  const log: EventEntry[] = [];
  const waiters: EventWaiter[] = [];
  socket.onAny((ev, ...args: unknown[]) => {
    const data = args[0];
    const entry: EventEntry = { ev, data, used: false };
    log.push(entry);
    for (const waiter of [...waiters]) {
      if (waiter.ev === ev && !entry.used && (!waiter.predicate || waiter.predicate(data))) {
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
    waitWhere<E extends ServerEvent>(ev: E, predicate: (data: ServerEventPayload<E>) => boolean, ms = 2000): Promise<ServerEventPayload<E>> {
      const existing = log.find((entry) => entry.ev === ev && !entry.used && predicate(entry.data as ServerEventPayload<E>));
      if (existing) {
        existing.used = true;
        return Promise.resolve(existing.data as ServerEventPayload<E>);
      }
      return new Promise<ServerEventPayload<E>>((resolve, reject) => {
        const waiter: EventWaiter = {
          ev,
          predicate: (data) => predicate(data as ServerEventPayload<E>),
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
        const message = payload && typeof payload === 'object'
          ? payload as { id?: string; text?: unknown; replyToId?: string }
          : {};
        return new Promise((resolve) =>
          socket.emit(EVENTS.MESSAGE, {
            id: message.id || randomUUID(),
            text: message.text as string,
            ...(message.replyToId === undefined ? {} : { replyToId: message.replyToId }),
          }, resolve)
        );
      }
      if (event === EVENTS.MESSAGE_UNSEND || event === EVENTS.GROUP_MESSAGE_UNSEND) {
        return new Promise((resolve) => socket.emit(event, payload as { id: string }, resolve));
      }
      if (event === EVENTS.GROUP_JOIN || event === EVENTS.GROUP_LEAVE) {
        return new Promise((resolve) => socket.emit(event, resolve));
      }
      if (event === EVENTS.GROUP_MESSAGE_SEND) {
        return new Promise((resolve) => socket.emit(event, payload as { text: string; replyToId?: string }, resolve));
      }
      return new Promise((resolve) => socket.emit(EVENTS.REPORT, payload as { reason: ReportReason; detail?: string; messageId?: string }, resolve));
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
  await sleep(900);
}

console.log('DIU Stranger Chat integration tests');

await test('Socket.IO allows same-origin polling and rejects an unlisted origin', async () => {
  const sameOrigin = await fetch(`${url}/socket.io/?EIO=4&transport=polling&t=${randomUUID()}`, {
    headers: { Origin: url },
  });
  assert(sameOrigin.status === 200, `same-origin handshake returned ${sameOrigin.status}`);
  const otherOrigin = await fetch(`${url}/socket.io/?EIO=4&transport=polling&t=${randomUUID()}`, {
    headers: { Origin: 'https://unlisted.example' },
  });
  assert(otherOrigin.status === 403, `unlisted origin returned ${otherOrigin.status}`);
});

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

await test('private replies use canonical same-room quote content', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);

  const originalId = randomUUID();
  const originalReceived = b.wait(EVENTS.MESSAGE);
  assert((await a.emitAck(EVENTS.MESSAGE, { id: originalId, text: 'original message' })).ok, 'original message was rejected');
  await originalReceived;

  const replyReceived = a.wait(EVENTS.MESSAGE);
  assert((await b.emitAck(EVENTS.MESSAGE, {
    text: 'reply to partner',
    replyToId: originalId,
  })).ok, 'reply to partner message was rejected');
  const partnerQuote = await replyReceived;
  assert(partnerQuote.replyTo?.text === 'original message' && !partnerQuote.replyTo.senderIsAuthor, 'partner quote was not canonical');

  const ownId = randomUUID();
  const ownReceived = a.wait(EVENTS.MESSAGE);
  assert((await b.emitAck(EVENTS.MESSAGE, { id: ownId, text: 'my original message' })).ok, 'second original message was rejected');
  await ownReceived;
  const ownReplyReceived = a.wait(EVENTS.MESSAGE);
  assert((await b.emitAck(EVENTS.MESSAGE, {
    text: 'reply to my message',
    replyToId: ownId,
  })).ok, 'reply to own message was rejected');
  const ownQuote = await ownReplyReceived;
  assert(ownQuote.replyTo?.text === 'my original message' && ownQuote.replyTo.senderIsAuthor, 'own-message quote was not canonical');

  assert((await a.emitAck(EVENTS.MESSAGE, { text: 'unknown quote', replyToId: 'missing-reply-target' })).error === 'MESSAGE_NOT_FOUND', 'unknown reply target accepted');
});

await test('private messages can only be unsent by their sender and disappear for both users', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  const id = randomUUID();
  const received = b.wait(EVENTS.MESSAGE);
  assert((await a.emitAck(EVENTS.MESSAGE, { id, text: 'remove this message' })).ok, 'message not sent');
  await received;

  assert((await b.emitAck(EVENTS.MESSAGE_UNSEND, { id })).error === 'NOT_MESSAGE_AUTHOR', 'stranger unsent the other user message');
  const unsentA = a.wait(EVENTS.MESSAGE_UNSENT);
  const unsentB = b.wait(EVENTS.MESSAGE_UNSENT);
  assert((await a.emitAck(EVENTS.MESSAGE_UNSEND, { id })).ok, 'sender could not unsend');
  assert((await unsentA).id === id && (await unsentB).id === id, 'unsend was not broadcast to both users');
  assert((await a.emitAck(EVENTS.MESSAGE, { id, text: 'replay old message' })).error === 'DUPLICATE_MESSAGE', 'unsent id was accepted again');
  assert((await b.emitAck(EVENTS.MESSAGE, { text: 'reply to unsent', replyToId: id })).error === 'MESSAGE_NOT_FOUND', 'reply to unsent message was accepted');
});

await test('public group assigns unique IDs, broadcasts messages, and updates membership', async () => {
  const [a, b, c, outsider] = [await makeClient('a'), await makeClient('b'), await makeClient('c'), await makeClient('outsider')];
  const joinedA = a.wait(EVENTS.GROUP_JOINED);
  assert((await a.emitAck(EVENTS.GROUP_JOIN)).ok, 'first participant could not join');
  const idA = (await joinedA).strangerId;
  assert(/^S\d+$/.test(idA), `invalid Stranger ID: ${idA}`);

  const joinedB = b.wait(EVENTS.GROUP_JOINED);
  assert((await b.emitAck(EVENTS.GROUP_JOIN)).ok, 'second participant could not join');
  const idB = (await joinedB).strangerId;
  const joinedC = c.wait(EVENTS.GROUP_JOINED);
  assert((await c.emitAck(EVENTS.GROUP_JOIN)).ok, 'third participant could not join');
  const idC = (await joinedC).strangerId;
  const roster = (await a.waitWhere(EVENTS.GROUP_PARTICIPANTS, ({ participants }) =>
    participants.length === 3
      && participants.some((person) => person.strangerId === idA)
      && participants.some((person) => person.strangerId === idB)
      && participants.some((person) => person.strangerId === idC)
  )).participants;
  assert(idA !== idB, 'active participants received duplicate IDs');
  assert(roster.length === 3, 'participant roster was not updated');

  const messageA = a.wait(EVENTS.GROUP_MESSAGE);
  const messageB = b.wait(EVENTS.GROUP_MESSAGE);
  const messageC = c.wait(EVENTS.GROUP_MESSAGE);
  const outsiderMessages = outsider.count(EVENTS.GROUP_MESSAGE);
  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: 'hello group' })).ok, 'group message was rejected');
  const delivered = await Promise.all([messageA, messageB, messageC]);
  assert(delivered.every((message) => message.id === delivered[0].id && message.strangerId === idA && message.text === 'hello group'), 'group message payload was inconsistent');
  await sleep(100);
  assert(outsider.count(EVENTS.GROUP_MESSAGE) === outsiderMessages, 'non-participant received a group message');
  const replyEvents = [a.wait(EVENTS.GROUP_MESSAGE), b.wait(EVENTS.GROUP_MESSAGE), c.wait(EVENTS.GROUP_MESSAGE)];
  assert((await b.emitAck(EVENTS.GROUP_MESSAGE_SEND, {
    text: 'reply in group',
    replyToId: delivered[0].id,
  })).ok, 'valid group reply was rejected');
  const replies = await Promise.all(replyEvents);
  assert(replies.every((reply) => reply.replyTo?.text === 'hello group' && reply.replyTo.strangerId === idA), 'group reply quote was not canonical or broadcast to all participants');
  assert((await c.emitAck(EVENTS.GROUP_MESSAGE_SEND, {
    text: 'reply to missing group message',
    replyToId: 'missing-group-reply',
  })).error === 'MESSAGE_NOT_FOUND', 'unknown group reply target accepted');

  const rosterAfterLeave = b.waitWhere(EVENTS.GROUP_PARTICIPANTS, ({ participants }) =>
    participants.length === 2 && !participants.some((person) => person.strangerId === idA)
  );
  const systemLeave = b.waitWhere(EVENTS.GROUP_SYSTEM, ({ text }) => text === `${idA} left the group`);
  assert((await a.emitAck(EVENTS.GROUP_LEAVE)).ok, 'participant could not leave');
  assert((await rosterAfterLeave).participants.length === 2, 'participant count did not decrease');
  assert((await systemLeave).text === `${idA} left the group`, 'leave system message missing');
  assert(groupParticipantCount() === 2, 'server retained a departed group participant');
});

await test('group requires three participants to send and rejects a sixth join', async () => {
  const first = await makeClient('first');
  const second = await makeClient('second');
  for (const client of [first, second]) {
    const joined = client.wait(EVENTS.GROUP_JOINED);
    assert((await client.emitAck(EVENTS.GROUP_JOIN)).ok, 'waiting participant could not join');
    await joined;
  }
  assert((await first.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: 'too early' })).error === 'GROUP_NOT_READY', 'two participants were allowed to chat');

  const third = await makeClient('third');
  const joinedThird = third.wait(EVENTS.GROUP_JOINED);
  assert((await third.emitAck(EVENTS.GROUP_JOIN)).ok, 'third participant could not join');
  await joinedThird;
  const incoming = Promise.all([
    first.wait(EVENTS.GROUP_MESSAGE),
    second.wait(EVENTS.GROUP_MESSAGE),
    third.wait(EVENTS.GROUP_MESSAGE),
  ]);
  assert((await first.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: 'chat is ready' })).ok, 'chat did not activate at three participants');
  await incoming;

  await disconnectAll();
  const participants = await Promise.all(Array.from({ length: GROUP_LIMITS.MAX_PARTICIPANTS }, (_, i) => makeClient(`member-${i}`)));
  for (const client of participants) {
    const joined = client.wait(EVENTS.GROUP_JOINED);
    assert((await client.emitAck(EVENTS.GROUP_JOIN)).ok, 'participant could not join before the capacity was full');
    await joined;
  }
  assert(groupParticipantCount() === GROUP_LIMITS.MAX_PARTICIPANTS, 'group did not reach its maximum size');
  const sixth = await makeClient('sixth');
  assert((await sixth.emitAck(EVENTS.GROUP_JOIN)).error === 'GROUP_FULL', 'sixth participant was allowed to join');
  assert(groupParticipantCount() === GROUP_LIMITS.MAX_PARTICIPANTS, 'full group exceeded its capacity');
});

await test('group messages validate, rate-limit, report, and enforce author-only unsend', async () => {
  const [a, b, c] = [await makeClient('a'), await makeClient('b'), await makeClient('c')];
  const joinedA = a.wait(EVENTS.GROUP_JOINED);
  const joinedB = b.wait(EVENTS.GROUP_JOINED);
  const joinedC = c.wait(EVENTS.GROUP_JOINED);
  await Promise.all([a.emitAck(EVENTS.GROUP_JOIN), b.emitAck(EVENTS.GROUP_JOIN), c.emitAck(EVENTS.GROUP_JOIN)]);
  const idA = (await joinedA).strangerId;
  await joinedB;
  await joinedC;

  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: '   ' })).error === 'INVALID_MESSAGE', 'empty group message accepted');
  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: 'x'.repeat(LIMITS.MAX_MESSAGE_LENGTH + 1) })).error === 'MESSAGE_TOO_LONG', 'oversized group message accepted');

  const messageA = a.wait(EVENTS.GROUP_MESSAGE);
  const messageB = b.wait(EVENTS.GROUP_MESSAGE);
  const messageC = c.wait(EVENTS.GROUP_MESSAGE);
  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: 'reportable group message' })).ok, 'valid group message rejected');
  const message = await messageA;
  await messageB;
  await messageC;
  assert(message.strangerId === idA, 'server did not use assigned Stranger ID');
  assert((await b.emitAck(EVENTS.REPORT, { reason: 'spam', messageId: message.id })).ok, 'group message report failed');

  assert((await b.emitAck(EVENTS.GROUP_MESSAGE_UNSEND, { id: message.id })).error === 'NOT_MESSAGE_AUTHOR', 'another participant unsent a group message');
  const removedA = a.wait(EVENTS.GROUP_MESSAGE_UNSENT);
  const removedB = b.wait(EVENTS.GROUP_MESSAGE_UNSENT);
  const removedC = c.wait(EVENTS.GROUP_MESSAGE_UNSENT);
  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_UNSEND, { id: message.id })).ok, 'group sender could not unsend');
  assert((await removedA).id === message.id && (await removedB).id === message.id && (await removedC).id === message.id, 'group unsend was not broadcast');
  assert((await a.emitAck(EVENTS.GROUP_MESSAGE_SEND, {
    text: 'reply to unsent group message',
    replyToId: message.id,
  })).error === 'MESSAGE_NOT_FOUND', 'reply to unsent group message accepted');

  const flood = await Promise.all(Array.from({ length: 12 }, (_, i) =>
    a.emitAck(EVENTS.GROUP_MESSAGE_SEND, { text: `group-flood-${i}` })
  ));
  assert(flood.some((result) => result.error === 'RATE_LIMITED'), 'group messages were not rate-limited');
});

await test('group disconnect removes the participant and assigns a fresh ID on rejoin', async () => {
  const deviceId = randomUUID();
  const a = await makeClient('a', deviceId);
  const b = await makeClient('b');
  const joinedA = a.wait(EVENTS.GROUP_JOINED);
  const joinedB = b.wait(EVENTS.GROUP_JOINED);
  await Promise.all([a.emitAck(EVENTS.GROUP_JOIN), b.emitAck(EVENTS.GROUP_JOIN)]);
  const firstId = (await joinedA).strangerId;
  await joinedB;

  const roster = b.waitWhere(EVENTS.GROUP_PARTICIPANTS, ({ participants }) =>
    participants.length === 1 && !participants.some((person) => person.strangerId === firstId)
  );
  const left = b.waitWhere(EVENTS.GROUP_SYSTEM, ({ text }) => text === `${firstId} left the group`);
  a.socket.disconnect();
  assert((await roster).participants.length === 1, 'disconnect did not update group participants');
  assert((await left).text === `${firstId} left the group`, 'disconnect leave message missing');

  const reconnected = await makeClient('a-reconnected', deviceId);
  const rejoined = reconnected.wait(EVENTS.GROUP_JOINED);
  assert((await reconnected.emitAck(EVENTS.GROUP_JOIN)).ok, 'reconnected client could not join');
  assert((await rejoined).strangerId !== firstId, 'temporary ID was reused after reconnect');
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

await test('temporary network loss restores a private room and missed chat state', async () => {
  const a = await makeClient('a', randomUUID(), { reconnection: true });
  const b = await makeClient('b');
  await pair(a, b);
  const originalSocketId = a.socket.id;
  const partnerReconnecting = b.wait(EVENTS.PARTNER_RECONNECTING);
  const onlineDuringDisconnect = b.waitWhere(EVENTS.ONLINE, (event) => event.count === 1);
  const partnerRestored = b.wait(EVENTS.PARTNER_RESTORED);
  const onlineAfterReconnect = b.waitWhere(EVENTS.ONLINE, (event) => event.count === 2);
  const reconnect = new Promise<boolean>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('client did not reconnect')), 2000);
    a.socket.once('connect', () => {
      clearTimeout(timer);
      resolve(a.socket.recovered);
    });
  });

  a.socket.io.engine.close();

  await partnerReconnecting;
  assert((await onlineDuringDisconnect).count === 1, 'offline client remained in the online count');
  assert(await reconnect, 'Socket.IO did not recover the existing connection');
  await partnerRestored;
  assert((await onlineAfterReconnect).count === 2, 'reconnected client was not counted online');
  assert(a.socket.id === originalSocketId, 'recovery created a duplicate socket session');
  assert(roomCount() === 1, 'private room was not retained across recovery');

  const received = b.wait(EVENTS.MESSAGE);
  const ack = await a.emitAck(EVENTS.MESSAGE, { text: 'message after recovery' });
  assert(ack.ok, 'restored session could not send a message');
  assert((await received).text === 'message after recovery', 'restored room did not deliver messages');
});

await test('Disconnect keeps private state briefly, then notifies partner and cleans up', async () => {
  const [a, b] = [await makeClient('a'), await makeClient('b')];
  await pair(a, b);
  a.socket.io.engine.close();
  await b.wait(EVENTS.PARTNER_RECONNECTING);
  assert(roomCount() === 1, 'private room was not retained during the recovery grace period');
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
  const onDeviceLeave = a.waitWhere(EVENTS.ONLINE, (event) => event.count === 2);
  tabTwo.socket.disconnect();
  assert((await onDeviceLeave).count === 2, 'disconnect did not remove the device from online count');
  const onLeave = a.waitWhere(EVENTS.ONLINE, (event) => event.count === 1);
  b.socket.disconnect();
  assert((await onLeave).count === 1, 'disconnect did not immediately update online count');
  await disconnectAll();
});

await test('no state leaks after everything disconnects', async () => {
  await sleep(200);
  assert(sessionCount() === 0 && roomCount() === 0 && matchingQueue.size() === 0 && groupParticipantCount() === 0, 'leaked state');
  assert(groupMessageRecordCount() <= 500, 'group message metadata exceeded its bounded cache');
});

await close();
httpServer.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
