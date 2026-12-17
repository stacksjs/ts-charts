import { scaleLinear } from '@ts-charts/scale'
import { area, curveLinear, curveMonotoneX, line } from '@ts-charts/shape'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

export interface SparklineOptions {
  values: readonly number[]
  width?: number
  height?: number
  color?: string
  fill?: boolean
  fillOpacity?: number
  strokeWidth?: number
  showLastDot?: boolean
  idPrefix?: string
  title?: string
}

/**
 * Render an inline SSR-safe SVG sparkline suitable for dense resource tables
 * and KPI tiles. Uses `currentColor` or CSS custom properties cleanly.
 */
export function renderSparklineSvg(options: SparklineOptions): string {
  const width = options.width ?? 120
  const height = options.height ?? 32
  const color = options.color ?? 'var(--stx-accent, #d97706)'
  const strokeWidth = options.strokeWidth ?? 1.75
  const values = options.values
  const title = escapeXml(options.title ?? 'Sparkline')

  if (values.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}"></svg>`
  }

  const pad = 3
  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  const span = maxVal - minVal || 1
  const x = scaleLinear().domain([0, Math.max(1, values.length - 1)]).range([pad, width - pad])
  const y = scaleLinear().domain([minVal - span * 0.08, maxVal + span * 0.08]).range([height - pad, pad])

  const pts = values.map((v, i) => [i, v] as [number, number])
  const lineGen = line<[number, number]>()
    .x(d => round(x(d[0])))
    .y(d => round(y(d[1])))
    .curve(curveMonotoneX)
  const areaGen = area<[number, number]>()
    .x(d => round(x(d[0])))
    .y0(height - pad)
    .y1(d => round(y(d[1])))
    .curve(curveMonotoneX)

  const linePath = lineGen(pts) ?? ''
  const areaPath = areaGen(pts) ?? ''
  const gradId = `${options.idPrefix ?? 'sp'}-grad-${Math.abs(Math.round(minVal * 17 + maxVal * 31 + values.length * 13))}`
  const fillOpacity = options.fillOpacity ?? 0.22
  const last = pts[pts.length - 1]!

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;overflow:visible">`
    + `<title>${title}</title>`
    + (options.fill !== false
      ? `<defs><linearGradient id="${escapeXml(gradId)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${escapeXml(color)}" stop-opacity="${fillOpacity}"/><stop offset="100%" stop-color="${escapeXml(color)}" stop-opacity="0"/></linearGradient></defs><path d="${areaPath}" fill="url(#${escapeXml(gradId)})"/>`
      : '')
    + `<path d="${linePath}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`
    + (options.showLastDot !== false
      ? `<circle cx="${round(x(last[0]))}" cy="${round(y(last[1]))}" r="2.5" fill="${escapeXml(color)}"/>`
      : '')
    + `</svg>`
}

export interface TimeSeriesItem {
  id: string
  label: string
  color: string
  points: ReadonlyArray<{ x: number, y: number, label?: string }>
  fill?: boolean
  dashed?: boolean
}

export interface TimeSeriesChartOptions {
  series: readonly TimeSeriesItem[]
  width?: number
  height?: number
  yDomain?: readonly [number, number]
  yTicks?: number
  yFormat?: (value: number) => string
  xFormat?: (value: number) => string
  threshold?: { value: number, label?: string, color?: string }
  curve?: 'monotone' | 'linear'
  title?: string
  idPrefix?: string
}

/**
 * Multi-series telemetry chart rendered to crisp, theme-aware SVG with axes,
 * gridlines, optional alarm threshold line, and hover data attributes.
 */
