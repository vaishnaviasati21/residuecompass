import { useEffect, useRef } from 'react'

// Deterministic pseudo-random helper so each observation ID renders consistent NDVI imagery
function hashCode(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function drawNdviCanvas(canvas, seedStr, mode) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  const seed = hashCode(seedStr + mode)

  const cols = 18
  const rows = 14
  const cw = w / cols
  const ch = h / rows

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const n = Math.sin((c + 1) * 1.7 + (r + 1) * 2.3 + (seed % 97)) * 0.5 + 0.5
      const diag = Math.abs(c / cols - r / rows)
      let color = '#1F7A4A'

      if (mode === 'before') {
        if (diag < 0.16 && n > 0.35) color = '#EF4444'
        else if (diag < 0.32 && n > 0.45) color = '#F5B301'
        else if (n > 0.72) color = '#84CC16'
        else color = '#15803D'
      } else if (mode === 'after') {
        if (diag < 0.24 && n > 0.28) color = '#DC2626'
        else if (diag < 0.45 && n > 0.32) color = '#F97316'
        else if (n > 0.6) color = '#EAB308'
        else color = '#4D7C0F'
      } else if (mode === 'thermal') {
        color = n > 0.75 ? '#22C55E' : n > 0.45 ? '#14532D' : '#0B1411'
      } else {
        color = n > 0.78 ? '#93C5FD' : n > 0.5 ? '#1E3A5F' : '#0F172A'
      }

      ctx.fillStyle = color
      ctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6)
    }
  }

  // Subtle vector overlay for the lower-right SAR/vector tile
  if (mode === 'vector' || mode === 'thermal') {
    ctx.strokeStyle = mode === 'thermal' ? 'rgba(34,197,94,0.7)' : 'rgba(226,232,240,0.6)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(8, h * 0.75)
    ctx.quadraticCurveTo(w * 0.45, h * 0.3, w * 0.88, h * 0.22)
    ctx.moveTo(w * 0.2, h * 0.2)
    ctx.lineTo(w * 0.8, h * 0.82)
    ctx.stroke()
  }
}

export default function NdviTiles({ eventId = 'TR-4025' }) {
  const beforeRef = useRef(null)
  const afterRef = useRef(null)
  const thermalRef = useRef(null)
  const vectorRef = useRef(null)

  useEffect(() => {
    drawNdviCanvas(beforeRef.current, eventId, 'before')
    drawNdviCanvas(afterRef.current, eventId, 'after')
    drawNdviCanvas(thermalRef.current, eventId, 'thermal')
    drawNdviCanvas(vectorRef.current, eventId, 'vector')
  }, [eventId])

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold text-[#E6F2EA]">NDVI Crop Health Change</span>
        <span className="text-[9.5px] text-[#8FA699]">Sample imagery</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="relative rounded-[8px] overflow-hidden border border-[#1F3A2D] aspect-[4/3]">
          <canvas ref={beforeRef} width={140} height={105} className="w-full h-full block" />
          <span className="absolute bottom-1 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/60 text-white">
            Before
          </span>
        </div>
        <div className="relative rounded-[8px] overflow-hidden border border-[#1F3A2D] aspect-[4/3]">
          <canvas ref={afterRef} width={140} height={105} className="w-full h-full block" />
          <span className="absolute bottom-1 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/60 text-white">
            After
          </span>
        </div>
        <div className="relative rounded-[8px] overflow-hidden border border-[#1F3A2D] aspect-[16/10]">
          <canvas ref={thermalRef} width={140} height={88} className="w-full h-full block" />
          <span className="absolute bottom-1 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/60 text-[#86EFAC]">
            SAR Mask
          </span>
        </div>
        <div className="relative rounded-[8px] overflow-hidden border border-[#1F3A2D] aspect-[16/10]">
          <canvas ref={vectorRef} width={140} height={88} className="w-full h-full block" />
          <span className="absolute bottom-1 left-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/60 text-[#CBD5E1]">
            Wind Plume
          </span>
        </div>
      </div>
    </div>
  )
}
