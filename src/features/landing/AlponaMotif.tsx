/**
 * Hand-authored, dependency-free SVG decorations for the landing page.
 *
 * The motifs riff on Bengali "alpona" — white rice-paste folk drawings made
 * on floors during festivals. They are intentionally subtle so they decorate
 * without overwhelming the content. All shapes are original and inline; no
 * external assets are loaded.
 */

type SvgProps = {
  className?: string;
  /** Stroke/fill colour for line motifs. Defaults to a translucent teal. */
  tone?: string;
};

/**
 * A folk floral / petal corner flourish. Drawn from the top-left origin so it
 * can be flipped with CSS transforms to dress any corner.
 */
export function AlponaCorner({
  className,
  tone = 'currentColor',
}: SvgProps) {
  return (
    <svg
      viewBox="0 0 160 160"
      className={className}
      fill="none"
      stroke={tone}
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Arc that anchors the corner */}
      <path d="M4 156 Q4 64 64 64 T156 4" opacity={0.5} />
      <path d="M4 156 Q4 92 92 92 T156 80" opacity={0.3} />
      {/* Central lotus blossom */}
      <g transform="translate(40 40)">
        {Array.from({ length: 8 }).map((_, i) => (
          <path
            key={i}
            d="M0 0 C 10 -16 26 -16 0 -40 C -26 -16 -10 -16 0 0 Z"
            transform={`rotate(${i * 45})`}
            opacity={0.7}
          />
        ))}
        <circle r={4} fill={tone} stroke="none" />
      </g>
      {/* Trailing dots — the classic alpona dotted vine */}
      {[
        [78, 30],
        [98, 22],
        [118, 18],
        [30, 78],
        [22, 98],
        [18, 118],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={2.4} fill={tone} stroke="none" opacity={0.65} />
      ))}
      {/* A pair of curling tendrils */}
      <path d="M84 40 q 24 0 28 28 q 2 14 -10 18" opacity={0.45} />
      <path d="M40 84 q 0 24 28 28 q 14 2 18 -10" opacity={0.45} />
    </svg>
  );
}

/**
 * A thin, horizontally repeating decorative divider — a vine of petals and
 * dots. Tiles cleanly because the path repeats every 80 units.
 */
export function AlponaDivider({
  className,
  tone = 'currentColor',
}: SvgProps) {
  return (
    <svg
      viewBox="0 0 320 32"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      fill="none"
      stroke={tone}
      strokeWidth={1.3}
      strokeLinecap="round"
      aria-hidden="true"
    >
      {Array.from({ length: 4 }).map((_, i) => {
        const x = i * 80;
        return (
          <g key={i} transform={`translate(${x} 0)`}>
            {/* undulating vine */}
            <path d="M0 16 q 20 -14 40 0 t 40 0" opacity={0.5} />
            {/* paisley leaf */}
            <path
              d="M40 16 c -10 -12 6 -22 10 -10 c 2 6 -4 10 -10 10 Z"
              opacity={0.7}
            />
            {/* flanking dots */}
            <circle cx={6} cy={16} r={2} fill={tone} stroke="none" opacity={0.7} />
            <circle cx={74} cy={16} r={2} fill={tone} stroke="none" opacity={0.7} />
          </g>
        );
      })}
    </svg>
  );
}

