import { describe, expect, it } from 'bun:test'
import {
  renderHistogramSvg,
  renderSankeyFlowSvg,
  renderSparklineSvg,
  renderStackedBarSvg,
  renderTimeSeriesSvg,
  renderTreemapSvg,
} from '../src/telemetry'

describe('@ts-charts/plot telemetry SVG renderers', () => {
  it('renders crisp SSR sparklines', () => {
    const svg = renderSparklineSvg({ values: [12, 18, 15, 29, 44, 38], color: '#f59e0b' })
    expect(svg).toContain('<svg')
    expect(svg).toContain('stroke="#f59e0b"')
    expect(svg).toContain('<circle')
  })

  it('renders multi-series telemetry time-series with threshold line', () => {
    const svg = renderTimeSeriesSvg({
      series: [
        { id: 'aws', label: 'AWS', color: '#f59e0b', points: [{ x: 0, y: 32 }, { x: 1, y: 58 }, { x: 2, y: 74 }] },
        { id: 'gcp', label: 'GCP', color: '#3b82f6', points: [{ x: 0, y: 20 }, { x: 1, y: 41 }, { x: 2, y: 35 }] },
      ],
      threshold: { value: 80, label: 'Alert 80%' },
    })
    expect(svg).toContain('data-series="aws"')
    expect(svg).toContain('data-series="gcp"')
    expect(svg).toContain('Alert 80%')
  })

  it('renders stacked bar, treemap, sankey flow, and RGB histogram SVGs', () => {
    const bars = renderStackedBarSvg({
      buckets: [
        { label: 'Mon', segments: [{ key: 'aws', label: 'AWS', value: 42, color: '#f59e0b' }, { key: 'hetzner', label: 'Hetzner', value: 9, color: '#ef4444' }] },
        { label: 'Tue', segments: [{ key: 'aws', label: 'AWS', value: 48, color: '#f59e0b' }, { key: 'gcp', label: 'GCP', value: 21, color: '#3b82f6' }] },
      ],
    })
    expect(bars).toContain('data-series="aws"')

    const tree = renderTreemapSvg({
      items: [
        { id: 'media', label: 'Media', value: 640, color: '#0284c7' },
        { id: 'backups', label: 'Backups', value: 360, color: '#0d9488' },
      ],
    })
    expect(tree).toContain('data-treemap-id="media"')

    const sankey = renderSankeyFlowSvg({
      nodes: [
        { id: 'total', label: 'Total', column: 0, color: '#64748b' },
        { id: 'aws', label: 'AWS', column: 1, color: '#f59e0b' },
        { id: 'hetzner', label: 'Hetzner', column: 1, color: '#ef4444' },
      ],
      links: [
        { source: 'total', target: 'aws', value: 820 },
        { source: 'total', target: 'hetzner', value: 180 },
      ],
    })
    expect(sankey).toContain('AWS')
    expect(sankey).toContain('<path')

    const hist = renderHistogramSvg({ r: [2, 8, 12, 4], g: [1, 5, 9, 6], b: [4, 7, 3, 2], luma: [2, 7, 10, 4] })
    expect(hist).toContain('#ef4444')
    expect(hist).toContain('#22c55e')
    expect(hist).toContain('#3b82f6')
  })
})
