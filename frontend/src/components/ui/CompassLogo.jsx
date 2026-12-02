export default function CompassLogo({ size = 36, variant = 'light' }) {
  const isDark = variant === 'dark'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="20"
        fill={isDark ? '#14241D' : '#EDF4EE'}
        stroke={isDark ? '#22C55E' : '#1F7A4A'}
        strokeWidth="2.5"
      />
      <circle
        cx="24"
        cy="24"
        r="15.5"
        stroke={isDark ? 'rgba(34,197,94,0.35)' : 'rgba(31,122,74,0.28)'}
        strokeWidth="1"
      />
      {/* Leaf + compass needle */}
      <path
        d="M31 15L26 26L15 31L20 20L31 15Z"
        fill={isDark ? '#22C55E' : '#1F7A4A'}
      />
      <path
        d="M31 15L26 26L20 20L31 15Z"
        fill={isDark ? '#4ADE80' : '#2D9A61'}
      />
      <circle cx="24" cy="24" r="2.2" fill={isDark ? '#0B1411' : '#FFFFFF'} />
    </svg>
  )
}
