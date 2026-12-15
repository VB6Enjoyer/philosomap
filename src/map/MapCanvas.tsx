import { layerImage } from '@sigma/node-image';
import { useEffect, useRef, type RefObject } from 'react';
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
import type { MapEdgeAttributes, MapGraph, MapNodeAttributes } from './buildMapGraph.ts';
import { DIMMED_OPACITY, LABEL_COLOR } from './theme.ts';
import { visibleCenter } from './visibleCenter.ts';

interface MapCanvasProps {
  graph: MapGraph;
  /** Thinker whose neighbourhood stays lit, or null for none. */
  selectedId: string | null;
  onSelect: (thinkerId: string | null) => void;
  /** Panel drawn over the map (the drawer); the camera centres nodes in the area it leaves free. */
  overlayRef: RefObject<HTMLElement | null>;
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
const FOCUS_ZOOM_RATIO = 0.6;
const FOCUS_ANIMATION_MS = 500;

/** The WebGL map. Sigma owns the canvas; React only creates and tears it down. */
export function MapCanvas({ graph, selectedId, onSelect, overlayRef }: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<MapSigma | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(selectedId);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const sigma = createSigma(graph, container);
    sigmaRef.current = sigma;

    const refreshHighlight = () =>
      highlightNeighbourhood(sigma, graph, hoveredRef.current ?? selectedRef.current);
    sigma.on('enterNode', ({ node }) => {
      hoveredRef.current = node;
      refreshHighlight();
    });
    sigma.on('leaveNode', () => {
      hoveredRef.current = null;
      refreshHighlight();
    });
    sigma.on('clickNode', ({ node }) => onSelectRef.current(node));
    sigma.on('clickStage', () => onSelectRef.current(null));
    refreshHighlight();

    return () => {
      sigma.kill();
      sigmaRef.current = null;
    };
  }, [graph]);

  useEffect(() => {
    selectedRef.current = selectedId;
    const sigma = sigmaRef.current;
    if (!sigma) return;
    highlightNeighbourhood(sigma, graph, hoveredRef.current ?? selectedId);
    if (selectedId && graph.hasNode(selectedId)) {
      focusCamera(sigma, selectedId, overlayRef.current?.getBoundingClientRect() ?? null);
    }
  }, [graph, selectedId, overlayRef]);

  return <div ref={containerRef} className="map-canvas" aria-label="Map of thinkers" />;
}

function createSigma(graph: MapGraph, container: HTMLElement) {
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

/** Lights up a thinker, their neighbours and the edges between them; dims the rest. */
function highlightNeighbourhood(sigma: MapSigma, graph: MapGraph, focusId: string | null): void {
  const focus = focusId && graph.hasNode(focusId) ? focusId : null;
  const litNodes = new Set(focus ? [focus, ...graph.neighbors(focus)] : []);
  const litEdges = new Set(focus ? graph.edges(focus) : []);
  sigma.setNodesState(graph.nodes(), { isHighlighted: false });
  sigma.setEdgesState(graph.edges(), { isHighlighted: false });
  sigma.setNodesState([...litNodes], { isHighlighted: true });
  sigma.setEdgesState([...litEdges], { isHighlighted: true });
}

/** Zooms to a node and places it in the middle of the part of the map the overlay leaves visible. */
function focusCamera(sigma: MapSigma, nodeId: string, overlay: DOMRect | null): void {
  const display = sigma.getNodeDisplayData(nodeId);
  if (!display) return;
  const camera = sigma.getCamera();
  const ratio = Math.min(camera.ratio, FOCUS_ZOOM_RATIO);
  // With the camera centred on the node, find where the target screen point falls;
  // shifting the camera by the opposite amount puts the node on that point.
  const centredOnNode = { ...camera.getState(), x: display.x, y: display.y, ratio };
  const target = visibleCenter(sigma.getContainer().getBoundingClientRect(), overlay);
  const targetInGraph = sigma.viewportToFramedGraph(target, { cameraState: centredOnNode });
  void camera.animate(
    { x: 2 * display.x - targetInGraph.x, y: 2 * display.y - targetInGraph.y, ratio },
    { duration: FOCUS_ANIMATION_MS },
  );
}
