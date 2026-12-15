import { layerImage } from '@sigma/node-image';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Attributes } from 'graphology-types';
import Sigma, { DEFAULT_STYLES } from 'sigma';
import type { PrimitivesDeclaration } from 'sigma/types';
import {
  extremityArrow,
  layerDashed,
  layerFill,
  pathCurved,
  pathLine,
  sdfCircle,
} from 'sigma/rendering';
import { animateNodes } from 'sigma/utils';
import type { Position } from '../data/schema.ts';
import type { Visible } from '../explore/filters.ts';
import type { PathStep } from '../explore/path.ts';
import { formatDate } from '../format/dates.ts';
import type { MapEdgeAttributes, MapGraph, MapNodeAttributes } from './buildMapGraph.ts';
import { DIMMED_OPACITY, LABEL_COLOR } from './theme.ts';
import { centuryTicks, yearToX, type TimelineLayout } from './timeline.ts';
import { inset, visibleArea } from './visibleArea.ts';

interface MapCanvasProps {
  graph: MapGraph;
  /** Thinker whose neighbourhood stays lit, or null for none. */
  selectedId: string | null;
  onSelect: (thinkerId: string | null) => void;
  /** Panels drawn over the map (drawer, controls); the camera fits nodes into the space they leave. */
  obstacleRefs: readonly RefObject<HTMLElement | null>[];
  /** Thinkers and relations to draw; the rest are hidden. */
  visible: Visible;
  /** A chain of relations to light up instead of the selection's neighbourhood. */
  path: PathStep[] | null;
  /** Where every node should be; changing it animates the nodes there. */
  positions: Record<string, Position>;
  /** Nodes the camera should fit whenever this list changes; empty leaves the camera alone. */
  frameIds: readonly string[];
  /** Draws the year axis and lane labels when the timeline layout is shown. */
  timeline: TimelineLayout | null;
}

const ARROW = extremityArrow();
const CURVED = pathCurved();
const LINE = pathLine();

const PRIMITIVES = {
  // Layers read display data, not graph attributes: custom values must be
  // declared as variables here and bound to attributes in the styles below.
  nodes: {
    shapes: [sdfCircle()],
    layers: [layerFill(), layerImage({ drawingMode: 'image' })],
    variables: { image: { type: 'string' as const, default: '' } },
  },
  edges: {
    paths: [LINE, CURVED],
    variables: {
      dashSize: { type: 'number' as const, default: 0 },
      gapSize: { type: 'number' as const, default: 0 },
    },
    extremities: [ARROW],
    layers: [
      layerDashed({
        dashSize: { attribute: 'dashSize', mode: 'pixels' },
        gapSize: { attribute: 'gapSize', mode: 'pixels' },
        // Start every pattern at the source, so solid lines (one huge dash) have no gap.
        align: 0,
      }),
    ],
  },
} satisfies PrimitivesDeclaration;

type MapSigma = Sigma<
  MapNodeAttributes,
  MapEdgeAttributes,
  Attributes,
  {},
  {},
  {},
  typeof PRIMITIVES
>;

const HIGHLIGHTED_EDGE_SIZE_FACTOR = 1.8;
/** Zoom when focusing on one thinker; groups get whatever zoom fits them. */
const SINGLE_NODE_RATIO = 0.6;
const MIN_GROUP_RATIO = 0.3;
const MAX_GROUP_RATIO = 1.2;
/**
 * Space kept between fitted nodes and the edge of the visible area, in pixels.
 * More on the right, where labels are drawn.
 */
const FIT_MARGINS = { top: 60, right: 150, bottom: 60, left: 60 };
const CAMERA_ANIMATION_MS = 500;
const LAYOUT_ANIMATION_MS = 700;

