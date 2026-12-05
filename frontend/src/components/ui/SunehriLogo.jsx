const EMBLEM_GOLD = '#ACA077'

export function SunehriLogo({
  size = 38,
  compact = false,
  showTagline = true,
  className = '',
}) {
  if (compact) {
    return (
      <div
        title="SUNEHRI — GOLDEN HARVEST CLEAR SKIES"
        className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      >
        <img
          src="/sunehri-emblem.png"
          alt="SUNEHRI"
          style={{ height: size, width: 'auto' }}
          className="object-contain block"
        />
        <span
          style={{ color: EMBLEM_GOLD }}
          className="mt-0.5 text-[7px] font-medium tracking-[0.14em] uppercase leading-none"
        >
          SUNEHRI
        </span>
      </div>
    )
  }

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <div className="inline-flex items-center gap-2.5">
        <img
          src="/sunehri-emblem.png"
          alt="SUNEHRI"
          style={{ height: size, width: 'auto' }}
          className="object-contain block shrink-0"
        />
        <span
          style={{
            color: EMBLEM_GOLD,
            fontSize: Math.round(size * 0.62),
          }}
          className="font-normal tracking-[0.22em] uppercase leading-none"
        >
          SUNEHRI
        </span>
      </div>
      {showTagline && (
        <span
          style={{ color: EMBLEM_GOLD }}
          className="mt-1.5 text-[9.5px] font-medium tracking-[0.16em] uppercase leading-tight text-center"
        >
          GOLDEN HARVEST CLEAR SKIES
        </span>
      )}
    </div>
  )
}
