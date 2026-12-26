import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Phone, X } from 'lucide-react';
import { Link, usePath } from '../../lib/route';
import { APP_NAME, CONTACT } from '../../lib/brand';
import { cn } from '../../lib/utils';
import { Logo } from '../ui';
import { GmailIcon, WhatsAppIcon } from './BrandIcons';

// The frame every public page shares (/, /start, /terms, /privacy, /contact): a header with the logo and the way in,
// the page, and a footer with the product, contact and legal links. `.site` keeps these pages in the light Daylo look
// (src/index.css), whatever theme the app is set to on this device.
const primaryBtn = 'inline-flex h-10 items-center rounded-full bg-[#1466D8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0E1E4E]';

// Parts of the home page. From another page they go to "/#id".
// The desktop bar leaves out the two the page itself walks you through first, so the bar fits; the menu has them all
const BAR_SKIP = ['how', 'yours', 'journal'];   // still in the phone menu and the footer
const SECTIONS = [['how', 'How it works'], ['day', 'Features'], ['pages', 'Pages'], ['habits', 'Habits'], ['calendar', 'Calendar'], ['projects', 'Projects'], ['money', 'Money'], ['content', 'Content'], ['databases', 'Databases'], ['journal', 'Journal'], ['partners', 'Partners'], ['yours', 'Make it yours'], ['faq', 'FAQ']];

function SectionLink({ id, children, ...rest }) {
  const onHome = typeof window !== 'undefined' && window.location.pathname === '/';
  return <a href={onHome ? `#${id}` : `/#${id}`} {...rest}>{children}</a>;
}

/** Which home page section is being read now: the one crossing the line a third of the way down the screen. */
function useCurrentSection(enabled) {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const update = () => {
      const line = window.innerHeight / 3;
      let found = null;
      for (const [id] of SECTIONS) {
        const r = document.getElementById(id)?.getBoundingClientRect();
        if (r && r.top <= line && r.bottom > line) found = id;
      }
      setCurrent(found);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [enabled]);
  return current;
}

/** The logo's hand-drawn underline, under the section link being read. */
const Underline = () => (
  <motion.svg layoutId="navUnderline" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"
    className="absolute -bottom-0.5 left-3 h-[7px] w-[calc(100%-1.5rem)]" transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
    <path d="M2 7.5C28 3.2 64 2 98 4.5" fill="none" stroke="#1673F2" strokeWidth="3.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </motion.svg>
);

export function PublicHeader({ minimal = false }) {
  const path = usePath();
  const current = useCurrentSection(path === '/' && !minimal);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  return (
    <header className={cn('sticky top-0 z-40 transition-[background-color,box-shadow] duration-300', scrolled || open ? 'bg-[#F3F6FB]/[.88] shadow-[0_1px_0_rgba(14,30,78,.08)] backdrop-blur-md' : 'bg-transparent')}>
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-6">
        <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-md"><Logo /></Link>
        {!minimal && (
          <>
            <nav aria-label="Sections" className="hidden items-center xl:flex">
              {SECTIONS.filter(([id]) => !BAR_SKIP.includes(id)).map(([id, label]) => (
                <SectionLink key={id} id={id} aria-current={current === id ? 'location' : undefined}
                  className={cn('relative whitespace-nowrap rounded-full px-2 py-2 text-sm transition-colors xl:px-3', current === id ? 'font-semibold text-charcoal' : 'font-medium text-muted hover:text-charcoal')}>
                  {label}
                  {current === id && <Underline />}
                </SectionLink>
              ))}
              <Link to="/contact" aria-current={path === '/contact' ? 'page' : undefined}
                className={cn('relative rounded-full px-3 py-2 text-sm transition-colors', path === '/contact' ? 'font-semibold text-charcoal' : 'font-medium text-muted hover:text-charcoal')}>
                Contact{path === '/contact' && <Underline />}
              </Link>
            </nav>
            <div className="flex items-center gap-1 sm:gap-2">
              <Link to="/start?mode=signin" className="hidden whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-charcoal hover:bg-white sm:inline-flex">Sign in</Link>
              <Link to="/start" className={cn(primaryBtn, 'whitespace-nowrap')}>Get started</Link>
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="siteMenu" aria-label={open ? 'Close menu' : 'Open menu'}
                className="grid h-10 w-10 place-items-center rounded-full text-charcoal hover:bg-white xl:hidden">
                {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              </button>
            </div>
          </>
        )}
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav id="siteMenu" aria-label="Menu" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }} className="overflow-hidden border-t border-[#0E1E4E]/[.08] xl:hidden">
            <ul className="mx-auto max-w-6xl px-5 py-3 sm:px-6">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <SectionLink id={id} onClick={() => setOpen(false)} aria-current={current === id ? 'location' : undefined}
                    className={cn('flex items-center justify-between rounded-xl px-3 py-3 text-[15px]', current === id ? 'bg-white font-semibold text-charcoal' : 'font-medium text-muted')}>
                    {label}{current === id && <span className="h-2 w-2 rounded-full bg-[#1673F2]" aria-hidden="true" />}
                  </SectionLink>
                </li>
              ))}
              <li><Link to="/contact" onClick={() => setOpen(false)} className="flex rounded-xl px-3 py-3 text-[15px] font-medium text-muted">Contact</Link></li>
              <li><Link to="/start?mode=signin" onClick={() => setOpen(false)} className="flex rounded-xl px-3 py-3 text-[15px] font-semibold text-charcoal">Sign in</Link></li>
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function PublicFooter() {
  const link = 'rounded text-sm text-muted transition-colors hover:text-charcoal';
  const head = 'font-display text-sm font-[800] text-charcoal';
  return (
    <footer className="border-t border-oat bg-white">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-pretty text-sm leading-relaxed text-muted">
            A planner for your goals: plan the year, win the week, finish today. Around the life you already have.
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
            <li><a href={CONTACT.phoneHref} className="inline-flex items-center gap-2.5 rounded text-muted hover:text-charcoal"><span className="grid h-5 w-5 place-items-center rounded-full bg-[#1466D8] text-white"><Phone className="h-3 w-3" aria-hidden="true" /></span>Call {CONTACT.phone}</a></li>
            <li><a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-2.5 break-all rounded text-muted hover:text-charcoal"><GmailIcon className="h-5 w-5 shrink-0" />{CONTACT.email}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-oat">
        <p className="mx-auto w-full max-w-6xl px-5 py-5 text-sm text-muted sm:px-6">© {new Date().getFullYear()} {APP_NAME}</p>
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
