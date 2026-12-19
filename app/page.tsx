import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { HowItWorks } from '@/components/HowItWorks';
import { Footer } from '@/components/Footer';
import Link from 'next/link';

export default function Home() {
  return (
    <>
      <Navbar right={<Link href="/chat?autostart=1" className="btn btn-primary !px-3 !py-2 text-sm sm:!px-4">Start Chat</Link>} />
      <main>
        <Hero />
        <HowItWorks />
      </main>
      <Footer />
    </>
  );
}
