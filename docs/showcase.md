# Showcase

## Flowcharts

`flowchartDiagram` turns typed nodes and links into SVG. These examples use a layered layout and show curved and orthogonal links, decision branches, and a retry path.

### Cache request routing

![An incoming request checks the cache. Hits read a cached response and misses fetch from the origin. Both paths send a response.](/showcase/cache-routing.svg)

### Release review

![A proposed release runs checks. A passing release gets published. A failed release is revised and checked again.](/showcase/release-review.svg)

Both diagrams can be regenerated with `bun examples/flowcharts.ts`. See the [TypeScript source](https://github.com/stacksjs/ts-charts/blob/main/examples/flowcharts.ts) for the nodes, links, and colors.
