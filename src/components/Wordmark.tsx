import Link from "next/link";

export default function Wordmark({href="/"}:{href?:string}) {
  return <Link href={href} className="tl-brand" aria-label="Threadline home">
    <svg viewBox="0 0 36 32" width="32" height="29" fill="none" aria-hidden="true">
      <path d="M3 14 11 4h22L23 16H12L3 28h12l7-9M3 21 13 9h10" stroke="currentColor" strokeWidth="3.6" strokeLinejoin="round"/>
    </svg>Threadline
  </Link>;
}
