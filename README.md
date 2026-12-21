# DIU Stranger Chat

Anonymous random stranger chat. No sign-up, no login, no verification and **no chat history**.

Stack: Next.js 15 (App Router, TypeScript) · Tailwind CSS 3 · Node.js · Socket.IO 4 · MongoDB (optional, never for messages).

```
Open site -> Start Chatting -> Find stranger -> Chat -> Next -> Repeat
```

## Quick start

```bash
npm install
cp .env.example .env      # optional for local dev
npm run dev               # http://localhost:3000   (custom server: Next + Socket.IO on one port)
```
Open the site in two different browsers (or one normal + one private window) and press **Start Chatting** in both.

```bash
npm test                  # backend integration tests with real socket.io-client connections
npm run typecheck         # strict TypeScript check
npm run build && npm start   # production
```

## Architecture

```
Browser (Next.js pages + useChat hook)
   │  WebSocket (Socket.IO)
   ▼
server.ts  ── http server ──┬─ Next.js request handler (pages, /healthz)
                            └─ socket/index.ts  (Socket.IO)
                                  │ handlers (validate every event, rate-limit, never trust client)
                                  ▼
                         services/  (in-memory state machine)
                         sessionManager · matchingQueue · matcher · roomManager
                         groupChatService · chatService · abuseService · blockService · reportService · cleanup
                                  │ optional
                                  ▼
                         MongoDB: reports, temporary blocks, settings   (NO messages)
```

| Folder | Purpose |
|---|---|
| `app/` | Pages: landing, `/chat`, `/group`, `/privacy`, `/safety`, `/terms` |
| `components/`, `components/chat/` | UI components |
| `hooks/` | `useChat` and `useGroupChat` (client state), `useOnlineCount`, `useTheme` |
| `lib/` | Shared constants/events, socket client, DB connection |
| `server/` | Environment config |
| `socket/` | Socket.IO bootstrap, guard (rate limit + errors), event handlers |
| `services/` | Matching queue, matcher, rooms, sessions, abuse, reports, cleanup |
| `models/` | Mongoose models: `Report`, `Block`, `Setting` (no message model exists) |
| `utils/` | Validation/sanitising, token bucket, hashing, logger |
| `scripts/` | Integration test, `reports.ts`, `set-setting.ts` |

### Session state machine
`idle → waiting → chatting → idle`. Only the server changes it.

The live online counter uses connected anonymous device IDs, so multiple tabs in the same browser count once and remain online until the last tab disconnects. Temporarily disconnected sockets are excluded immediately. It is an estimate of active browsers, not verified unique people.

### Random matching algorithm
1. `chat:find` / `chat:next` → server validates (rate limit, block list, maintenance) and moves the session to `waiting`, adding it to the queue (a `Map`, so adding twice is harmless).
2. `tryMatch` scans the queue once and picks a **uniformly random** compatible candidate (reservoir sampling). Compatible means: not itself, both still `waiting`, not each other's partner within the rematch cooldown (default 60 s), optionally different IP.
3. If found, in one synchronous step: both leave the queue, a private room is created, both become `chatting`, both sockets join the room, and each receives exactly one `chat:matched`.
4. If none is found the user stays queued and sees the searching screen. Any newly arriving user triggers a match attempt; a 5 s sweep also retries users skipped by the cooldown.

Node runs this on a single thread with no `await` inside, so two simultaneous requests can never claim the same partner and nobody can be in two rooms. A user cannot match with themselves (same session id is excluded). The test suite fires 40 simultaneous requests and checks 20 isolated pairs with exactly one match event each.

### Next / Stop / disconnect
* **Next**: destroy the room, partner gets `chat:partner-left` and becomes `idle` (they choose to search again), requester is queued again.
* **Stop**: leave room and queue, partner notified, requester gets `chat:stopped` (ended screen with Start Again).
* **Temporary network loss**: Socket.IO starts with HTTP long-polling and upgrades to WebSocket when available. It reconnects with backoff and retries when the browser returns online or to the foreground; for up to 5 minutes the in-memory private room can be recovered, and the partner sees a reconnecting status. Disconnected users are removed from online counts and group membership immediately. If recovery does not happen, the private room is closed and the partner is notified.
* **Server restart or recovery expiry**: in-memory sessions cannot survive a process restart. The private chat ends clearly; an opted-in group client rejoins when its socket returns. No previous private session or chat history is claimed as restored.
* A periodic sweep also removes orphan rooms, stale queue entries, searches older than 10 min and chats idle for 20 min.

### Message controls and public group chat
* The message menu offers **Reply**, **Delete for Me** (local to that browser) and, for the author, **Unsend for Everyone** (server-authorized and broadcast to the chat). On touch devices, swipe a message right to reply; the reply quote is shown in the message and above the composer while drafting.
* `/group` is an opt-in room for 3–5 currently connected participants. Users may wait in the room before the third joins; the server rejects messages until then and prevents a sixth participant from joining. The server assigns temporary Stranger IDs and broadcasts membership changes and messages to active group members.
* No message history is available after refresh or when a conversation ends. To validate reply previews, the server holds up to 500 recent message texts in memory per active private room and 500 group messages total. Private-room text is cleared when that room ends; older group entries are evicted as the limit is reached, and all in-memory data resets when the server restarts. Message text is never written to a database or logs.
* The notification sound preference is stored in the user's browser and applies to private and group incoming messages, not in the database.