export function renderTimeSeriesSvg(options: TimeSeriesChartOptions): string {
  const width = options.width ?? 760
  const height = options.height ?? 260
  const pad = { top: 18, right: 20, bottom: 32, left: 52 }
  const innerW = Math.max(40, width - pad.left - pad.right)
  const innerH = Math.max(40, height - pad.top - pad.bottom)
  const yFormat = options.yFormat ?? (v => `${round(v)}`)
  const xFormat = options.xFormat ?? (v => String(Math.round(v)))
  const title = escapeXml(options.title ?? 'Telemetry Time Series')

  const allPoints = options.series.flatMap(s => s.points)
  if (allPoints.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}"></svg>`
  }

  const xMin = Math.min(...allPoints.map(p => p.x))
  const xMax = Math.max(...allPoints.map(p => p.x))
  const yMin = options.yDomain ? options.yDomain[0] : Math.min(0, ...allPoints.map(p => p.y))
  const yMax = options.yDomain
    ? options.yDomain[1]
    : Math.max(1, ...allPoints.map(p => p.y), options.threshold?.value ?? 0) * 1.1

  const x = scaleLinear().domain([xMin, xMax === xMin ? xMin + 1 : xMax]).range([pad.left, pad.left + innerW])
  const y = scaleLinear().domain([yMin, yMax === yMin ? yMin + 1 : yMax]).range([pad.top + innerH, pad.top])
  const curveFn = options.curve === 'linear' ? curveLinear : curveMonotoneX

  const tickCount = options.yTicks ?? 4
  const yGrid: string[] = []
  for (let i = 0; i <= tickCount; i++) {
    const val = yMin + ((yMax - yMin) * i) / tickCount
    const py = round(y(val))
    yGrid.push(
      `<line x1="${pad.left}" x2="${pad.left + innerW}" y1="${py}" y2="${py}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3 4"/>`
      + `<text x="${pad.left - 8}" y="${py + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity="0.58" style="font-variant-numeric:tabular-nums">${escapeXml(yFormat(val))}</text>`,
    )
  }

  const xLabels: string[] = []
  const xTickCount = 4
  for (let i = 0; i <= xTickCount; i++) {
    const val = xMin + ((xMax - xMin) * i) / xTickCount
    const px = round(x(val))
    xLabels.push(
      `<text x="${px}" y="${height - 10}" text-anchor="${i === 0 ? 'start' : i === xTickCount ? 'end' : 'middle'}" font-size="11" fill="currentColor" fill-opacity="0.55" style="font-variant-numeric:tabular-nums">${escapeXml(xFormat(val))}</text>`,
    )
  }

  const defs: string[] = []
  const layers: string[] = []
  const prefix = options.idPrefix ?? 'ts'

  for (const s of options.series) {
    if (s.points.length === 0) continue
    const gradId = `${prefix}-${s.id.replace(/[^a-zA-Z0-9_-]/g, '')}`
    const lineGen = line<{ x: number, y: number }>().x(d => round(x(d.x))).y(d => round(y(d.y))).curve(curveFn)
    const areaGen = area<{ x: number, y: number }>().x(d => round(x(d.x))).y0(pad.top + innerH).y1(d => round(y(d.y))).curve(curveFn)
    const dLine = lineGen(s.points as Array<{ x: number, y: number }>) ?? ''
    if (s.fill !== false) {
      defs.push(`<linearGradient id="${escapeXml(gradId)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${escapeXml(s.color)}" stop-opacity="0.22"/><stop offset="100%" stop-color="${escapeXml(s.color)}" stop-opacity="0.01"/></linearGradient>`)
      layers.push(`<path d="${areaGen(s.points as Array<{ x: number, y: number }>) ?? ''}" fill="url(#${escapeXml(gradId)})"/>`)
    }
    layers.push(
      `<path data-series="${escapeXml(s.id)}" d="${dLine}" fill="none" stroke="${escapeXml(s.color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${s.dashed ? ' stroke-dasharray="5 4"' : ''}/>`,
    )
  }

  let thresholdSvg = ''
  if (options.threshold) {
    const ty = round(y(options.threshold.value))
    const tc = options.threshold.color ?? '#ef4444'
    thresholdSvg = `<line x1="${pad.left}" x2="${pad.left + innerW}" y1="${ty}" y2="${ty}" stroke="${escapeXml(tc)}" stroke-width="1.25" stroke-dasharray="4 4"/>`
      + (options.threshold.label
        ? `<text x="${pad.left + innerW - 4}" y="${ty - 5}" text-anchor="end" font-size="10.5" font-weight="600" fill="${escapeXml(tc)}">${escapeXml(options.threshold.label)}</text>`
        : '')
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;width:100%;height:auto;overflow:visible">`
    + `<title>${title}</title>`
    + (defs.length ? `<defs>${defs.join('')}</defs>` : '')
    + yGrid.join('')
    + layers.join('')
    + thresholdSvg
    + xLabels.join('')
    + `</svg>`
}

export interface StackedBarSegment {
  key: string
  label: string
  value: number
  color: string
}

export interface StackedBarBucket {
  label: string
  segments: readonly StackedBarSegment[]
}

