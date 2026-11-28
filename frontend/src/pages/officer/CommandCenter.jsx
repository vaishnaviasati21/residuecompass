import { useEffect, useMemo, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import { apiList, USE_MOCK } from '../../lib/api.js'
import { mockMatches, mockBurnEvents } from '../../lib/mock.js'
import { formatDate, inr, tonnes, rupees } from '../../lib/format.js'

function ConfidenceTag({ value }) {
  const text = value?.toUpperCase() || 'MEDIUM'
  return <span className={`confidence confidence-${text.toLowerCase()}`}><span className="signal" aria-hidden="true"><i></i><i></i><i></i></span>{text}</span>
}

function DistrictMap({ villages, selected, onSelect, burnEvents }) {
  const points = [
    { x: 24, y: 35, type: 'buyer' }, { x: 74, y: 27, type: 'buyer' }, { x: 82, y: 62, type: 'buyer' },
  ]
  return (
    <div className="district-map" role="img" aria-label="District map with villages and burn alerts">
      <div className="map-grid"></div>
      <svg className="district-shape" viewBox="0 0 600 420" preserveAspectRatio="none" aria-hidden="true">
        <path d="M78 66C180 22 352 38 492 94c76 30 70 112 28 168-53 70-126 92-232 94-98 2-170-29-194-91C100 212 17 142 78 66z" />
        <path className="map-road" d="M70 294C176 250 237 232 323 194c62-27 106-74 176-98" />
        <path className="map-road" d="M158 82c32 76 88 132 145 250" />
      </svg>
      {villages.map((v, i) => {
        const positions = [{ left: '38%', top: '58%' }, { left: '62%', top: '42%' }, { left: '69%', top: '69%' }]
        const pos = positions[i] || { left: `${35 + i * 9}%`, top: `${40 + i * 7}%` }
        const size = 30 + (v.expected_straw_tonnes / 30)
        return (
          <button key={v.village_id} className={`village-marker status-${v.harvest_status.toLowerCase()} ${selected?.village_id === v.village_id ? 'selected' : ''}`} style={{ ...pos, width: size, height: size }} onClick={() => onSelect(v)} aria-label={`${v.village_name}, ${v.expected_straw_tonnes} tonnes straw`}>
            <span></span>
          </button>
        )
      })}
      {burnEvents.map((e, i) => (
        <button key={e.event_id} className={`burn-marker burn-${e.confidence.toLowerCase()}`} style={{ left: i ? '54%' : '44%', top: i ? '70%' : '50%' }} aria-label={`${e.confidence} burn alert`}>
          <Icon name="flame" size={13} />
        </button>
      ))}
      {points.map((p, i) => <span key={i} className="buyer-marker" style={{ left: `${p.x}%`, top: `${p.y}%` }}><Icon name="leaf" size={13} /></span>)}
      <div className="map-scale">20 km</div>
      <div className="map-legend"><span><i className="legend-ready"></i>Ready soon</span><span><i className="legend-grow"></i>Growing</span><span><i className="legend-harvest"></i>Harvested</span></div>
    </div>
  )
}

function Skeleton() {
  return <div className="skeleton" style={{ height: 96 }}></div>
}

export default function CommandCenter() {
  const [villages, setVillages] = useState([])
  const [matches, setMatches] = useState([])
  const [burnEvents, setBurnEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [district, setDistrict] = useState('')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([apiList('villages', district), apiList('matches'), apiList('burn')])
      .then(([v, m, b]) => { if (active) { setVillages(v); setMatches(m); setBurnEvents(b); setSelected(v[0] || null) } })
      .catch(err => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [district])

  const totalStraw = villages.reduce((sum, v) => sum + v.expected_straw_tonnes, 0)
  const matchedTonnes = matches.filter(m => m.status !== 'CANCELLED').reduce((sum, m) => sum + m.tonnes, 0)
  const attention = villages.filter(v => v.harvest_status === 'READY_SOON' || v.confidence === 'LOW').length
  const priority = useMemo(() => [...villages].sort((a, b) => {
    const rank = v => (v.harvest_status === 'READY_SOON' ? 0 : v.harvest_status === 'HARVESTED' ? 1 : 2)
    return rank(a) - rank(b) || b.expected_straw_tonnes - a.expected_straw_tonnes
  }), [villages])
  const selectedMatch = selected ? matches.find(m => m.village_id === selected.village_id) : null

  if (error) return <div className="error-state"><h2>Could not load command data</h2><p>{error}</p><button className="secondary-button" onClick={() => window.location.reload()}>Try again</button></div>

  return (
    <div className="command-page">
      <div className="page-heading">
        <div><span className="eyebrow">Officer overview</span><h1>Command Center</h1></div>
        <div className="heading-actions">
          {USE_MOCK && <span className="sample-badge">Sample data</span>}
          <button className="secondary-button" onClick={() => setDistrict(district ? '' : 'Sangrur')}>{district || 'All districts'} <span>⌄</span></button>
        </div>
      </div>

      {loading ? (
        <div className="kpi-grid"><Skeleton /><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
      ) : (
        <section className="kpi-grid" aria-label="Key indicators">
          <article className="kpi-card kpi-primary"><span className="kpi-icon"><Icon name="village" /></span><div><small>Villages monitored</small><strong>{inr(villages.length)}</strong><em>Across 2 pilot districts</em></div></article>
          <article className="kpi-card"><small>Expected straw</small><strong>{tonnes(totalStraw)}</strong><em className="good">Estimate</em></article>
          <article className="kpi-card"><small>Tonnes matched</small><strong>{tonnes(matchedTonnes)}</strong><em>{matches.length} active matches</em></article>
          <article className="kpi-card"><small>Burn alerts</small><strong>{inr(burnEvents.length)}</strong><em className="risk">Need review</em></article>
          <article className="kpi-card kpi-attention"><small>Needs attention today</small><strong>{inr(attention)}</strong><em>High priority</em></article>
        </section>
      )}

      <section className="command-grid">
        <article className="card map-card">
          <header className="card-header"><div><span className="eyebrow">Live intelligence</span><h2>District overview</h2></div><span className="live-label"><i></i> Updated today</span></header>
          {loading ? <div className="skeleton map-skeleton"></div> : <DistrictMap villages={villages} selected={selected} onSelect={setSelected} burnEvents={burnEvents} />}
        </article>

        {selected && (
          <aside className="inspection-panel" aria-label="Village inspection">
            <div className="inspection-top"><span className="eyebrow">Village inspection</span><span className="status-dot"></span></div>
            <h2>{selected.village_name}</h2>
            <p className="muted">{selected.district} district <span>•</span> {selected.village_id}</p>
            <div className="inspection-alert"><Icon name="leaf" /><div><strong>{formatDate(selected.expected_harvest_date)}</strong><span>Expected harvest</span></div></div>
            <div className="inspection-stats">
              <div><small>Straw estimate</small><strong>{tonnes(selected.expected_straw_tonnes)}</strong><span>{tonnes(selected.expected_straw_tonnes - 40)}–{tonnes(selected.expected_straw_tonnes + 62)} range</span></div>
              <div><small>Match status</small><strong>{selectedMatch?.status || 'Proposed'}</strong><span>{selectedMatch ? `${selectedMatch.buyer.name}` : 'Buyer search ready'}</span></div>
            </div>
            <div className="confidence-row"><span>Confidence</span><ConfidenceTag value={selected.confidence} /></div>
            <p className="confidence-copy">{selected.confidence === 'HIGH' ? 'Strong satellite and harvest signals.' : selected.confidence === 'MEDIUM' ? 'Harvest timing needs one field check.' : 'More crop-health observations are needed.'}</p>
            <button className="primary-button full-button" onClick={() => window.location.hash = `#/officer/intelligence/${selected.village_id}`}>View intelligence <Icon name="arrow" /></button>
          </aside>
        )}
      </section>

      <section className="bottom-grid">
        <article className="card timeline-card">
          <header className="card-header"><div><span className="eyebrow">Next 30 days</span><h2>Harvest Timeline</h2></div><span className="sample-badge">Estimate</span></header>
          <div className="harvest-chart" aria-label="Harvest timeline by village">
            {priority.map((v, i) => (
              <div className="timeline-row" key={v.village_id}>
                <span>{v.village_name}</span>
                <div className="timeline-track"><i style={{ width: `${45 + i * 18}%`, marginLeft: `${i * 12}%` }}></i></div>
                <strong>{formatDate(v.expected_harvest_date)}</strong>
              </div>
            ))}
          </div>
        </article>
        <article className="card priority-card">
          <header className="card-header"><div><span className="eyebrow">Today</span><h2>Priority Villages</h2></div><button className="text-button">View all</button></header>
          {loading ? <Skeleton /> : (
            <div className="priority-table" role="table" aria-label="Priority villages">
              <div className="table-row table-head" role="row"><span>Village</span><span>Harvest</span><span>Straw</span><span>Status</span></div>
              {priority.map(v => (
                <button className="table-row" role="row" key={v.village_id} onClick={() => setSelected(v)}>
                  <span><strong>{v.village_name}</strong><small>{v.district}</small></span>
                  <span>{formatDate(v.expected_harvest_date)}</span>
                  <span className="tabular">{tonnes(v.expected_straw_tonnes)}</span>
                  <span><ConfidenceTag value={v.confidence} /></span>
                </button>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  )
}
