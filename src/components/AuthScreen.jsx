import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BellRing, Check, Circle, Eye, EyeOff, LayoutDashboard, ListChecks, Lock, Mail, RefreshCw, TriangleAlert, Trophy, Users, X } from 'lucide-react';
import * as api from '../api';
import { useApp } from '../context/AppContext';
import { cn, readInvite } from '../lib/utils';
import { Link, navigate } from '../lib/route';
import { Logo, cardShadow } from './ui';
import GoogleButton, { GOOGLE_CLIENT_ID } from './GoogleButton';
import PublicLayout from './public/PublicLayout';

// /start: create an account or sign in (and the forgotten / new password steps). /start?mode=signin opens on Sign in.

const label = 'mb-1.5 block text-sm font-medium text-charcoal';
const Req = () => <span className="ml-0.5 text-danger" aria-hidden="true">*</span>;
const PERKS = [
  [LayoutDashboard, 'Your own dashboard', 'A private workspace for school, work, church and life.'],
  [ListChecks, 'Plans that break down', 'Split any goal into tasks and watch the progress bar fill.'],
  [BellRing, 'Reminders that find you', 'Set a time on any task and get notified when it is due.'],
  [Trophy, 'Streaks and badges', 'Earn Bronze, Silver and Gold as you get things done.'],
];

