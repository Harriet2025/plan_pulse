import { Link } from '../../lib/route';
import { Logo } from '../ui';

// The frame every public page shares (/, /start, /terms, /privacy, /contact): a header with the mark and the way in,
// the page, and a footer with the legal links. Colours are the app's tokens, so light and dark both work.
const primaryBtn = 'inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-semibold text-white hover:bg-primary-hover';

export function PublicHeader({ minimal = false }) {
  return (
    <header className="border-b border-oat bg-soft">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="AuraGoal home" className="rounded-md"><Logo /></Link>
        {!minimal && (
          <nav className="flex items-center gap-2 sm:gap-4" aria-label="Account">
            <Link to="/start?mode=signin" className="rounded-md px-2 py-1.5 text-sm font-medium text-charcoal hover:text-rust-dark hover:underline">Sign in</Link>
            <Link to="/start" className={primaryBtn}>Get started</Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  const link = 'rounded text-muted hover:text-charcoal hover:underline';
  return (
    <footer className="border-t border-oat bg-soft">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm sm:px-6">
        <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link to="/terms" className={link}>Terms</Link><span aria-hidden="true" className="text-faint">·</span>
          <Link to="/privacy" className={link}>Privacy</Link><span aria-hidden="true" className="text-faint">·</span>
          <Link to="/contact" className={link}>Contact</Link>
        </nav>
        <p className="text-muted">© {new Date().getFullYear()} AuraGoal</p>
      </div>
    </footer>
  );
}

/** A public page: header, content, footer, with the footer kept at the bottom on short pages. */
export default function PublicLayout({ children, minimalHeader = false }) {
  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <PublicHeader minimal={minimalHeader} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