/** The WebGL map. Sigma owns the canvas; React creates it, feeds it state and tears it down. */
export function MapCanvas({
  graph,
  selectedId,
  onSelect,
  obstacleRefs,
  visible,
  path,
  positions,
  frameIds,
  timeline,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Paired with the graph it draws: when the graph changes, the old renderer is
  // killed in the same commit in which the effects below still see it, so it
  // only counts as current while its graph does.
  const [renderer, setRenderer] = useState<{ graph: MapGraph; sigma: MapSigma } | null>(null);
  const sigma = renderer?.graph === graph ? renderer.sigma : null;
  const hoveredRef = useRef<string | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  // Sigma's event handlers are bound once, so they read the latest props through refs.
  const highlightRef = useRef(() => {});
  const frameIdsRef = useRef(frameIds);
  frameIdsRef.current = frameIds;
  const frame = (instance: MapSigma) =>
    fitCamera(
      instance,
      frameIdsRef.current,
      obstacleRefs.map((ref) => ref.current?.getBoundingClientRect() ?? null),
    );
  const frameRef = useRef(frame);
  frameRef.current = frame;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const instance = createSigma(graph, container);
    instance.on('enterNode', ({ node }) => {
      hoveredRef.current = node;
      highlightRef.current();
    });
    instance.on('leaveNode', () => {
      hoveredRef.current = null;
      highlightRef.current();
    });
    instance.on('clickNode', ({ node }) => onSelectRef.current(node));
    instance.on('clickStage', () => onSelectRef.current(null));
    setRenderer({ graph, sigma: instance });
    return () => {
      instance.kill();
      setRenderer(null);
    };
  }, [graph]);

  useEffect(() => {
    if (!sigma) return;
    hideAllBut(sigma, graph, visible);
    highlightRef.current = () =>
      highlight(sigma, graph, visible, hoveredRef.current, path, selectedId);
    highlightRef.current();
  }, [sigma, graph, visible, path, selectedId]);

  const frameKey = frameIds.join(' ');
  useEffect(() => {
    if (sigma && frameKey) frameRef.current(sigma);
  }, [sigma, frameKey]);

  useEffect(() => {
    if (!sigma) return;
    const settled = graph.everyNode((id, attributes) => {
      const target = positions[id];
      return !target || (target.x === attributes.x && target.y === attributes.y);
    });
    if (settled) return;
    const targets = Object.fromEntries(
      Object.entries(positions).map(([id, { x, y }]) => [id, { x, y }]),
    );
    return animateNodes(graph, targets, { duration: LAYOUT_ANIMATION_MS }, () => {
      // Process the final positions now, so the camera fits where nodes ended up.
      sigma.refresh();
      if (frameIdsRef.current.length > 0) frameRef.current(sigma);
      else void sigma.getCamera().reset({ duration: CAMERA_ANIMATION_MS });
    });
  }, [sigma, graph, positions]);

  return (
    <>
      {/* Before the canvas, so gridlines and labels are drawn behind the nodes. */}
      {sigma && timeline && <TimelineAxis sigma={sigma} timeline={timeline} />}
      <div ref={containerRef} className="map-canvas" aria-label="Map of thinkers" />
    </>
  );
}

function createSigma(graph: MapGraph, container: HTMLElement): MapSigma {
  return new Sigma<MapNodeAttributes, MapEdgeAttributes, Attributes, {}, {}, {}, typeof PRIMITIVES>(
    graph,
    container,
    {
      primitives: PRIMITIVES,
      settings: {
        // Sizes in screen pixels; sigma 4 defaults to graph units, which depend on the layout's scale.
        itemSizesReference: 'screen',
        labelRenderedSizeThreshold: 10,
        stagePadding: 60,
      },
      styles: {
        nodes: [
          DEFAULT_STYLES.nodes,
          {
            image: { attribute: 'image' },
            labelColor: LABEL_COLOR,
            labelFont: "Georgia, 'Times New Roman', serif",
            labelSize: 14,
            backdropColor: '#1b2230',
            backdropShadowColor: 'rgba(0, 0, 0, 0.6)',
            cursor: 'pointer',
            opacity: (_attributes, state, graphState) =>
              graphState.hasHighlighted && !state.isHighlighted ? DIMMED_OPACITY : 1,
            labelVisibility: (_attributes, state, graphState) =>
              state.isHovered || (graphState.hasHighlighted && state.isHighlighted)
                ? 'visible'
                : graphState.hasHighlighted
                  ? 'hidden'
                  : 'auto',
          },
        ],
        edges: [
          DEFAULT_STYLES.edges,
          {
            head: { attribute: 'head' },
            dashSize: { attribute: 'dashSize' },
            gapSize: { attribute: 'gapSize' },
            parallelPath: CURVED.name,
            size: (attributes, state) =>
              state.isHighlighted
                ? attributes.size * HIGHLIGHTED_EDGE_SIZE_FACTOR
                : attributes.size,
            opacity: (_attributes, state, graphState) =>
              graphState.hasHighlighted && !state.isHighlighted ? DIMMED_OPACITY : 0.85,
          },
        ],
      },
    },
  );
}

function hideAllBut(sigma: MapSigma, graph: MapGraph, visible: Visible): void {
  const visibleEdges = new Set(visible.edges.map((edge) => edge.id));
  sigma.setNodesState(graph.nodes(), { isHidden: false });
  sigma.setEdgesState(graph.edges(), { isHidden: false });
  sigma.setNodesState(
    graph.filterNodes((id) => !visible.thinkers.has(id)),
    { isHidden: true },
  );
  sigma.setEdgesState(
    graph.filterEdges((id) => !visibleEdges.has(id)),
    { isHidden: true },
  );
}

