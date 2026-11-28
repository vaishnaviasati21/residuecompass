import Icon from './Icon.jsx'

export default function Logo({ compact = false, light = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''} ${light ? 'brand-light' : ''}`}>
      <span className="brand-mark"><Icon name="compass" size={compact ? 24 : 28} /></span>
      {!compact && <span><strong>Residue Compass</strong><small>Exchange</small></span>}
    </div>
  )
}
