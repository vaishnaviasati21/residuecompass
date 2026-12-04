import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy } from 'lucide-react'
import { RadialBar, RadialBarChart, ResponsiveContainer } from 'recharts'
import { SHOW_API_HINTS } from '../../lib/api.js'
import { useEnumLabel } from '../../lib/enums.js'

export function ApiHint({ text }) {
  if (!SHOW_API_HINTS || !text) return null
  return <span className="text-xs font-normal text-[var(--text-muted)]">({text})</span>
}

export function Accordion({ title, defaultOpen = false, children, right = null }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="glass-panel p-4 group"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
        <span>{title}</span>
        <div className="flex items-center gap-2">
          {right}
          <span className="text-xs text-[var(--text-muted)]">{open ? '▴' : '▾'}</span>
        </div>
      </summary>
      <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]/70">{children}</div>
    </details>
  )
}

export function Card({ title, hint = null, right = null, children, className = '' }) {
  return (
    <section className={`glass-panel p-4 flex flex-col gap-3 ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2 min-w-0">
            {title && (
              <h2 className="text-[17px] sm:text-[18px] font-semibold tracking-tight text-white leading-snug">
                {title}
              </h2>
            )}
            <ApiHint text={hint} />
          </div>
          {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

const KPI_ICON_TONE = {
  green: 'bg-[#163D27] border-[#22C55E]/35 text-[var(--accent-green)]',
  orange: 'bg-[#3A2013] border-[#FF8A1F]/40 text-[var(--accent-orange)]',
  amber: 'bg-[#3A2510] border-[#F5B301]/40 text-[var(--accent-amber)]',
  blue: 'bg-[#122D3D] border-[#38BDF8]/35 text-[var(--accent-blue)]',
  red: 'bg-[#3A1616] border-[#EF4444]/40 text-[var(--accent-red)]',
}

export function KpiCard({ icon: Icon, tone = 'green', value, secondaryValue = null, label, badge = null, footnote = null }) {
  return (
    <div className="glass-panel px-4 py-3.5 flex items-center gap-3.5">
      {Icon && (
        <div
          className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full border flex items-center justify-center shrink-0 ${
            KPI_ICON_TONE[tone] || KPI_ICON_TONE.green
          }`}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <div className="text-[26px] sm:text-[28px] font-extrabold tabular-nums text-white leading-tight truncate">
            {value}
          </div>
          {secondaryValue && (
            <span className="text-xs tabular-nums text-[var(--text-muted)] truncate">{secondaryValue}</span>
          )}
        </div>
        <div className="text-xs text-[var(--text-secondary)] truncate">{label}</div>
        {badge && <div className="mt-1">{badge}</div>}
        {footnote && <div className="mt-1 text-[10px] text-[var(--text-muted)] truncate">{footnote}</div>}
      </div>
    </div>
  )
}

const STAGES = ['assigned', 'baled', 'in_transit', 'delivered']

export function StageTracker({ currentStage = 'assigned', compact = false }) {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const activeIdx = Math.max(0, STAGES.indexOf(currentStage))
  return (
    <div className="w-full">
      <div className={`grid grid-cols-4 ${compact ? 'gap-2' : 'gap-3'}`}>
        {STAGES.map((stage, idx) => {
          const isDone = idx < activeIdx
          const isActive = idx === activeIdx
          return (
            <div key={stage} className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`w-full rounded-full py-1 px-2 text-xs font-bold tabular-nums border transition-all ${
                  isDone
                    ? 'bg-[#1E6B43] border-[var(--accent-green)]/60 text-white'
                    : isActive
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] border-[#4ADE80] text-[#07150D] shadow-[0_0_16px_rgba(34,197,94,0.3)]'
                      : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                {idx + 1}.
              </div>
              <div className="text-[11px] font-medium text-[var(--text-primary)] leading-tight">
                {enumLabel('stage', stage)}
              </div>
              <div
                className={`text-[10px] ${
                  isDone
                    ? 'text-[var(--accent-green-bright)]'
                    : isActive
                      ? 'text-[var(--accent-amber)] font-semibold'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                ({isDone ? t('stage.done') : isActive ? t('stage.active') : t('stage.pending')})
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function RadialGauge({ value = 0, label = 'Estimate', sublabel = '', color = '#22C55E' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  const data = [{ name: label, value: clamped, fill: color }]
  return (
    <div className="flex flex-col items-center">
      <div className="h-32 w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="78%"
            innerRadius="72%"
            outerRadius="100%"
            barSize={14}
            data={data}
            startAngle={180}
            endAngle={0}
          >
            <RadialBar background={{ fill: '#1A2E25' }} dataKey="value" cornerRadius={8} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-x-0 bottom-2 flex flex-col items-center">
          <span className="text-2xl font-extrabold tabular-nums text-white">{clamped}%</span>
          <span className="text-[11px] text-[var(--text-secondary)]">{label}</span>
        </div>
      </div>
      {sublabel && <p className="mt-1 text-[10px] text-[var(--text-muted)] text-center leading-snug">{sublabel}</p>}
    </div>
  )
}

export function SliderField({ id, label, value, min, max, step, prefix = '', unit = '', onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-[var(--text-secondary)]">
          {label}:{' '}
          <span className="font-bold tabular-nums text-white">
            {prefix}
            {value}
            {unit}
          </span>
        </label>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#22C55E]"
      />
      <div className="flex justify-between text-[10px] text-[#637D6F] tabular-nums">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

export function JsonPanel({ data, title }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const text = JSON.stringify(data, null, 2)

  const handleCopy = () => {
    navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[#070E0B] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
        <span className="font-semibold">{title || t('common.apiResponse')}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-[var(--accent-green)]" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? t('common.copied') : t('common.copy')}</span>
        </button>
      </div>
      <pre className="p-3 text-[11px] leading-relaxed text-[#A7D7BA] overflow-x-auto max-h-64 font-mono">{text}</pre>
    </div>
  )
}
