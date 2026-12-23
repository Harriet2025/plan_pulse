import { Phone } from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME, CONTACT } from '../../lib/brand';
import { GmailIcon, WhatsAppIcon } from './BrandIcons';
import PublicLayout from './PublicLayout';

// /terms, /privacy and /contact. The terms and privacy text describe what the app really does with data: Supabase
// holds accounts, goals and photos; Vercel serves the site; Google shares a name and email for "Continue with Google".

const UPDATED = '23 December 2026';

const PAGES = {
  '/terms': {
    title: 'Terms of Service',
    intro: `These terms apply when you use ${APP_NAME}. By creating an account you agree to them.`,
    sections: [
      [`What ${APP_NAME} is`, `${APP_NAME} is a goal-planning app. It helps you set goals, break them into steps, plan your days and weeks, and work on goals with partners you invite. It is free to use.`],
      ['Your account', 'You need an account to use the app. Give a real email address, keep your password to yourself, and tell us if you think someone else has used your account. You are responsible for what happens under your account.'],
      ['Your content', `Your goals, plans, notes, photos and messages stay yours. You allow ${APP_NAME} to store them and to show them to you, and to the partners you choose to share them with, so the app can work.`],
      ['Fair use', `Do not use ${APP_NAME} to break the law, to harass or mislead other people, to share content you have no right to share, or to try to get into accounts or data that are not yours. We may suspend accounts that do.`],
      ['Partners', 'When you share a goal with a partner, they can see it, follow its progress and comment on it until you stop sharing it or end the partnership. Only share what you are happy for them to see.'],
      ['Changes and availability', `We keep improving ${APP_NAME}, so features may change. We aim to keep it running at all times but cannot promise it will never be unavailable. If these terms change in an important way, we will say so in the app before the change applies.`],
      ['Responsibility', `${APP_NAME} is a planning tool and is provided as it is. We are not responsible for missed deadlines, lost opportunities or other losses that come from relying on it. Keep your own copy of anything you cannot afford to lose.`],
      ['Closing your account', 'You can stop using the app at any time. To have your account and data deleted, contact us and we will do it.'],
    ],
  },
  '/privacy': {
    title: 'Privacy Policy',
    intro: `This page explains what ${APP_NAME} collects, why, and what you can do about it.`,
    sections: [
      ['What we collect', 'Your name and email address when you sign up. The goals, plans, notes, journal entries, photos and messages you add. If you use "Continue with Google", the name and email address Google shares with us. If you turn on notifications, a code your browser gives us so we can send reminders to that device.'],
      ['Why we use it', 'To run your account, show you your goals and plans, send the reminders and emails you turn on, and let partners you invite see what you choose to share with them. Nothing else.'],
      ['Who can see your goals', 'Only you. A goal stays private until you share it with a partner, and you can stop sharing at any time.'],
      ['Where it is kept', 'Your account and data are stored with Supabase, our database and sign-in provider. The website is served by Vercel.'],
      ['What we never do', 'We do not sell your data, show ads, or share your information with advertisers.'],
      ['Your choices', 'You can change your name, photo and notification settings in Settings at any time. To get a copy of your data or to have it deleted, contact us.'],
      ['Questions', 'If anything here is unclear, get in touch using the details on the Contact page.'],
    ],
  },
};

function Prose({ page }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 md:py-16" aria-labelledby="legalTitle">
      <h1 id="legalTitle" className="font-display text-4xl font-semibold tracking-tight text-charcoal sm:text-5xl">{page.title}</h1>
      <p className="mt-3 text-sm text-muted">Last updated {UPDATED}</p>
      <p className="mt-6 text-pretty text-lg leading-relaxed text-charcoal">{page.intro}</p>
      <div className="mt-10 grid gap-8">
        {page.sections.map(([head, body]) => (
          <section key={head} className="border-t border-oat pt-6">
            <h2 className="text-lg font-semibold text-charcoal">{head}</h2>
            <p className="mt-2 text-pretty leading-relaxed text-muted">{body}</p>
          </section>
        ))}
      </div>
      <p className="mt-12 text-sm text-muted">Questions? <Link to="/contact" className="font-semibold text-rust-dark hover:underline">Contact us</Link>.</p>
    </article>
  );
}

const WAYS = [
  { href: CONTACT.whatsappHref, icon: <WhatsAppIcon className="h-11 w-11" />, title: 'WhatsApp', value: CONTACT.phone, note: 'Chat with us. Usually the fastest way to get an answer.', action: 'Open chat', external: true },
  { href: CONTACT.phoneHref, icon: <span className="grid h-11 w-11 place-items-center rounded-full bg-primary text-white"><Phone className="h-5 w-5" aria-hidden="true" /></span>, title: 'Phone', value: CONTACT.phone, note: 'Prefer to talk? Give us a call.', action: 'Call' },
  { href: `mailto:${CONTACT.email}`, icon: <GmailIcon className="h-11 w-11" />, title: 'Email', value: CONTACT.email, note: 'For account help, privacy questions and feedback.', action: 'Send an email' },
];

function Contact() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 md:py-16">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-charcoal sm:text-5xl">Talk to us</h1>
      <p className="mt-4 max-w-2xl text-pretty text-lg leading-relaxed text-muted">
        Need help with your account, have an idea, or found something that does not work? Reach us the way that suits you.
      </p>
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {WAYS.map((w) => (
          <li key={w.title}>
            <a href={w.href} {...(w.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="group flex h-full flex-col rounded-2xl border border-oat bg-soft p-6 transition hover:-translate-y-0.5 hover:border-blush hover:shadow-lg motion-reduce:transform-none">
              {w.icon}
              <h2 className="mt-5 text-lg font-semibold text-charcoal">{w.title}</h2>
              <p className="mt-1 break-all font-medium text-charcoal">{w.value}</p>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{w.note}</p>
              <span className="mt-5 text-sm font-semibold text-rust-dark group-hover:underline">{w.action} →</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-12 rounded-2xl border border-oat bg-panel p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-charcoal">Quick answers</h2>
        <ul className="mt-4 grid gap-3 text-muted sm:grid-cols-2">
          <li>Forgot your password? Go to <Link to="/start?mode=signin" className="font-semibold text-rust-dark hover:underline">Sign in</Link> and choose "Forgot password?".</li>
          <li>Want your account deleted? Email us from the address you signed up with.</li>
          <li>Partner invite not arrived? Ask your partner to look in their spam folder.</li>
          <li>Questions about your data? Read our <Link to="/privacy" className="font-semibold text-rust-dark hover:underline">Privacy Policy</Link>.</li>
        </ul>
      </div>
    </div>
  );
}

export default function LegalPage({ path }) {
  return <PublicLayout>{path === '/contact' ? <Contact /> : <Prose page={PAGES[path] ?? PAGES['/terms']} />}</PublicLayout>;
}