### No chat history
* Messages are not persisted to a database, queue, disk or log. The bounded in-memory quote cache above exists only to support replies; the browser does not restore conversation history after refresh.
* Duplicate-spam detection keeps only a short SHA-1 prefix of recent messages for a few seconds.
* Errors are logged without payloads. There is no history page and refresh loses the conversation.
* The privacy page explains the limited temporary processing and security metadata honestly and does not claim absolute anonymity.

### Socket.IO deployment
The browser uses the site origin unless `NEXT_PUBLIC_SOCKET_URL` is explicitly set. Keep it empty for the Render single-service deployment. If the socket is hosted on another origin, set that exact origin in `ALLOWED_ORIGINS` as well. With an empty allow-list, browser socket requests are restricted to the same origin; clients without an `Origin` header are still accepted.

Connection-state recovery is in-memory and works only while the same Node process remains alive. A process restart, redeploy, or multi-instance deployment cannot restore in-memory matching/group state; multiple instances require sticky transport routing plus a shared Socket.IO adapter and shared application state.

### Safety and abuse prevention
* Server-side validation for every event; the room is taken from server state, never from the client.
* Message limits: 1000 characters, control/zero-width/bidi characters stripped. Output is rendered as React text, never HTML. Socket payloads are capped at 8 KB.
* Token buckets per session: messages, actions (find/next/stop), typing, reports. Violations add decaying strikes; too many strikes → temporary block + disconnect.
* Duplicate-message spam detection, per-IP connection cap, rematch cooldown.
* Reports: category + optional note, no chat content. 3 distinct reporters (default) → automatic temporary block (default 30 min). Reports can be filed up to 5 min after a chat ends.
* Blocks are keyed on a hashed random device id (stored in the browser). Blocking by IP is **off by default** because many students share one campus NAT; enable with `BLOCK_BY_IP=true` if you accept that. Clearing browser storage evades device blocks: this is basic abuse prevention, not a guarantee.
* Raw IPs and device ids are never stored; they are HMAC-hashed with `IP_HASH_SECRET`.
* Security headers + CSP in production, no `X-Powered-By`.

## Environment variables
See `.env.example`. Important ones: `PORT`, `IP_HASH_SECRET` (set a long random value), `TRUST_PROXY=true` behind nginx/Cloudflare, `ALLOWED_ORIGINS`, `MONGODB_URI` (optional), `NEXT_PUBLIC_SOCKET_URL` (only if the socket server is on another origin; set before `npm run build`).

## Optional MongoDB
Without `MONGODB_URI` everything runs in memory (reports/blocks reset on restart). With it:
* `reports` (auto-deleted after 30 days), `blocks` (TTL), `settings`.
* `npm run reports` lists the most reported hashed ids in the last 7 days.
* `npm run settings -- maintenanceMode true` pauses new chats; `npm run settings -- announcement "text"` shows a banner. Applied within ~30 s, no redeploy.

## Deployment

**Important:** matching state lives in one process's memory, and Socket.IO needs a persistent server. Deploy to a host that runs a long-lived Node process (VPS, Render, Railway, Fly.io, a container). **Vercel/serverless does not work** for this server.

### VPS / any Linux host
```bash
git clone <repo> && cd diu-stranger-chat
cp .env.example .env && nano .env         # set IP_HASH_SECRET, TRUST_PROXY=true, MONGODB_URI (optional)
npm ci && npm run typecheck && npm run build
NODE_OPTIONS=--env-file=.env npm start     # run under pm2 or systemd
```
```bash
npm i -g pm2
NODE_OPTIONS=--env-file=.env pm2 start npm --name diu-stranger -- start -i 1   # keep 1 instance (see scaling)
pm2 save && pm2 startup
```

nginx (WebSocket upgrade is required):
```nginx
server {
  server_name chat.example.com;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 120s;
  }
}
```
Add HTTPS with certbot. Set `access_log off;` (or strip IPs) if you want no proxy logs at all.

### Docker
```bash
docker build -t diu-stranger .
docker run -d -p 3000:3000 --env-file .env diu-stranger
```
Health check: `GET /healthz`.

### Scaling
One Node process comfortably handles thousands of sockets. To run several instances you need the Socket.IO Redis adapter and a shared queue (e.g. Redis); this is the first thing to add if you outgrow a single instance. The service layer (`matchingQueue`, `sessionManager`) is the only part to swap.

## Manual test checklist
1. Open two browsers → Start Chatting in both → both show Connected.
2. Send messages both ways; see the typing indicator, Delivered, and Seen receipts.
3. Press Next in one: the other sees "Stranger disconnected"; the first searches again.
4. Open a third browser: it pairs with whoever is searching.
5. End Chat → ended screen → Start Again.
6. Close one tab mid-chat → the other is notified.
7. Report from the ⋮ menu; refresh → no history.
8. Join `/group` in multiple browsers; verify messages stay disabled until three participants join and a sixth cannot join, then send/unsend messages and verify participant updates on leave.
9. Delete a message for yourself and verify the other participant still sees it; unsend your own message and verify it disappears for both.
10. Check the notification-sound toggle and mobile width/dark mode.
