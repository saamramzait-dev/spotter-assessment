/**
 * A semi-truck from above, facing north. The map turns it along the road.
 * Decorative: the slider announces the time and the clock tells how far the drive is.
 */
export function TruckPin() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 30 66"
      className="pointer-events-none h-[53px] w-6 drop-shadow-[0_0_4px_rgb(0_0_0/0.55)]"
    >
      <g className="stroke-background" strokeWidth="2.5" strokeLinejoin="round">
        {/* Coupling, trailer and cab, back to front */}
        <rect x="11" y="18" width="8" height="8" className="fill-foreground" />
        <rect x="5" y="23" width="20" height="41" rx="2.5" className="fill-foreground" />
        <path
          d="M6 20V8.5Q6 2 12 2h6q6 0 6 6.5V20q0 1.5-1.5 1.5h-15Q6 21.5 6 20Z"
          className="fill-brand"
        />
      </g>
      {/* Mirrors */}
      <path d="M2.5 9.5h3M24.5 9.5h3" className="stroke-foreground" strokeWidth="2.2" strokeLinecap="round" />
      {/* Windscreen and roof */}
      <path d="M8.2 9.2Q15 5.6 21.8 9.2L20.6 13Q15 10.8 9.4 13Z" fill="#0b2a35" />
      <rect x="9.5" y="14.5" width="11" height="5" rx="1.5" fill="#fff" opacity="0.28" />
      {/* Headlights */}
      <path d="M9 4.4h2.4M18.6 4.4H21" stroke="#ffe7a3" strokeWidth="1.8" strokeLinecap="round" />
      {/* Trailer roof */}
      <path
        d="M8 30h14M8 36.5h14M8 43h14M8 49.5h14M8 56h14"
        className="stroke-background"
        strokeWidth="1.2"
        opacity="0.35"
      />
    </svg>
  )
}