/**
 * The hero illustration. An original composition: people splitting a bill,
 * a glowing pie-chart "plate", floating expense cards and coins, all framed by
 * alpona petals — rendered in the brand palette with soft gradients.
 */
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 460"
      className={className}
      role="img"
      aria-label="Two people splitting an expense, with a chart, coins and receipts"
    >
      <defs>
        <linearGradient id="kb-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ccfbf1" />
          <stop offset="100%" stopColor="#fef3c7" />
        </linearGradient>
        <linearGradient id="kb-teal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="kb-turmeric" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="kb-terra" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f97362" />
          <stop offset="100%" stopColor="#dc4332" />
        </linearGradient>
        <radialGradient id="kb-glow" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
        <filter id="kb-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="10"
            stdDeviation="12"
            floodColor="#0f766e"
            floodOpacity="0.18"
          />
        </filter>
      </defs>

      {/* Rounded backdrop tile */}
      <rect x="10" y="10" width="500" height="440" rx="44" fill="url(#kb-bg)" />
      <circle cx="260" cy="210" r="170" fill="url(#kb-glow)" />

      {/* Alpona petals scattered as a faint wreath */}
      <g stroke="#0f766e" strokeWidth={1.2} fill="none" opacity={0.25}>
        {Array.from({ length: 12 }).map((_, i) => (
          <path
            key={i}
            d="M0 0 C 6 -10 16 -10 0 -26 C -16 -10 -6 -10 0 0 Z"
            transform={`translate(260 210) rotate(${i * 30}) translate(0 -185)`}
          />
        ))}
      </g>

      {/* The central "plate" pie chart */}
      <g filter="url(#kb-shadow)">
        <circle cx="260" cy="215" r="96" fill="#ffffff" />
        {/* pie slices */}
        <path d="M260 215 L260 119 A96 96 0 0 1 343 263 Z" fill="url(#kb-teal)" />
        <path d="M260 215 L343 263 A96 96 0 0 1 196 296 Z" fill="url(#kb-turmeric)" />
        <path d="M260 215 L196 296 A96 96 0 0 1 260 119 Z" fill="url(#kb-terra)" />
        <circle cx="260" cy="215" r="40" fill="#ffffff" />
        <text
          x="260"
          y="210"
          textAnchor="middle"
          fontFamily="'Baloo Da 2', sans-serif"
          fontSize="13"
          fontWeight="700"
          fill="#0f766e"
        >
          Bhag
        </text>
        <text
          x="260"
          y="228"
          textAnchor="middle"
          fontFamily="'Hind Siliguri', sans-serif"
          fontSize="11"
          fill="#78716c"
        >
          split 3 ways
        </text>
      </g>

      {/* Two people, drawn as friendly rounded avatars holding the plate */}
      <g>
        {/* left person */}
        <g transform="translate(96 250)">
          <rect x="-34" y="40" width="68" height="78" rx="32" fill="url(#kb-teal)" />
          <circle cx="0" cy="14" r="26" fill="#5eead4" />
          <circle cx="0" cy="14" r="26" fill="none" stroke="#0f766e" strokeWidth="2" opacity={0.4} />
        </g>
        {/* right person */}
        <g transform="translate(424 250)">
          <rect x="-34" y="40" width="68" height="78" rx="32" fill="url(#kb-terra)" />
          <circle cx="0" cy="14" r="26" fill="#f9a98f" />
          <circle cx="0" cy="14" r="26" fill="none" stroke="#dc4332" strokeWidth="2" opacity={0.4} />
        </g>
      </g>

      {/* Floating expense card — top left */}
      <g transform="rotate(-8 130 110)" filter="url(#kb-shadow)">
        <rect x="70" y="78" width="120" height="64" rx="14" fill="#ffffff" />
        <rect x="84" y="94" width="40" height="40" rx="10" fill="url(#kb-turmeric)" />
        <rect x="134" y="96" width="44" height="8" rx="4" fill="#e7e5e4" />
        <rect x="134" y="112" width="32" height="8" rx="4" fill="#0f766e" opacity={0.7} />
      </g>

      {/* Floating receipt — top right */}
      <g transform="rotate(7 400 120)" filter="url(#kb-shadow)">
        <path
          d="M348 84 h84 v92 l-12 -8 -12 8 -12 -8 -12 8 -12 -8 -12 8 z"
          fill="#ffffff"
        />
        <rect x="360" y="100" width="60" height="7" rx="3.5" fill="#e7e5e4" />
        <rect x="360" y="116" width="44" height="7" rx="3.5" fill="#e7e5e4" />
        <rect x="360" y="132" width="52" height="7" rx="3.5" fill="#f59e0b" opacity={0.8} />
      </g>

      {/* Coins, bottom area */}
      <g filter="url(#kb-shadow)">
        <ellipse cx="150" cy="392" rx="34" ry="34" fill="url(#kb-turmeric)" />
        <ellipse cx="150" cy="392" rx="34" ry="34" fill="none" stroke="#d97706" strokeWidth="2" opacity={0.5} />
        <text
          x="150"
          y="400"
          textAnchor="middle"
          fontFamily="'Baloo Da 2', sans-serif"
          fontSize="22"
          fontWeight="700"
          fill="#ffffff"
        >
          ৳
        </text>
      </g>
      <g filter="url(#kb-shadow)">
        <ellipse cx="372" cy="400" rx="28" ry="28" fill="url(#kb-teal)" />
        <text
          x="372"
          y="408"
          textAnchor="middle"
          fontFamily="'Baloo Da 2', sans-serif"
          fontSize="18"
          fontWeight="700"
          fill="#ffffff"
        >
          ৳
        </text>
      </g>

      {/* A few sparkle dots for life */}
      <g fill="#f59e0b">
        <circle cx="436" cy="64" r="4" />
        <circle cx="60" cy="200" r="3" />
        <circle cx="470" cy="320" r="3.5" />
      </g>
    </svg>
  );
}