/**
 * Lights up, in order of precedence: the hovered thinker's neighbourhood, the
 * path, or the selected thinker's neighbourhood. Everything else is dimmed.
 * Only visible relations count.
 */
function highlight(
  sigma: MapSigma,
  graph: MapGraph,
  visible: Visible,
  hoveredId: string | null,
  path: PathStep[] | null,
  selectedId: string | null,
): void {
  const litNodes = new Set<string>();
  const litEdges = new Set<string>();
  const lightNeighbourhood = (id: string) => {
    if (!visible.thinkers.has(id)) return;
    litNodes.add(id);
    for (const edge of visible.edges) {
      if (edge.source !== id && edge.target !== id) continue;
      litEdges.add(edge.id);
      litNodes.add(edge.source).add(edge.target);
    }
  };

  if (hoveredId) lightNeighbourhood(hoveredId);
  else if (path && path.length > 0) {
    for (const step of path) {
      litNodes.add(step.from).add(step.to);
      litEdges.add(step.edge.id);
    }
  } else if (selectedId) lightNeighbourhood(selectedId);

  sigma.setNodesState(graph.nodes(), { isHighlighted: false });
  sigma.setEdgesState(graph.edges(), { isHighlighted: false });
  sigma.setNodesState(
    [...litNodes].filter((id) => graph.hasNode(id)),
    { isHighlighted: true },
  );
  sigma.setEdgesState(
    [...litEdges].filter((id) => graph.hasEdge(id)),
    { isHighlighted: true },
  );
}

/**
 * Moves the camera so the given nodes fill the part of the map the obstacles
 * leave visible. A single node is zoomed in on instead.
 */
function fitCamera(
  sigma: MapSigma,
  nodeIds: readonly string[],
  obstacles: readonly (DOMRect | null)[],
): void {
  const points = nodeIds.flatMap((id) => sigma.getNodeDisplayData(id) ?? []);
  if (points.length === 0) return;
  const camera = sigma.getCamera();
  const container = sigma.getContainer().getBoundingClientRect();
  const area = inset(visibleArea(container, obstacles), FIT_MARGINS);

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const low = { x: Math.min(...xs), y: Math.min(...ys) };
  const high = { x: Math.max(...xs), y: Math.max(...ys) };
  const middle = { x: (low.x + high.x) / 2, y: (low.y + high.y) / 2 };

  let ratio = Math.min(camera.ratio, SINGLE_NODE_RATIO);
  if (points.length > 1) {
    // Measure the group on screen at ratio 1; its size on screen scales with 1 / ratio.
    const cameraState = { ...camera.getState(), ...middle, ratio: 1 };
    const lowOnScreen = sigma.framedGraphToViewport(low, { cameraState });
    const highOnScreen = sigma.framedGraphToViewport(high, { cameraState });
    const needed = Math.max(
      Math.abs(highOnScreen.x - lowOnScreen.x) / Math.max(area.width, 1),
      Math.abs(highOnScreen.y - lowOnScreen.y) / Math.max(area.height, 1),
    );
    ratio = Math.min(Math.max(needed, MIN_GROUP_RATIO), MAX_GROUP_RATIO);
  }

  // With the camera centred on the group, find where the target screen point falls;
  // shifting the camera by the opposite amount puts the group's middle on that point.
  const centred = { ...camera.getState(), ...middle, ratio };
  const target = { x: area.left + area.width / 2, y: area.top + area.height / 2 };
  const targetInGraph = sigma.viewportToFramedGraph(target, { cameraState: centred });
  void camera.animate(
    { x: 2 * middle.x - targetInGraph.x, y: 2 * middle.y - targetInGraph.y, ratio },
    { duration: CAMERA_ANIMATION_MS },
  );
}

/** Century gridlines and school lane labels that follow the camera. */
function TimelineAxis({ sigma, timeline }: { sigma: MapSigma; timeline: TimelineLayout }) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const onRender = () => redraw((count) => count + 1);
    sigma.on('afterRender', onRender);
    return () => {
      sigma.off('afterRender', onRender);
    };
  }, [sigma]);

  const ticks = centuryTicks(timeline.yearRange.first, timeline.yearRange.last);
  return (
    <div className="timeline-axis" aria-hidden="true">
      {ticks.map((year) => (
        <div
          key={year}
          className="timeline-tick"
          style={{ left: sigma.graphToViewport({ x: yearToX(year), y: 0 }).x }}
        >
          <span>{formatDate({ year })}</span>
        </div>
      ))}
      {timeline.lanes.map((lane) => {
        const anchor = sigma.graphToViewport({ x: lane.startX, y: lane.y });
        return (
          <div key={lane.id} className="timeline-lane" style={{ left: anchor.x, top: anchor.y }}>
            {lane.label}
          </div>
        );
      })}
    </div>
  );
}
