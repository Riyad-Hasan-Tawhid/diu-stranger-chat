import { DocPage } from '@/components/DocPage';

export const metadata = { title: 'Community Rules & Safety' };

export default function Safety() {
  return (
    <DocPage title="Community Rules & Safety">
      <section>
        <h2>Community rules</h2>
        <ul>
          <li>Be respectful. No harassment, bullying, threats or hate speech.</li>
          <li>No sexual or explicit content, and nothing involving minors, ever.</li>
          <li>No spam, advertising, scams, phishing or repeated messages.</li>
          <li>No sharing or asking for other people’s private information.</li>
          <li>No illegal activity.</li>
        </ul>
        <p>Breaking these rules can lead to reports and a temporary block.</p>
      </section>
      <section id="tips">
        <h2>Stay safe</h2>
        <ul>
          <li>Keep personal details to yourself: name, phone number, address, student id, passwords, social profiles.</li>
          <li>Do not click links or install anything a stranger sends you.</li>
          <li>Never send money or one-time codes.</li>
          <li>You can leave any time with Next or End Chat. You do not owe anyone a reply.</li>
          <li>Assume the other person could be anyone and could save what you write.</li>
        </ul>
      </section>
      <section>
        <h2>Reporting</h2>
        <p>Use the menu in the chat header to report a stranger, even right after they leave. Reports never include chat text. If several different people report the same person, they are temporarily blocked automatically.</p>
      </section>
      <section>
        <h2>Automatic protection</h2>
        <ul>
          <li>Message rate limiting and duplicate-message detection.</li>
          <li>Maximum message length and input cleaning.</li>
          <li>Temporary blocks for flooding or repeated reports.</li>
          <li>Idle chats and searches are closed automatically.</li>
        </ul>
        <p>If you are in danger or feel unsafe, contact local emergency services. In Bangladesh, dial 999.</p>
      </section>
    </DocPage>
  );
}
