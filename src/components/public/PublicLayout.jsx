import { Link } from '../../lib/route';
import { APP_NAME } from '../../lib/brand';
import { Logo } from '../ui';

// The frame every public page shares (/, /start, /terms, /privacy, /contact): a header with the mark and the way in,
// the page, and a footer with the product, account and legal links. Colours are the app's tokens, so light and dark
// both work.
const primaryBtn = 'inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-semibold text-white hover:bg-primary-hover';

// Sections of the home page. From another page they go to "/#id".
const SECTIONS = [['features', 'Features'], ['how', 'How it works'], ['partners', 'Partners'], ['faq', 'FAQ']];

function SectionLink({ id, children, className }) {
  const onHome = typeof window !== 'undefined' && window.location.pathname === '/';
  if (onHome) return <a href={`#${id}`} className={className}>{children}</a>;
  return <a href={`/#${id}`} className={className}>{children}</a>;
}

export function PublicHeader({ minimal = false }) {
  return (
    <header className="sticky top-0 z-30 border-b border-oat bg-soft/95 backdrop-blur supports-[backdrop-filter]:bg-soft/85">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-md"><Logo /></Link>
        {!minimal && (
          <>
            <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
              {SECTIONS.map(([id, label]) => (
                <SectionLink key={id} id={id} className="rounded-md px-3 py-1.5 text-sm font-medium text-muted hover:bg-panel hover:text-charcoal">{label}</SectionLink>
              ))}
            </nav>
            <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account">
              <Link to="/start?mode=signin" className="rounded-md px-2 py-1.5 text-sm font-medium text-charcoal hover:text-rust-dark hover:underline">Sign in</Link>
              <Link to="/start" className={primaryBtn}>Get started free</Link>
            </nav>
          </>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  const link = 'rounded text-sm text-muted hover:text-charcoal hover:underline';
  const head = 'text-xs font-semibold uppercase tracking-wider text-faint';
  return (
    <footer className="border-t border-oat bg-soft">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-pretty text-sm leading-relaxed text-muted">
            The goal planner for people with full lives: break goals into steps, plan the week, and finish what you start.
          </p>
        </div>
        <nav aria-label="Product">
          <h2 className={head}>Product</h2>
          <ul className="mt-3 space-y-2">
            {SECTIONS.map(([id, label]) => <li key={id}><SectionLink id={id} className={link}>{label}</SectionLink></li>)}
          </ul>
        </nav>
        <nav aria-label="Account">
          <h2 className={head}>Account</h2>
          <ul className="mt-3 space-y-2">
            <li><Link to="/start" className={link}>Create an account</Link></li>
            <li><Link to="/start?mode=signin" className={link}>Sign in</Link></li>
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2 className={head}>Company</h2>
          <ul className="mt-3 space-y-2">
            <li><Link to="/contact" className={link}>Contact</Link></li>
            <li><Link to="/terms" className={link}>Terms</Link></li>
            <li><Link to="/privacy" className={link}>Privacy</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-oat">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-muted sm:px-6">© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
      </div>
    </footer>
  );
}

/** A public page: header, content, footer, with the footer kept at the bottom on short pages. */
export default function PublicLayout({ children, minimalHeader = false }) {
  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <PublicHeader minimal={minimalHeader} />
      <main id="main" className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
