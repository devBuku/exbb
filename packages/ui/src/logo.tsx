export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" className="fill-indigo-500" />
      <path
        d="M7.5 15.5c2-3.5 3.5-5 5-5s2.5 1.5 4 4.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <LogoMark />
      <span>exbb</span>
    </span>
  );
}
