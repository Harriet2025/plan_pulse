import { Phone } from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME, CONTACT } from '../../lib/brand';
import { Logo } from '../ui';
import { GmailIcon, WhatsAppIcon } from './BrandIcons';

// The frame every public page shares (/, /start, /terms, /privacy, /contact): a header with the mark and the way in,
// the page, and a footer with the product, contact and legal links. `.site` gives these pages their cream look and
// the navy primary (src/index.css).
const primaryBtn = 'inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover';

// Parts of the home page. From another page they go to "/#id".
const SECTIONS = [['how', 'How it works'], ['tour', 'Features'], ['partners', 'Partners'], ['faq', 'FAQ']];

function SectionLink({ id, children, className }) {
  const onHome = typeof window !== 'undefined' && window.location.pathname === '/';
  return <a href={onHome ? `#${id}` : `/#${id}`} className={className}>{children}</a>;
}

export function PublicHeader({ minimal = false }) {
  return (
    <header className="sticky top-0 z-30 border-b border-oat/70 bg-ivory/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-md"><Logo /></Link>
        {!minimal && (
          <>
            <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
              {SECTIONS.map(([id, label]) => (
                <SectionLink key={id} id={id} className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-panel hover:text-charcoal">{label}</SectionLink>
              ))}
              <Link to="/contact" className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-panel hover:text-charcoal">Contact</Link>
            </nav>
            <nav className="flex items-center gap-1 sm:gap-2" aria-label="Account">
              <Link to="/start?mode=signin" className="rounded-full px-3 py-1.5 text-sm font-semibold text-charcoal hover:bg-panel">Sign in</Link>
              <Link to="/start" className={primaryBtn}>Get started</Link>
            </nav>
          </>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  const link = 'rounded text-sm text-muted transition-colors hover:text-charcoal';
  const head = 'text-sm font-semibold text-charcoal';
  return (
    <footer className="border-t border-oat bg-soft">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-pretty text-sm leading-relaxed text-muted">
            Plan your goals around the life you already have: classes, work, church and family.
          </p>
        </div>
        <nav aria-label="Product">
          <h2 className={head}>Product</h2>
          <ul className="mt-4 space-y-2.5">
            {SECTIONS.map(([id, label]) => <li key={id}><SectionLink id={id} className={link}>{label}</SectionLink></li>)}
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2 className={head}>Company</h2>
          <ul className="mt-4 space-y-2.5">
            <li><Link to="/contact" className={link}>Contact</Link></li>
            <li><Link to="/terms" className={link}>Terms of Service</Link></li>
            <li><Link to="/privacy" className={link}>Privacy Policy</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className={head}>Get in touch</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li><a href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 rounded text-muted hover:text-charcoal"><WhatsAppIcon className="h-5 w-5" />WhatsApp {CONTACT.phone}</a></li>
            <li><a href={CONTACT.phoneHref} className="inline-flex items-center gap-2.5 rounded text-muted hover:text-charcoal"><span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-white"><Phone className="h-3 w-3" aria-hidden="true" /></span>Call {CONTACT.phone}</a></li>
            <li><a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-2.5 break-all rounded text-muted hover:text-charcoal"><GmailIcon className="h-5 w-5 shrink-0" />{CONTACT.email}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-oat">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-muted sm:px-6">© {new Date().getFullYear()} {APP_NAME}</p>
      </div>
    </footer>
  );
}

/** A public page: header, content, footer, with the footer kept at the bottom on short pages. */
export default function PublicLayout({ children, minimalHeader = false }) {
  return (
    <div className="site flex min-h-screen flex-col bg-ivory text-charcoal">
      <PublicHeader minimal={minimalHeader} />
      <main id="main" className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
