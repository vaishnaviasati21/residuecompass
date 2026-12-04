export function SunehriLogo({ size = 36, showWordmark = true, darkText = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sunehriGold" x1="8" y1="6" x2="36" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5B301" />
            <stop offset="100%" stopColor="#D98A00" />
          </linearGradient>
          <linearGradient id="sunehriLeaf" x1="12" y1="22" x2="38" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#166534" />
          </linearGradient>
        </defs>
        <path
          d="M34 9C24 6 14 11 14 19C14 26 24 26 29 29C32 31 32 36 27 39C20 42 13 38 11 33"
          stroke="url(#sunehriGold)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M28 8C33 10 36 14 35 19C30 18 26 14 28 8Z"
          fill="url(#sunehriGold)"
        />
        <path
          d="M15 28C22 25 32 28 36 36C28 40 19 37 15 28Z"
          fill="url(#sunehriLeaf)"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-extrabold tracking-tight leading-none ${
            darkText ? 'text-[#12301F]' : 'text-[#E6F2EA]'
          }`}
          style={{ fontSize: Math.round(size * 0.56) }}
        >
          SUNEHRI
        </span>
      )}
    </div>
  )
}
