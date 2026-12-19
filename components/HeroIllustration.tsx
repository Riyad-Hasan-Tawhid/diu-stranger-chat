/** Original illustration: two chat bubbles with typing dots. */
export function HeroIllustration({ className = '' }) {
  return (
    <svg viewBox="0 0 420 340" className={className} role="img" aria-label="Two chat bubbles">
      <defs>
        <linearGradient id="hb1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a98bff" /><stop offset="1" stopColor="#6d3fdc" /></linearGradient>
        <linearGradient id="hb2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d8f57f" /><stop offset="1" stopColor="#9fd12e" /></linearGradient>
      </defs>
      <g className="animate-floaty">
        <path d="M60 40h170a28 28 0 0 1 28 28v76a28 28 0 0 1-28 28h-90l-42 34v-34h-38a28 28 0 0 1-28-28V68a28 28 0 0 1 28-28Z" fill="url(#hb1)" />
        <circle cx="105" cy="106" r="11" fill="#fff" /><circle cx="145" cy="106" r="11" fill="#fff" opacity=".85" /><circle cx="185" cy="106" r="11" fill="#fff" opacity=".7" />
      </g>
      <g className="animate-floaty" style={{ animationDelay: '-2.2s' }}>
        <path d="M190 170h150a28 28 0 0 1 28 28v66a28 28 0 0 1-28 28h-30v32l-40-32h-80a28 28 0 0 1-28-28v-66a28 28 0 0 1 28-28Z" fill="url(#hb2)" />
        <rect x="205" y="208" width="120" height="12" rx="6" fill="#2b3a05" opacity=".55" />
        <rect x="205" y="232" width="80" height="12" rx="6" fill="#2b3a05" opacity=".35" />
      </g>
      <g fill="#c6ee5a"><path d="M366 40l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" /></g>
      <g fill="#9b78fb"><path d="M34 220l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" /></g>
      <circle cx="372" cy="150" r="6" fill="#9b78fb" opacity=".5" /><circle cx="20" cy="140" r="4" fill="#c6ee5a" />
    </svg>
  );
}
