// The path and artwork share a coordinate system so the trail meets the wing at any width.
export function Flight() {
  return <svg className="flight" aria-hidden="true" viewBox="0 0 820 160" fill="none">
    <defs>
      <linearGradient id="trail" x1="0" x2="1" y1="0" y2="0">
        <stop stopColor="currentColor" stopOpacity="0"/>
        <stop offset=".44" stopColor="currentColor" stopOpacity=".45"/>
        <stop offset="1" stopColor="currentColor" stopOpacity=".85"/>
      </linearGradient>
    </defs>
    <path d="M8 92C154 -12 220 155 338 91C420 46 340 10 327 57C312 110 446 157 564 106" stroke="url(#trail)" strokeWidth="1.9" strokeDasharray="5 8" strokeLinecap="round"/>
    <circle cx="231" cy="101" r="4" fill="currentColor" opacity=".52"/>
    <circle cx="231" cy="101" r="8" stroke="currentColor" opacity=".22"/>
    <g fill="currentColor">
      <path opacity=".45" d="M478 28q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10"/>
      <path opacity=".68" d="M717 78q1 12 11 13-10 1-11 13-1-12-11-13 10-1 11-13"/>
      <circle cx="771" cy="47" r="3" opacity=".35"/>
      <circle cx="434" cy="75" r="2.5" opacity=".48"/>
    </g>
    <image href="/navigation-plane.png" x="510" y="14" width="188" height="125"/>
  </svg>
}
