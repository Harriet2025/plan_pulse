import { TriangleAlert } from 'lucide-react';
import { Link } from '../../lib/route';
import PublicLayout from './PublicLayout';

// /terms, /privacy and /contact. PLACEHOLDER TEXT ONLY: every page carries a visible draft notice, and the wording must
// be replaced with text reviewed for your business and country before launch.

const PAGES = {
  '/terms': {
    title: 'Terms of Service',
    sections: [
      ['Using AuraGoal', 'AuraGoal is a goal-planning tool. You may use it for your own planning and to work with partners you invite. [Describe who may use the service, any age limits, and acceptable use.]'],
      ['Your account', 'You are responsible for keeping your sign-in details safe and for what happens under your account. [Describe account suspension and closure.]'],
      ['Your content', 'Your goals, plans, notes and messages remain yours. [Describe the licence the service needs to store and show them to you and to partners you share with.]'],
      ['Availability and changes', '[Describe service availability, changes to the service, and how users are told about changes to these terms.]'],
      ['Liability', '[Liability and warranty wording to be provided by a qualified adviser.]'],
      ['Contact', 'Questions about these terms: see the Contact page.'],
    ],
  },
  '/privacy': {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Your name, email address and the goals, plans, notes, photos and messages you add. If you sign in with Google, the name and email address Google shares. [Confirm and complete this list.]'],
      ['How we use it', 'To run your account, show your plans, send the reminders and emails you turn on, and let partners you invite see what you share with them. [Complete.]'],
      ['Where it is stored', 'Data is stored with our hosting and database providers. [Name the providers, regions and any transfers abroad.]'],
      ['Sharing', 'We do not sell your data. Partners only see the goals you choose to share with them. [Complete.]'],
      ['Your rights', 'You can change your details in Settings and delete your account at any time. [Add the rights that apply where your users live, and how to exercise them.]'],
      ['Contact', 'Privacy questions: see the Contact page.'],
    ],
  },
  '/contact': {
    title: 'Contact',
    sections: [
      ['Get in touch', 'For help with your account, privacy questions or feedback, email [add your support email address before launch].'],
      ['Response times', '[Say how quickly you aim to reply.]'],
    ],
  },
};

export default function LegalPage({ path }) {
  const page = PAGES[path] ?? PAGES['/terms'];
  return (
    <PublicLayout>
      <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-14" aria-labelledby="legalTitle">
        <p className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-semibold text-charcoal" role="note">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>DRAFT — replace before launch. This is placeholder text, not a final {page.title.toLowerCase()}.</span>
        </p>
        <h1 id="legalTitle" className="mt-8 text-3xl font-bold tracking-tight text-charcoal">{page.title}</h1>
        <div className="mt-6 grid gap-6">
          {page.sections.map(([head, body]) => (
            <section key={head}>
              <h2 className="text-lg font-semibold text-charcoal">{head}</h2>
              <p className="mt-1.5 text-pretty leading-relaxed text-muted">{body}</p>
            </section>
          ))}
        </div>
        <p className="mt-10 text-sm"><Link to="/" className="font-medium text-rust-dark hover:underline">Back to the home page</Link></p>
      </article>
    </PublicLayout>
  );
}
