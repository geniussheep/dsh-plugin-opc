import React, { useEffect, useMemo, useState } from 'react'
import { LoadingState } from '../LoadingState.tsx'

interface ParsedSheet {
  name: string
  rows: string[][]
}

export function SpreadsheetViewer({
  previewUrl,
  onFallback,
}: {
  previewUrl: string
  onFallback: (reason: string) => void
}) {
  const [sheets, setSheets] = useState<ParsedSheet[]>([])
  const [activeSheet, setActiveSheet] = useState(0)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch(previewUrl)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.arrayBuffer()
      })
      .then(async buf => {
        const XLSX = await import('xlsx')
        if (cancelled) return
        const wb = XLSX.read(buf, { type: 'array' })
        const parsed: ParsedSheet[] = wb.SheetNames.map(name => {
          const ws = wb.Sheets[name]
          const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' })
          return {
            name,
            rows: matrix.map(row => (Array.isArray(row) ? row.map(cell => String(cell ?? '')) : [])),
          }
        })
        setSheets(parsed)
        setActiveSheet(0)
        setLoading(false)
      })
      .catch(err => {
        if (!cancelled) onFallback(err instanceof Error ? err.message : String(err))
      })
    return () => { cancelled = true }
  }, [previewUrl, onFallback])

  const current = sheets[activeSheet]
  const headers = current?.rows[0] ?? []
  const bodyRows = useMemo(() => {
    if (!current) return []
    const rows = current.rows.slice(1)
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(r => r.some(cell => cell.toLowerCase().includes(needle)))
  }, [current, query])

  if (loading) {
    return <LoadingState message="正在解析表格…" />
  }

  return (
    <div className="kb-subviewer">
      <div className="kb-subtoolbar">
        <div className="kb-subtoolbar-group kb-sheet-tabs">
          {sheets.map((s, idx) => (
            <button
              key={s.name}
              type="button"
              className={`btn-sm ${idx === activeSheet ? 'kb-btn-active' : ''}`}
              onClick={() => { setActiveSheet(idx); setQuery('') }}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="kb-subtoolbar-group">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="筛选当前工作表…"
            className="kb-filter-input"
          />
          <span className="kb-mono-readout">{bodyRows.length} 行</span>
        </div>
      </div>
      <div className="kb-table-scroll">
        <table className="kb-grid-table">
          <thead>
            <tr>
              <th className="kb-row-num">#</th>
              {headers.map((h, i) => <th key={i}>{h || `列 ${i + 1}`}</th>)}
            </tr>
          </thead>
          <tbody>
            {bodyRows.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, headers.length + 1)} className="kb-empty-cell">无匹配数据</td>
              </tr>
            ) : bodyRows.slice(0, 1000).map((row, rIdx) => (
              <tr key={rIdx}>
                <td className="kb-row-num">{rIdx + 1}</td>
                {headers.map((_, cIdx) => <td key={cIdx}>{row[cIdx] ?? ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
