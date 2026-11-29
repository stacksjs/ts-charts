import type { FlowchartDiagramOptions } from '../packages/plot/src/flowchart.ts'
import { flowchartDiagram } from '../packages/plot/src/flowchart.ts'

const blue = { fill: '#eaf3ff', stroke: '#7baaf0', color: '#163d79' }
const green = { fill: '#eaf8f0', stroke: '#72b995', color: '#155338' }
const amber = { fill: '#fff5e2', stroke: '#d9ad64', color: '#704813' }

const examples: Record<string, FlowchartDiagramOptions> = {
  'cache-routing': {
    accessibleTitle: 'Cache request routing',
    description: 'A cache hit returns the stored response. A miss loads from the origin before returning a response.',
    direction: 'right',
    nodes: [
      { id: 'request', label: 'Incoming request', shape: 'stadium', style: blue },
      { id: 'cache', label: 'Cache hit?', shape: 'diamond', style: amber },
      { id: 'stored', label: 'Read cached response', shape: 'rounded', style: blue },
      { id: 'origin', label: 'Fetch from origin', shape: 'rounded', style: blue },
      { id: 'response', label: 'Send response', shape: 'stadium', style: green },
    ],
    edges: [
      { from: 'request', to: 'cache' },
      { from: 'cache', to: 'stored', label: 'Hit' },
      { from: 'cache', to: 'origin', label: 'Miss', style: 'dotted' },
      { from: 'stored', to: 'response' },
      { from: 'origin', to: 'response' },
    ],
  },
  'release-review': {
    accessibleTitle: 'Release review',
    description: 'A proposed release runs checks. A failed check sends it back for changes, and a passing release is published.',
    direction: 'right',
    routing: 'orthogonal',
    nodes: [
      { id: 'draft', label: 'Prepare release', shape: 'rounded', style: blue },
      { id: 'checks', label: 'Checks pass?', shape: 'diamond', style: amber },
      { id: 'changes', label: 'Revise changes', shape: 'rounded', style: blue },
      { id: 'publish', label: 'Publish release', shape: 'stadium', style: green },
    ],
    edges: [
      { from: 'draft', to: 'checks' },
      { from: 'checks', to: 'publish', label: 'Pass' },
      { from: 'checks', to: 'changes', label: 'Fail', style: 'dotted' },
      { from: 'changes', to: 'checks', label: 'Run again' },
    ],
  },
}

for (const [name, chart] of Object.entries(examples)) {
  const svg = flowchartDiagram({
    ...chart,
    idPrefix: name,
    edgeColor: '#5287c9',
    edgeLabelColor: '#33587d',
    edgeLabelBackground: '#fff',
  })
  if (!svg)
    throw new Error(`Could not render ${name}`)
  await Bun.write(new URL(`../docs/public/showcase/${name}.svg`, import.meta.url), `${svg}\n`)
}
