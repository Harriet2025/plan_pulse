// WhatsApp and Gmail marks, for the Contact page and footer links to our own WhatsApp number and Gmail address.

export function WhatsAppIcon({ className }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M24 4C13 4 4 12.9 4 23.9c0 3.9 1.1 7.5 3.1 10.6L5 44l9.8-2.6c2.8 1.5 6 2.4 9.2 2.4 11 0 20-8.9 20-19.9S35 4 24 4z" fill="#25D366" />
      <path d="M18.6 14.2c-.5-1.1-1-1.1-1.4-1.1h-1.2c-.4 0-1.1.2-1.7.8-.6.6-2.2 2.1-2.2 5.2s2.2 6 2.5 6.4c.3.4 4.3 6.9 10.7 9.4 5.3 2.1 6.4 1.7 7.5 1.6 1.2-.1 3.7-1.5 4.2-3s.5-2.7.4-3c-.2-.3-.6-.4-1.2-.7s-3.7-1.8-4.2-2c-.6-.2-1-.3-1.4.3-.4.6-1.6 2-1.9 2.4-.4.4-.7.5-1.3.2-.6-.3-2.6-1-5-3.1-1.8-1.6-3.1-3.6-3.4-4.2-.4-.6 0-.9.3-1.2.3-.3.6-.7.9-1.1.3-.4.4-.6.6-1 .2-.4.1-.8 0-1.1-.2-.3-1.4-3.4-1.9-4.6z" fill="#fff" />
    </svg>
  );
}

export function GmailIcon({ className }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="12" fill="#fff" stroke="rgb(var(--oat))" strokeWidth="1.5" />
      <g transform="translate(6 9) scale(.75)">
        <path d="M6 40h7V22L4 15v22a3 3 0 0 0 2 3z" fill="#4285F4" />
        <path d="M35 40h7a3 3 0 0 0 2-3V15l-9 7z" fill="#34A853" />
        <path d="M35 12v10l9-7v-4c0-3.7-4.2-5.8-7.2-3.6z" fill="#FBBC04" />
        <path d="M13 22V12l11 8.25L35 12v10l-11 8.25z" fill="#EA4335" />
        <path d="M4 11v4l9 7V12l-2.8-2.1C7.2 7.7 4 9.3 4 11z" fill="#C5221F" />
      </g>
    </svg>
  );
}
