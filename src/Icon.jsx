import React from 'react';

// Small original line icons used by the app shell, dashboard and onboarding.
const PATHS = {
  home: <><path d="M3 10.5L12 3l9 7.5" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5h4v5" /></>,
  play: <path d="M8 5.5l10 6.5-10 6.5z" />,
  plan: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /><path d="M9 14l2 2 4-4" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  bulb: <><path d="M9 18h6" /><path d="M10 21h4" /><path d="M8.2 14.5a6 6 0 118 0c-.9.8-1.4 1.6-1.4 2.5H9.6c0-.9-.5-1.7-1.4-2.5z" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2.2 5-5 2.2 2.2-5z" /></>,
  flame: <path d="M12 3c1.6 3.3 5.5 5.5 5.5 10a5.5 5.5 0 01-11 0c0-2.1 1-3.7 2.4-5.2.2 1.6 1 2.5 2 3 .1-2.7-.7-5.2 1.1-7.8z" />,
  trophy: <><path d="M8 4h8v4a4 4 0 01-8 0z" /><path d="M8 6H5v1.5A3 3 0 008 10.5M16 6h3v1.5a3 3 0 01-3 3" /><path d="M12 12v4M8.5 20h7M10 16h4v4h-4z" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></>,
  grid: <><rect x="4" y="4" width="6" height="6" rx="1.5" /><rect x="14" y="4" width="6" height="6" rx="1.5" /><rect x="4" y="14" width="6" height="6" rx="1.5" /><rect x="14" y="14" width="6" height="6" rx="1.5" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0115 0" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 018 0v3" /></>,
  spark: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18 16l.7 2.3L21 19l-2.3.7L18 22l-.7-2.3L15 19l2.3-.7z" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 12l9 5 9-5M3 16l9 5 9-5" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  flag: <><path d="M5 21V4" /><path d="M5 5h12l-2.5 4L17 13H5" /></>,
  repeat: <><path d="M17 2l3 3-3 3" /><path d="M4 11V8a3 3 0 013-3h13" /><path d="M7 22l-3-3 3-3" /><path d="M20 13v3a3 3 0 01-3 3H4" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /><path d="M9 15l2 2 4-4" /></>,
  zap: <path d="M13 2L4 14h6l-1 8 9-12h-6z" />,
  award: <><circle cx="12" cy="9" r="5.5" /><path d="M8.5 13.5L7 22l5-2.6L17 22l-1.5-8.5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 016.5 3H12v18H6.5A2.5 2.5 0 014 18.5z" /><path d="M20 5.5A2.5 2.5 0 0017.5 3H12v18h5.5a2.5 2.5 0 002.5-2.5z" /></>,
  medal: <><circle cx="12" cy="15" r="5" /><path d="M8.5 10.5L6 3h12l-2.5 7.5" /><path d="M12 13l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" /></>,
  brain: <><path d="M9.5 4.5A3 3 0 006.5 7a3 3 0 00-2 5.2A3.2 3.2 0 007 17.6 3 3 0 0012 19V5a2.5 2.5 0 00-2.5-.5z" /><path d="M14.5 4.5A3 3 0 0117.5 7a3 3 0 012 5.2 3.2 3.2 0 01-2.5 5.4A3 3 0 0112 19" /><path d="M8.5 9.5c1.2.2 2 .8 2.5 1.8M15.5 9.5c-1.2.2-2 .8-2.5 1.8M8.5 14.5c1-.1 2-.6 2.5-1.4M15.5 14.5c-1-.1-2-.6-2.5-1.4" /></>,
  star: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.2 1 5.8L12 17l-5.2 2.7 1-5.8-4.3-4.2 5.9-.9z" />,
  leaf: <><path d="M20 4C11 4 4 8.5 4 16c0 2 .7 3.5 2 4 7.5 1.5 14-5 14-16z" /><path d="M4.5 20C8 14 12 10.5 17 8" /></>,
  mountain: <><path d="M3 20l6.5-11L14 17l2.5-4L21 20z" /><path d="M8 12l1.5 2L11 12" /></>,
  wave: <><path d="M3 9c2.5-3 5-3 7.5 0s5 3 7.5 0 3-1.5 3-1.5" /><path d="M3 14c2.5-3 5-3 7.5 0s5 3 7.5 0 3-1.5 3-1.5" /><path d="M3 19c2.5-3 5-3 7.5 0s5 3 7.5 0 3-1.5 3-1.5" /></>,
  shield: <><path d="M12 3l7.5 3v5.5c0 4.4-3 8-7.5 9.5-4.5-1.5-7.5-5.1-7.5-9.5V6z" /><path d="M8.8 12l2.2 2.2 4.2-4.2" /></>,
  heart: <path d="M12 20s-7.5-4.4-7.5-9.5A4.5 4.5 0 0112 7a4.5 4.5 0 017.5 3.5C19.5 15.6 12 20 12 20z" />,
  clap: <><path d="M8 13l3.5-8a1.7 1.7 0 013 .8L13 10l3.5-1.5a1.6 1.6 0 011.9 2.4l-4.2 6.6a5 5 0 01-6.2 1.4" /><path d="M6 11l1 8M4 15l1 4" /></>,
  party: <><path d="M4 20l4-11 7 7z" /><path d="M13 4c1 1.5 1 3 0 4M17 7c1.5.5 2.5 1.5 3 3M16 3l1-1M20 12l1.5.5M12 11l1-1" /></>,

};

export default function Icon({ name = 'spark', size = 18, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      className={'ui-icon ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name] || PATHS.spark}
    </svg>
  );
}