const COPY = {
  signup: ['Create your account', 'Start tracking your goals in a minute.'],
  login: ['Welcome back', 'Sign in to see your goals.'],
  forgot: ['Forgot your password?', "Enter your email and we'll send you a link to choose a new one."],
  reset: ['Choose a new password', 'Pick something you have not used before.'],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_HINT = 'Enter an email like mary@example.com';

const startMode = (resetToken, invite) => {
  if (resetToken) return 'reset';
  if (invite) return invite.account ? 'login' : 'signup';
  const q = new URLSearchParams(window.location.search).get('mode');
  if (q === 'signin') return 'login';
  if (q === 'signup') return 'signup';
  try { return localStorage.getItem('auragoal.hasAccount') ? 'login' : 'signup'; } catch { return 'signup'; }
};

// mode: signup | login | forgot | reset.  resetToken comes from the emailed link (#reset=...).
export default function AuthScreen({ resetToken = null, onResetDone }) {
  const { signIn, signInWithGoogle, bootError, boot, user, toast } = useApp();   // `user` is set when someone who is already signed in opens a reset link
  const [invite] = useState(readInvite);   // opened from a partner invite email: their email is filled in
  const [mode, setMode] = useState(() => startMode(resetToken, invite));
  const [name, setName] = useState('');
  const [email, setEmail] = useState(invite?.email ?? '');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [passTouched, setPassTouched] = useState(false);
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');   // green message, e.g. "link sent" or "password changed"
  const [sent, setSent] = useState(false);    // forgot flow: the request went through
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null), emailRef = useRef(null), passRef = useRef(null);
  const signup = mode === 'signup';
  const newPassword = signup || mode === 'reset';
  const [title, subtitle] = COPY[mode];

  // Focus the first field of each step: First name when creating an account, Email when signing in
  useEffect(() => {
    const target = { signup: nameRef, login: emailRef, forgot: emailRef, reset: passRef }[mode];
    target.current?.focus({ preventScroll: true });
  }, [mode]);

  const go = (next) => {
    setMode(next); setError(''); setNotice(''); setSent(false); setPassword(''); setAgain(''); setPassTouched(false);
    if (next === 'login' || next === 'signup') navigate(next === 'login' ? '/start?mode=signin' : '/start', { replace: true });
  };

  const emailBad = emailTouched && !EMAIL_RE.test(email.trim());
  const longEnough = password.length >= 8;
  const lengthState = longEnough ? 'ok' : passTouched ? 'bad' : 'idle';

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setNotice('');

    if (mode === 'forgot') {
      setEmailTouched(true);
      if (!EMAIL_RE.test(email.trim())) { emailRef.current?.focus(); return; }
      setBusy(true);
      try { await api.requestPasswordReset(email.trim()); setSent(true); } catch (ex) { setError(ex.message); }
      setBusy(false);
      return;
    }

    if (mode === 'reset') {
      setPassTouched(true);
      if (password.length < 8 || password.length > 72) { setError('Your password must be 8 to 72 characters.'); passRef.current?.focus(); return; }
      if (password !== again) { setError('The two passwords do not match.'); return; }
      setBusy(true);
      try {
        const msg = await api.resetPassword(resetToken, password);
        onResetDone?.();
        if (user) toast(msg);   // already signed in: they land back in the app, so say it there
        go('login');
        setNotice(msg);
      } catch (ex) { setError(ex.message); }
      setBusy(false);
      return;
    }

    setEmailTouched(true);
    if (signup) setPassTouched(true);
    if (signup && !name.trim()) { setError('Enter your first name.'); nameRef.current?.focus(); return; }
    if (!EMAIL_RE.test(email.trim())) { emailRef.current?.focus(); return; }
    if (!password) { setError('Enter your password.'); passRef.current?.focus(); return; }
    if (signup && !longEnough) { passRef.current?.focus(); return; }
    setBusy(true);
    try {
      const needsConfirm = await signIn(mode, { display_name: name, email, password });
      try {
        localStorage.setItem('auragoal.hasAccount', '1');
        if (needsConfirm && invite) localStorage.setItem('auragoal.openPartners', '1');   // the emailed confirmation link opens a fresh page
      } catch { /* ignore */ }
      if (needsConfirm) {
        go('login');
        setNotice(`Almost there. We sent a link to ${email.trim()}. Open it to confirm your email, then sign in. Look in spam if you don't see it.`);
        setBusy(false);
      }
    } catch (ex) {
      setError(ex.message); setBusy(false);
    }
  };

  const google = async (idToken, nonce) => {
    setError(''); setNotice(''); setBusy(true);
    try {
      await signInWithGoogle(idToken, nonce);
      try { localStorage.setItem('auragoal.hasAccount', '1'); } catch { /* ignore */ }
    } catch (ex) { setError(ex.message); setBusy(false); }
  };

  const buttonText = { signup: 'Create account', login: 'Sign in', forgot: 'Send reset link', reset: 'Set new password' }[mode];
  const busyText = { signup: 'Creating…', login: 'Signing in…', forgot: 'Sending…', reset: 'Saving…' }[mode];
  const showGoogle = Boolean(GOOGLE_CLIENT_ID) && (mode === 'login' || mode === 'signup');

  return (
    <PublicLayout minimalHeader>
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:py-12">
        <div className="grid w-full overflow-hidden rounded-xl border border-oat bg-soft lg:grid-cols-[1fr_1.05fr]" style={cardShadow}>
          {/* Brand panel: one deep shade of the primary, with the primary as its accent. Everything on it is white. */}
          <section className="relative flex flex-col gap-6 overflow-hidden border-t-4 border-primary bg-primary-deep p-6 text-white sm:p-8 lg:justify-between lg:gap-10 lg:p-10" aria-label="About AuraGoal">
            <Logo onDark size="h-10 w-10" icon="h-5 w-5" text="text-xl" />

            <div>
              <p className="text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl">
                Your goals. Your plan.<br className="hidden lg:block" /> Your pace.
              </p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white lg:hidden">Plan goals, break them into tasks and keep your streak going.</p>
            </div>

            <ul className="hidden gap-5 lg:grid">
              {PERKS.map(([Icon, head, body]) => (
                <li key={head} className="flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-primary/20"><Icon className="h-10 w-10 text-white" strokeWidth={1.5} aria-hidden="true" /></span>
                  <span className="text-pretty text-sm leading-snug text-white"><b className="block font-semibold">{head}</b>{body}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Form panel */}
          <form onSubmit={submit} noValidate aria-labelledby="authTitle" className="p-6 sm:p-8 lg:p-10">
            {bootError && (
              <div className="mb-5 flex gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-charcoal" role="alert">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div className="min-w-0">
                  <p>{bootError}</p>
                  <button type="button" onClick={boot} className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-warning/40 bg-soft px-2.5 py-1 text-xs font-semibold text-warning hover:bg-warning/10">
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Try again
                  </button>
                </div>
              </div>
            )}

            {(mode === 'forgot' || mode === 'reset') && (
              <button type="button" onClick={() => (user ? onResetDone?.() : go('login'))} className="mb-4 inline-flex items-center gap-1.5 rounded text-sm font-semibold text-rust-dark hover:underline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />{user ? 'Back to the app' : 'Back to sign in'}
              </button>
            )}

            <h1 id="authTitle" className="text-2xl font-bold tracking-tight text-charcoal">{title}</h1>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>

            {invite && (mode === 'login' || mode === 'signup') && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-rust/30 bg-rust/5 px-3 py-2 text-sm text-charcoal" role="status">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-rust-dark" aria-hidden="true" />
                <span>You have a partner invite. {mode === 'signup' ? 'Create your account' : 'Sign in'} with <b>{invite.email}</b> to accept it.</span>
              </p>
            )}

            {notice && mode !== 'forgot' && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success" role="status">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{notice}
              </p>
            )}

            {(mode === 'login' || mode === 'signup') && (
              <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg border border-oat bg-ivory p-1" role="group" aria-label="Account">
                {[['login', 'Sign in'], ['signup', 'Create account']].map(([m, text]) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => go(m)} className="seg-btn rounded-md py-2 text-sm font-semibold">{text}</button>
                ))}
              </div>
            )}

            {showGoogle && (
              <div className="mt-5">
                <GoogleButton onCredential={google} disabled={busy} onError={() => {}} />
                <div className="mt-5 flex items-center gap-3 text-xs text-muted" role="separator" aria-label="or use your email">
                  <span className="h-px flex-1 bg-oat" /><span aria-hidden="true">or use your email</span><span className="h-px flex-1 bg-oat" />
                </div>
              </div>
            )}

            {mode === 'forgot' && sent ? (
              <div className="mt-6 rounded-lg border border-success/40 bg-success/10 p-4 text-sm text-charcoal" role="status">
                <span className="mb-2 grid h-9 w-9 place-items-center rounded-lg bg-success text-on-status"><Mail className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <p className="font-semibold">Check your inbox</p>
                <p className="mt-1 text-muted">If an account uses <b className="text-charcoal">{email.trim()}</b>, a reset link is on its way. It works once and expires in 60 minutes. Look in spam if you don't see it.</p>
                <button type="button" onClick={() => go('login')} className="mt-3 rounded text-sm font-semibold text-rust-dark hover:underline">Back to sign in</button>
              </div>
            ) : (
              <>
                <p className="mt-5 text-xs text-muted"><span className="text-danger" aria-hidden="true">*</span> Required</p>
                <div className="mt-2 grid gap-3">
                  {signup && (
                    <div>
                      <label htmlFor="authName" className={label}>First name<Req /></label>
                      <input id="authName" ref={nameRef} className="field" type="text" maxLength={100} autoComplete="given-name" placeholder="e.g. Mary"
                        aria-required="true" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                  )}

                  {mode !== 'reset' && (
                    <div>
                      <label htmlFor="authEmail" className={label}>Email<Req /></label>
                      <input id="authEmail" ref={emailRef} className={cn('field', emailBad && '!border-danger')} type="email" maxLength={255}
                        autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck="false" placeholder="mary@example.com"
                        aria-required="true" aria-invalid={emailBad} aria-describedby="authEmailMsg"
                        value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setEmailTouched(email.trim() !== '' || emailTouched)} />
                      {/* A fixed-height line, so the message never pushes the form down */}
                      <p id="authEmailMsg" className="mt-1 flex h-5 items-center gap-1 text-xs text-danger" aria-live="polite">
                        {emailBad && <><X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{EMAIL_HINT}</>}
                      </p>
                    </div>
                  )}

                  {mode !== 'forgot' && (
                    <div>
                      <label htmlFor="authPass" className={label}>{mode === 'reset' ? 'New password' : 'Password'}<Req /></label>
                      <div className="relative">
                        <input id="authPass" ref={passRef} className={cn('field !pr-11', newPassword && lengthState === 'bad' && '!border-danger')} type={show ? 'text' : 'password'} maxLength={72}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-required="true"
                          aria-invalid={newPassword && lengthState === 'bad'} aria-describedby={newPassword ? 'authPassRules authPrivate' : 'authPrivate'}
                          value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => setPassTouched(true)} />
                        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
                          className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-charcoal">
                          {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </div>
                      {newPassword && (
                        <ul id="authPassRules" className="mt-2 text-xs" aria-live="polite">
                          <li className={cn('flex items-center gap-1.5', { ok: 'text-success', bad: 'text-danger', idle: 'text-muted' }[lengthState])}>
                            {lengthState === 'ok' ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                              : lengthState === 'bad' ? <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                                : <Circle className="h-3.5 w-3.5" aria-hidden="true" />}
                            At least 8 characters
                            <span className="sr-only">{lengthState === 'ok' ? ' (met)' : ' (not met yet)'}</span>
                          </li>
                        </ul>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <p id="authPrivate" className="flex items-center gap-1.5 text-xs text-muted">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Your goals stay private to your account.
                        </p>
                        {mode === 'login' && <button type="button" onClick={() => go('forgot')} className="shrink-0 rounded text-xs font-semibold text-rust-dark hover:underline">Forgot password?</button>}
                      </div>
                    </div>
                  )}

                  {mode === 'reset' && (
                    <div>
                      <label htmlFor="authAgain" className={label}>Repeat new password<Req /></label>
                      <input id="authAgain" className="field" type={show ? 'text' : 'password'} maxLength={72} autoComplete="new-password" aria-required="true" value={again} onChange={(e) => setAgain(e.target.value)} />
                    </div>
                  )}
                </div>

                {/* Kept one line tall even when empty, so a message appearing does not move the button */}
                <div className="mt-3 min-h-[1.25rem] text-sm text-danger" role="alert">
                  {error}
                  {error && mode === 'reset' && !user && /invalid|expired/i.test(error) && (
                    <> <button type="button" onClick={() => { onResetDone?.(); go('forgot'); }} className="font-semibold underline">Ask for a new link</button></>
                  )}
                </div>

                <button type="submit" disabled={busy} className="mt-3 h-11 w-full rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
                  {busy ? busyText : buttonText}
                </button>

                {signup && (
                  <p className="mt-3 text-center text-xs leading-relaxed text-muted">
                    By creating an account you agree to our{' '}
                    <Link to="/terms" target="_blank" rel="noopener" className="font-medium text-rust-dark underline">Terms</Link> and{' '}
                    <Link to="/privacy" target="_blank" rel="noopener" className="font-medium text-rust-dark underline">Privacy Policy</Link>.
                  </p>
                )}
              </>
            )}
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
