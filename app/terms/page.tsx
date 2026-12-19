import { DocPage } from '@/components/DocPage';

export const metadata = { title: 'Terms of Use' };

export default function Terms() {
  return (
    <DocPage title="Terms of Use" updated="December 2026">
      <section>
        <h2>Using the service</h2>
        <p>By using DIU Stranger Chat you confirm you are 18 or older and agree to follow the community rules. The service is provided as is, without warranties, and may change or be unavailable at any time.</p>
      </section>
      <section>
        <h2>Your responsibility</h2>
        <p>You are responsible for what you send. Other users are strangers and we cannot verify who they are or control what they say. Use your own judgement and leave any conversation that makes you uncomfortable.</p>
      </section>
      <section>
        <h2>Moderation</h2>
        <p>We may temporarily or permanently restrict access to anyone who breaks the rules, floods the service or abuses the report feature.</p>
      </section>
      <section>
        <h2>Independence</h2>
        <p>This is an independent student-built project. It is not operated, endorsed or verified by any university.</p>
      </section>
    </DocPage>
  );
}
