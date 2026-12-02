import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'

const MONTH_COLORS = {
  highlight: '#D99A00',
  warn: '#EA580C',
  normal: '#1F7A4A',
}

export default function HarvestTimelineChart({ data = [] }) {
  return (
    <div className="h-[195px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -24, bottom: 0 }} barCategoryGap="22%">
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10, fill: '#5B6B61' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#5B6B61' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(31,122,74,0.06)' }}
            contentStyle={{
              background: '#FFFFFF',
              border: '1px solid #E3EAE0',
              borderRadius: '8px',
              fontSize: '11px',
              color: '#16231C',
            }}
          />
          <Bar dataKey="ready" stackId="a" radius={[0, 0, 0, 0]}>
            {data.map((entry) => (
              <Cell key={`r-${entry.label}`} fill="#1F7A4A" />
            ))}
          </Bar>
          <Bar dataKey="peak" stackId="a" radius={[4, 4, 0, 0]}>
            {data.map((entry) => (
              <Cell
                key={`p-${entry.label}`}
                fill={entry.urgent ? MONTH_COLORS.warn : MONTH_COLORS.highlight}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
