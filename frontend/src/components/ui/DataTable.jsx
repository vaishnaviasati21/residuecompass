import { ArrowDown, ArrowUp } from 'lucide-react'
import { useId } from 'react'

export function DataTable({
  caption,
  columns,
  rows,
  rowKey,
  sortBy,
  sortDir,
  onSort,
  onRowClick,
  selectedKey,
}) {
  const captionId = useId()

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="overflow-auto max-h-[520px] rounded-xl border border-[#1F3A2D] bg-[#0E1A15]/90"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead className="sticky top-0 z-10 bg-[#14241D] text-[#9BB5A6] uppercase tracking-wider text-[11px]">
          <tr>
            {columns.map((col) => {
              const sortable = Boolean(col.sortKey && onSort)
              const active = sortBy === col.sortKey
              return (
                <th
                  key={col.key}
                  scope="col"
                  className="border-b border-[#1F3A2D] px-3.5 py-2.5 font-semibold whitespace-nowrap"
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.sortKey)}
                      className="inline-flex items-center gap-1 hover:text-[#E6F2EA]"
                    >
                      <span>{col.label}</span>
                      {active &&
                        (sortDir === 'desc' ? (
                          <ArrowDown className="h-3 w-3 text-[#22C55E]" />
                        ) : (
                          <ArrowUp className="h-3 w-3 text-[#22C55E]" />
                        ))}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1A2F25]">
          {rows.map((row) => {
            const key = rowKey(row)
            const isSelected = selectedKey && key === selectedKey
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-[#162920]' : ''} ${
                  isSelected ? 'bg-[#1A3326]' : ''
                }`}
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-3.5 py-2.5 text-[#DCECE2] whitespace-nowrap">
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