export interface StackedBarChartOptions {
  buckets: readonly StackedBarBucket[]
  width?: number
  height?: number
  yFormat?: (value: number) => string
  title?: string
}

/**
 * Stacked column chart for daily/monthly multi-cloud spend or media format breakdowns.
 */
export function renderStackedBarSvg(options: StackedBarChartOptions): string {
  const width = options.width ?? 720
  const height = options.height ?? 240
  const pad = { top: 16, right: 16, bottom: 32, left: 56 }
  const innerW = Math.max(40, width - pad.left - pad.right)
  const innerH = Math.max(40, height - pad.top - pad.bottom)
  const yFormat = options.yFormat ?? (v => `$${Math.round(v)}`)
  const title = escapeXml(options.title ?? 'Stacked Bar Chart')

  const totals = options.buckets.map(b => b.segments.reduce((s, seg) => s + Math.max(0, seg.value), 0))
  const maxVal = Math.max(1, ...totals) * 1.12
  const y = scaleLinear().domain([0, maxVal]).range([pad.top + innerH, pad.top])

  const grid: string[] = []
  for (let i = 0; i <= 4; i++) {
    const val = (maxVal * i) / 4
    const py = round(y(val))
    grid.push(
      `<line x1="${pad.left}" x2="${pad.left + innerW}" y1="${py}" y2="${py}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3 4"/>`
      + `<text x="${pad.left - 8}" y="${py + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity="0.58" style="font-variant-numeric:tabular-nums">${escapeXml(yFormat(val))}</text>`,
    )
  }

  const slotW = innerW / Math.max(1, options.buckets.length)
  const barW = Math.max(4, Math.min(36, slotW * 0.62))
  const bars: string[] = []
  const labels: string[] = []
  const labelEvery = Math.max(1, Math.ceil(options.buckets.length / 8))

  options.buckets.forEach((bucket, idx) => {
    const cx = pad.left + slotW * idx + (slotW - barW) / 2
    let acc = 0
    for (const seg of bucket.segments) {
      if (seg.value <= 0) continue
      const yTop = round(y(acc + seg.value))
      const yBottom = round(y(acc))
      const h = Math.max(1, round(yBottom - yTop))
      bars.push(
        `<rect x="${round(cx)}" y="${yTop}" width="${round(barW)}" height="${h}" rx="2" fill="${escapeXml(seg.color)}" data-bucket="${escapeXml(bucket.label)}" data-series="${escapeXml(seg.key)}" data-value="${seg.value}"><title>${escapeXml(`${bucket.label} · ${seg.label}: ${yFormat(seg.value)}`)}</title></rect>`,
      )
      acc += seg.value
    }
    if (idx % labelEvery === 0 || idx === options.buckets.length - 1) {
      labels.push(
        `<text x="${round(cx + barW / 2)}" y="${height - 10}" text-anchor="middle" font-size="10.5" fill="currentColor" fill-opacity="0.58">${escapeXml(bucket.label)}</text>`,
      )
    }
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;width:100%;height:auto">`
    + `<title>${title}</title>`
    + grid.join('')
    + bars.join('')
    + labels.join('')
    + `</svg>`
}

export interface TreemapItem {
  id: string
  label: string
  sublabel?: string
  value: number
  color: string
}

export interface TreemapOptions {
  items: readonly TreemapItem[]
  width?: number
  height?: number
  gap?: number
  valueFormat?: (value: number) => string
  title?: string
}

/**
 * Partitioned treemap rendered to SVG for Cloud Spend breakdowns and Bucket Storage space maps.
 */
export function renderTreemapSvg(options: TreemapOptions): string {
  const width = options.width ?? 720
  const height = options.height ?? 260
  const gap = options.gap ?? 4
  const valueFormat = options.valueFormat ?? (v => String(Math.round(v)))
  const title = escapeXml(options.title ?? 'Treemap')

  const sorted = [...options.items].filter(i => i.value > 0).sort((a, b) => b.value - a.value)
  if (sorted.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}"></svg>`
  }

  interface Rect { x: number, y: number, w: number, h: number, item: TreemapItem }
  const rects: Rect[] = []

  function layout(items: TreemapItem[], x: number, y: number, w: number, h: number): void {
    if (items.length === 0 || w <= 0 || h <= 0) return
    if (items.length === 1) {
      rects.push({ x, y, w, h, item: items[0]! })
      return
    }
    const total = items.reduce((s, it) => s + it.value, 0)
    let half = 0
    let split = 1
    for (let i = 0; i < items.length - 1; i++) {
      half += items[i]!.value
      split = i + 1
      if (half >= total / 2) break
    }
    const leftItems = items.slice(0, split)
    const rightItems = items.slice(split)
    const ratio = half / total
    if (w >= h) {
      const lw = w * ratio
      layout(leftItems, x, y, lw, h)
      layout(rightItems, x + lw, y, w - lw, h)
    }
    else {
      const lh = h * ratio
      layout(leftItems, x, y, w, lh)
      layout(rightItems, x, y + lh, w, h - lh)
    }
  }

  layout(sorted, 0, 0, width, height)

  const cells = rects.map((r) => {
    const rx = round(r.x + gap / 2)
    const ry = round(r.y + gap / 2)
    const rw = Math.max(2, round(r.w - gap))
    const rh = Math.max(2, round(r.h - gap))
    const showText = rw >= 68 && rh >= 38
    const showSub = rw >= 90 && rh >= 56
    return `<g data-treemap-id="${escapeXml(r.item.id)}">`
      + `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="6" fill="${escapeXml(r.item.color)}" fill-opacity="0.88"><title>${escapeXml(`${r.item.label}: ${valueFormat(r.item.value)}`)}</title></rect>`
      + (showText
        ? `<text x="${round(rx + 10)}" y="${round(ry + 20)}" font-size="12" font-weight="600" fill="#ffffff">${escapeXml(r.item.label)}</text>`
          + `<text x="${round(rx + 10)}" y="${round(ry + 36)}" font-size="11" fill="#ffffff" fill-opacity="0.85" style="font-variant-numeric:tabular-nums">${escapeXml(valueFormat(r.item.value))}</text>`
        : '')
      + (showSub && r.item.sublabel
        ? `<text x="${round(rx + 10)}" y="${round(ry + 52)}" font-size="10" fill="#ffffff" fill-opacity="0.72">${escapeXml(r.item.sublabel)}</text>`
        : '')
      + `</g>`
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;width:100%;height:auto">`
    + `<title>${title}</title>`
    + cells.join('')
    + `</svg>`
}

export interface SankeyFlowNode {
  id: string
  label: string
  column: number
  color: string
}

export interface SankeyFlowLink {
  source: string
  target: string
  value: number
  color?: string
}

export interface SankeyFlowOptions {
  nodes: readonly SankeyFlowNode[]
  links: readonly SankeyFlowLink[]
  width?: number
  height?: number
  valueFormat?: (value: number) => string
  title?: string
}

/**
 * Multi-column Sankey flow diagram rendered to SVG for Cloud Spend flows
 * (Total -> Cloud -> Service) and CDN Transform flows (Origin -> Format -> Savings).
 */
export function renderSankeyFlowSvg(options: SankeyFlowOptions): string {
  const width = options.width ?? 760
  const height = options.height ?? 280
  const padX = 12
  const padY = 18
  const nodeW = 14
  const nodeGap = 14
  const valueFormat = options.valueFormat ?? (v => String(Math.round(v)))
  const title = escapeXml(options.title ?? 'Flow Diagram')

  const maxCol = Math.max(0, ...options.nodes.map(n => n.column))
  const colSpan = maxCol > 0 ? (width - padX * 2 - nodeW) / maxCol : 0

  const nodeTotals = new Map<string, number>()
  for (const n of options.nodes) {
    const outSum = options.links.filter(l => l.source === n.id).reduce((s, l) => s + l.value, 0)
    const inSum = options.links.filter(l => l.target === n.id).reduce((s, l) => s + l.value, 0)
    nodeTotals.set(n.id, Math.max(outSum, inSum, 1))
  }

  const layoutMap = new Map<string, { x: number, y: number, h: number, node: SankeyFlowNode, total: number, outOffset: number, inOffset: number }>()
  for (let col = 0; col <= maxCol; col++) {
    const colNodes = options.nodes.filter(n => n.column === col)
    const colTotal = colNodes.reduce((s, n) => s + (nodeTotals.get(n.id) ?? 1), 0)
    const availH = Math.max(40, height - padY * 2 - nodeGap * Math.max(0, colNodes.length - 1))
    let cy = padY
    for (const n of colNodes) {
      const total = nodeTotals.get(n.id) ?? 1
      const h = Math.max(10, (total / Math.max(1, colTotal)) * availH)
      layoutMap.set(n.id, { x: padX + col * colSpan, y: cy, h, node: n, total, outOffset: 0, inOffset: 0 })
      cy += h + nodeGap
    }
  }

  const linkPaths: string[] = []
  for (const link of options.links) {
    if (link.value <= 0) continue
    const src = layoutMap.get(link.source)
    const dst = layoutMap.get(link.target)
    if (!src || !dst) continue
    const sh = Math.max(2, (link.value / src.total) * src.h)
    const dh = Math.max(2, (link.value / dst.total) * dst.h)
    const y0 = src.y + src.outOffset + sh / 2
    const y1 = dst.y + dst.inOffset + dh / 2
    src.outOffset += sh
    dst.inOffset += dh

    const x0 = src.x + nodeW
    const x1 = dst.x
    const mx = (x0 + x1) / 2
    const strokeW = Math.max(2, (sh + dh) / 2)
    const color = link.color ?? src.node.color
    linkPaths.push(
      `<path d="M${round(x0)},${round(y0)} C${round(mx)},${round(y0)} ${round(mx)},${round(y1)} ${round(x1)},${round(y1)}" fill="none" stroke="${escapeXml(color)}" stroke-opacity="0.32" stroke-width="${round(strokeW)}"><title>${escapeXml(`${src.node.label} -> ${dst.node.label}: ${valueFormat(link.value)}`)}</title></path>`,
    )
  }

  const nodeEls: string[] = []
  for (const entry of layoutMap.values()) {
    const isRight = entry.node.column === maxCol && maxCol > 0
    const tx = isRight ? entry.x - 8 : entry.x + nodeW + 8
    const anchor = isRight ? 'end' : 'start'
    nodeEls.push(
      `<rect x="${round(entry.x)}" y="${round(entry.y)}" width="${nodeW}" height="${round(entry.h)}" rx="3" fill="${escapeXml(entry.node.color)}"/>`
      + `<text x="${round(tx)}" y="${round(entry.y + entry.h / 2 - 2)}" text-anchor="${anchor}" font-size="11.5" font-weight="600" fill="currentColor">${escapeXml(entry.node.label)}</text>`
      + `<text x="${round(tx)}" y="${round(entry.y + entry.h / 2 + 12)}" text-anchor="${anchor}" font-size="10.5" fill="currentColor" fill-opacity="0.62" style="font-variant-numeric:tabular-nums">${escapeXml(valueFormat(entry.total))}</text>`,
    )
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;width:100%;height:auto">`
    + `<title>${title}</title>`
    + linkPaths.join('')
    + nodeEls.join('')
    + `</svg>`
}

export interface ImageHistogramOptions {
  r: readonly number[]
  g: readonly number[]
  b: readonly number[]
  luma?: readonly number[]
  width?: number
  height?: number
  title?: string
}

/**
 * RGB + Luminance histogram SVG for media asset inspection.
 */
export function renderHistogramSvg(options: ImageHistogramOptions): string {
  const width = options.width ?? 280
  const height = options.height ?? 96
  const title = escapeXml(options.title ?? 'Color Histogram')
  const bins = Math.min(options.r.length, options.g.length, options.b.length)
  if (bins === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}"></svg>`
  }

  const maxVal = Math.max(1, ...options.r, ...options.g, ...options.b, ...(options.luma ?? []))
  const x = scaleLinear().domain([0, bins - 1]).range([0, width])
  const y = scaleLinear().domain([0, maxVal]).range([height, 4])

  const buildPath = (arr: readonly number[]) => {
    const pts = arr.slice(0, bins).map((v, i) => [i, v] as [number, number])
    return area<[number, number]>().x(d => round(x(d[0]))).y0(height).y1(d => round(y(d[1]))).curve(curveLinear)(pts) ?? ''
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}" style="display:block;width:100%;height:auto">`
    + `<title>${title}</title>`
    + `<path d="${buildPath(options.r)}" fill="#ef4444" fill-opacity="0.34"/>`
    + `<path d="${buildPath(options.g)}" fill="#22c55e" fill-opacity="0.34"/>`
    + `<path d="${buildPath(options.b)}" fill="#3b82f6" fill-opacity="0.34"/>`
    + (options.luma?.length ? `<path d="${buildPath(options.luma)}" fill="none" stroke="currentColor" stroke-opacity="0.7" stroke-width="1.25"/>` : '')
    + `</svg>`
}
