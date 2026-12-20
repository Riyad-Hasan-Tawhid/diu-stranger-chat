import { DocPage } from '@/components/DocPage';

export const metadata = { title: 'Privacy Policy' };

export default function Privacy() {
  return (
    <DocPage title="Privacy Policy" updated="December 2026">
      <section>
        <h2>The short version</h2>
        <p>DIU Stranger Chat does not keep chat history. We do not save your messages in a database, we do not offer a history page, and we do not log message contents. We also do not claim perfect anonymity or absolute privacy, because no internet service can honestly promise that.</p>
      </section>
      <section>
        <h2>What we do not do</h2>
        <ul>
          <li>No accounts, logins, emails or student verification.</li>
          <li>Messages are never written to MongoDB or any other permanent storage.</li>
          <li>No backups, exports or retrieval of past conversations.</li>
          <li>Message contents are never written to server logs.</li>
        </ul>
      </section>
      <section>
        <h2>What exists temporarily</h2>
        <p>To deliver messages and validate reply previews, the server temporarily holds recent message text in process memory: up to 500 messages per active private room and up to 500 group messages. Private-room text is cleared when that room ends; older group entries are evicted when the limit is reached. This content is not written to a database, disk or server logs, and all in-memory data is lost when the server restarts. We also hold a small amount of short-lived state in memory while you are connected:</p>
        <ul>
          <li>A connection id, whether you are idle, waiting or chatting, and who your current partner is.</li>
          <li>Rate-limit counters and a short list of one-way hashes of your recent messages, used only to spot copy-paste spam. The hashes cannot be turned back into text.</li>
          <li>A keyed one-way hash of your IP address and of a random anonymous device id stored in your browser. The raw values are not stored.</li>
        </ul>
        <p>Connection-level state is removed when you disconnect. Private room text is removed when the conversation ends. The group quote cache is bounded and temporary; it is not shown as history to people who join later.</p>
      </section>
      <section>
        <h2>Limited security metadata</h2>
        <p>If you report someone, or a person is blocked for abuse, we may store hashed identifiers, the report category and an optional short note written by the reporter. Reports contain no chat content. Report records are deleted automatically after 30 days, and temporary blocks expire on their own (typically within minutes to an hour).</p>
      </section>
      <section>
        <h2>Things outside our control</h2>
        <ul>
          <li>Your internet provider, network administrator or hosting provider may see technical metadata such as IP addresses and traffic volume.</li>
          <li>The other person can screenshot, copy or remember anything you send.</li>
          <li>A reverse proxy or hosting platform in front of this service may keep its own access logs. Those logs do not include message text, but they can include IP addresses.</li>
        </ul>
      </section>
      <section>
        <h2>Cookies and local storage</h2>
        <p>We use no tracking cookies. Your browser keeps your light/dark preference, notification sound preference, and a random anonymous device id used for abuse prevention. You can clear them at any time in your browser settings.</p>
      </section>
      <section>
        <h2>Age</h2>
        <p>This service is intended for people aged 18 and over.</p>
      </section>
    </DocPage>
  );
}
