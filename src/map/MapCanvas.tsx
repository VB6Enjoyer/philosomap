import { layerImage } from '@sigma/node-image';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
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
  sdfSquare,
} from 'sigma/rendering';
import { animateNodes } from 'sigma/utils';
import type { Position } from '../data/schema.ts';
import type { ConceptOverlay } from '../explore/concepts.ts';
import type { Visible } from '../explore/filters.ts';
import type { PathStep } from '../explore/path.ts';
import { formatDate } from '../format/dates.ts';
import { animationMs } from '../display/current.ts';
import {
  markFavorites,
  restyleMapGraph,
  type MapEdgeAttributes,
  type MapGraph,
  type MapNodeAttributes,
} from './buildMapGraph.ts';
import {
  OPENING_PIXELS_PER_UNIT as GEOGRAPHY_PIXELS_PER_UNIT,
  UNITS_PER_DEGREE,
  type Place,
} from './geography.ts';
import { hiddenByZoom, maxTierShown } from './levelOfDetail.ts';
import { cameraKey } from './cameraKeys.ts';
import type { MapLook } from './look.ts';
import {
  chooseNodeLabels,
  discBox,
  labelBox,
  type LabelFont,
  type LabelledNode,
} from './nodeLabels.ts';
import { DIMMED_OPACITY, TIMELINE_NODE_SCALE } from './theme.ts';
import { placeLabels, type Box } from './labelPlacement.ts';
import { portraitsInView, type DrawnNode } from './portraitsInView.ts';
import { textWidth } from './textWidth.ts';
import {
  centuryTicks,
  OPENING_PIXELS_PER_UNIT,
  spacedTicks,
  UNAFFILIATED_LANE,
  yearToX,
  type TimelineLayout,
} from './timeline.ts';
import { inset, visibleArea, type Rect } from './visibleArea.ts';

interface MapCanvasProps {
  graph: MapGraph;
  /** Colours, portraits and lettering, as the reader's display options have them. */
  look: MapLook;
  /** Thinker whose neighbourhood stays lit, or null for none. */
  selectedId: string | null;
  onSelect: (thinkerId: string | null) => void;
  /** Panels drawn over the map (drawer, controls); the camera fits nodes into the space they leave. */
  obstacleRefs: readonly RefObject<HTMLElement | null>[];
  /** Thinkers and relations to draw; the rest are hidden. */
  visible: Visible;
  /** The reader's starred thinkers and concepts, marked with a star before their names. */
  favorites: ReadonlySet<string>;
  /** Those of them drawn, and named first, however far out the map is zoomed. */
  alwaysShown: ReadonlySet<string>;
  /** Concepts to draw among the thinkers, with their links; null for none. */
  concepts: ConceptOverlay | null;
  /** A chain of relations to light up instead of the selection's neighbourhood. */
  path: PathStep[] | null;
  /** Where every node should be; changing it animates the nodes there. */
  positions: Record<string, Position>;
  /** Screen pixels per unit of the network layout at which its nodes were spaced (graph.json's `layoutScale`). */
  layoutScale: number;
  /** Radius for each node in place of its tier's, or null for tier sizes; changes are animated. */
  sizes: Readonly<Record<string, number>> | null;
  /** Nodes the camera should fit whenever this list changes; empty leaves the camera alone. */
  frameIds: readonly string[];
  /** Draws the year axis and lane labels when the timeline layout is shown. */
  timeline: TimelineLayout | null;
  /** Whether the lineage layout is shown: like the timeline, its rows show every tier. */
  lineage: boolean;
  /** The time slider's year, marked on the timeline's axis; null when the slider is closed. */
  year: number | null;
  /** Whether the geography layout is shown: nodes keep their size when zooming, as on a map. */
  geography: boolean;
  /** Land outline drawn behind the geography layout, as SVG path data in map units; null for none. */
  land: string | null;
  /** Birthplaces to label on the geography layout, those to keep first when labels collide; null for none. */
  places: readonly Place[] | null;
  /** Told how many of the visible thinkers the network leaves out until the camera zooms in. */
  onHiddenByZoomChange: (count: number) => void;
  /** Told when the map is first on screen. */
  onDrawn: () => void;
}

/** Rounding of a concept square's corners, as a share of its half-width. */
const CONCEPT_CORNER_RADIUS = 0.12;
/** Largest a portrait is drawn into the map's texture: a circle at its biggest needs no more. */
const MAP_TEXTURE_SIZE_PX = 128;

const ARROW = extremityArrow();
const CURVED = pathCurved();
const LINE = pathLine();

const PRIMITIVES = {
  // Layers read display data, not graph attributes: custom values must be
  // declared as variables here and bound to attributes in the styles below.
  nodes: {
    // Thinkers are circles; concepts, squares with softened corners.
    shapes: [sdfCircle(), sdfSquare({ cornerRadius: CONCEPT_CORNER_RADIUS })],
    layers: [
      layerFill(),
      layerImage({
        drawingMode: 'image',
        // Every portrait shares one texture; at the default 512 px each, a few
        // hundred need several 4096-pixel textures, too much memory for phones.
        textureManagerOptions: { size: { mode: 'max', value: MAP_TEXTURE_SIZE_PX } },
      }),
    ],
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

/** States the map sets on top of sigma's own (hidden, hovered, highlighted…). */
interface MapNodeState {
  /** Left out at the current zoom (see levelOfDetail.ts); shown anyway when highlighted. */
  isZoomHidden: boolean;
  /**
   * Its label fits without overlapping a more important one; while some
   * thinkers are lit up, only they compete for room.
   */
  hasLabelRoom: boolean;
  /** It has been in view, so its portrait is loaded and drawn; until then it is a plain disc. */
  hasPortrait: boolean;
}
interface MapEdgeState {
  /** An end is left out at the current zoom. */
  isZoomHidden: boolean;
}

type MapSigma = Sigma<
  MapNodeAttributes,
  MapEdgeAttributes,
  Attributes,
  MapNodeState,
  MapEdgeState,
  {},
  typeof PRIMITIVES
>;

const HIGHLIGHTED_EDGE_SIZE_FACTOR = 1.8;
/**
 * Zoom when focusing on one thinker; groups get whatever zoom fits them, within
 * bounds. In the network these are relative to the scale its layout is made for.
 */
const SINGLE_NODE_RATIO = 0.6;
const MIN_GROUP_RATIO = 0.3;
const MAX_GROUP_RATIO = 1.2;
/** Change in the layout's scale on screen, as a share, below which node sizes are not redrawn. */
const LAYOUT_RATIO_TOLERANCE = 0.01;
/**
 * Space kept between fitted nodes and the edge of the visible area, in pixels.
 * More on the right, where labels are drawn.
 */
const FIT_MARGINS = { top: 60, right: 150, bottom: 60, left: 60 };
const CAMERA_ANIMATION_MS = 500;
/** Short, so that holding a key moves the map steadily. */
const KEY_ANIMATION_MS = 120;
/** Network nodes drawn smaller than this, in pixels, have no label until hovered. */
const NETWORK_LABEL_SIZE_THRESHOLD = 10;
const LAYOUT_ANIMATION_MS = 700;
/** How long the map must stay still before it loads portraits, so none are fetched for places flown past. */
const PORTRAIT_DELAY_MS = 150;
/** Least distance between century gridlines, so their year labels never touch. */
const MIN_TICK_SPACING = 64;
/** Lane labels as styled by `.timeline-lane`, at standard text size: 0.8rem italic serif, ending 1.5rem left of the lane. */
const LANE_LABEL_SIZE = 12.8;
const LANE_LABEL_OFFSET = 24;
const LANE_LABEL_HEIGHT = 18;
/** Place labels as styled by `.place-label`, at standard text size: 10px semibold sans, upper case, 0.1em apart. */
const PLACE_LABEL_SIZE = 10;
const PLACE_LABEL_LETTER_SPACING = 1;
const PLACE_LABEL_HEIGHT = 12;
/** Pixels between a place's lowest thinker and its label. */
const PLACE_LABEL_OFFSET = 4;
/** Pixels kept clear between two place labels. */
const PLACE_LABEL_GAP = 8;
/**
 * Place labels wait for a regional zoom: zoomed out further, each city's
 * thinkers cover far more than the city, and few labels find room.
 */
const MIN_PLACE_LABEL_PIXELS_PER_DEGREE = 12;

/** The WebGL map. Sigma owns the canvas; React creates it, feeds it state and tears it down. */
export function MapCanvas({
  graph,
  look,
  selectedId,
  onSelect,
  obstacleRefs,
  visible,
  favorites,
  alwaysShown,
  concepts,
  path,
  positions,
  layoutScale,
  sizes,
  frameIds,
  timeline,
  lineage,
  year,
  geography,
  land,
  places,
  onHiddenByZoomChange,
  onDrawn,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Paired with the graph it draws: when the graph changes, the old renderer is
  // killed in the same commit in which the effects below still see it, so it
  // only counts as current while its graph does.
  const [renderer, setRenderer] = useState<{ graph: MapGraph; sigma: MapSigma } | null>(null);
  const sigma = renderer?.graph === graph ? renderer.sigma : null;
  const hoveredRef = useRef<string | null>(null);
  const lookRef = useRef(look);
  lookRef.current = look;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onDrawnRef = useRef(onDrawn);
  onDrawnRef.current = onDrawn;
  // Sigma's event handlers are bound once, so they read the latest props through refs.
  const highlightRef = useRef(() => {});
  // Which thinkers and labels to draw depends on the camera, so it is redone after every render.
  const updateDetailRef = useRef(() => {});
  const measureLayoutRatioRef = useRef(() => {});
  const hiddenCountRef = useRef<number | null>(null);
  const zoomCutRef = useRef<ZoomCut | null>(null);
  const drawn = useMemo(() => drawnOf(visible, concepts), [visible, concepts]);
  const drawsRows = timeline !== null || lineage;
  // Rows and the geography layout open at a scale with room for every label,
  // so their nodes keep their size when zooming and each may have a label.
  const keepsNodeSize = drawsRows || geography;
  // The network layout spaces nodes for about the map fitted to a laptop screen
  // (layoutScale); how far in the reader is, and so which tiers and what node sizes,
  // is measured from that scale, so a phone, which fits the map further out, starts
  // with fewer, smaller nodes.
  /** The camera ratio at which the network is drawn at the scale its layout is made for. */
  const layoutRatioRef = useRef(1);
  // Only measured after a render: while a change waits to be processed, sigma's
  // own measure of the map is out of date.
  measureLayoutRatioRef.current = () => {
    if (!sigma || keepsNodeSize) return;
    const layoutRatio = ratioAtScale(sigma, layoutScale);
    if (Math.abs(layoutRatio / layoutRatioRef.current - 1) <= LAYOUT_RATIO_TOLERANCE) return;
    layoutRatioRef.current = layoutRatio;
    // Node sizes depend on it, so draw again with the new value.
    sigma.scheduleRefresh();
  };
  updateDetailRef.current = () => {
    if (!sigma) return;
    const cameraRatio = sigma.getCamera().ratio;
    const relativeZoom = keepsNodeSize ? cameraRatio : cameraRatio / layoutRatioRef.current;
    const maxTier = drawsRows
      ? Number.POSITIVE_INFINITY
      : maxTierShown(relativeZoom, visible.thinkers.size);
    const previousCut = zoomCutRef.current;
    const zoomCut =
      previousCut?.sigma === sigma &&
      previousCut.maxTier === maxTier &&
      previousCut.alwaysShown === alwaysShown
        ? previousCut
        : cutByZoom(sigma, graph, maxTier, alwaysShown);
    zoomCutRef.current = zoomCut;
    const hiddenCount = updateLabels(sigma, graph, drawn, {
      zoomHidden: zoomCut.hidden,
      preferred: alwaysShown,
      keepsNodeSize,
      litCentre: highlightCentre(hoveredRef.current, path, selectedId),
      panels: obstacleRects(obstacleRefs),
      font: look.label,
    });
    if (hiddenCount === hiddenCountRef.current) return;
    hiddenCountRef.current = hiddenCount;
    onHiddenByZoomChange(hiddenCount);
  };
  const frameIdsRef = useRef(frameIds);
  frameIdsRef.current = frameIds;
  const frame = (instance: MapSigma) => {
    const ids = frameIdsRef.current;
    const obstacles = obstacleRects(obstacleRefs);
    // A single thinker is shown at the scale the layout is made for; the
    // geography layout never zooms in closer than that, even on a group.
    const scale = timeline ? OPENING_PIXELS_PER_UNIT : geography ? GEOGRAPHY_PIXELS_PER_UNIT : null;
    if (scale !== null && ids.length === 1) openAtScale(instance, ids, obstacles, scale);
    else {
      const unit = keepsNodeSize ? 1 : layoutRatioRef.current;
      fitCamera(instance, ids, obstacles, {
        single: SINGLE_NODE_RATIO * unit,
        min: geography ? ratioAtScale(instance, GEOGRAPHY_PIXELS_PER_UNIT) : MIN_GROUP_RATIO * unit,
        max: MAX_GROUP_RATIO * unit,
      });
    }
  };
  const frameRef = useRef(frame);
  frameRef.current = frame;
  // Read when a layout animation ends, which may be after later renders.
  const openingIdsRef = useRef(timeline?.openingIds ?? []);
  openingIdsRef.current = timeline?.openingIds ?? [];
  const nodeScale = timeline ? TIMELINE_NODE_SCALE : 1;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const instance = createSigma(graph, container, lookRef.current);
    // Measured now rather than on the first render, which would then have to process the whole graph again.
    layoutRatioRef.current = ratioAtScale(instance, layoutScale);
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
    // Sigma draws once while it is created, before it knows what to hide; the next render is the map's first.
    instance.once('afterRender', () => onDrawnRef.current());
    let portraitTimer: number | undefined;
    instance.on('afterRender', () => {
      measureLayoutRatioRef.current();
      updateDetailRef.current();
      window.clearTimeout(portraitTimer);
      portraitTimer = window.setTimeout(() => loadPortraits(instance, graph), PORTRAIT_DELAY_MS);
    });
    setRenderer({ graph, sigma: instance });
    return () => {
      window.clearTimeout(portraitTimer);
      instance.kill();
      setRenderer(null);
    };
  }, [graph, layoutScale]);

  useEffect(() => {
    if (!sigma) return;
    hideAllBut(sigma, graph, drawn);
    highlightRef.current = () =>
      highlight(sigma, graph, drawn, hoveredRef.current, path, selectedId);
    highlightRef.current();
  }, [sigma, graph, drawn, path, selectedId]);

  useEffect(() => {
    markFavorites(graph, favorites);
  }, [graph, favorites]);

  // The graph is built, and sigma created, with the look at the time; this follows its changes.
  const drawnLookRef = useRef(look);
  useEffect(() => {
    if (!sigma || drawnLookRef.current === look) return;
    drawnLookRef.current = look;
    restyleMapGraph(graph, look);
    sigma.setStyles(mapStyles(look));
  }, [sigma, graph, look]);

  const frameKey = frameIds.join(' ');
  useEffect(() => {
    if (sigma && frameKey) frameRef.current(sigma);
  }, [sigma, frameKey]);

  useEffect(() => {
    if (!sigma) return;
    const targets: Record<string, { x: number; y: number; size: number }> = {};
    graph.forEachNode((id, attributes) => {
      const target = positions[id];
      const size = (sizes?.[id] ?? attributes.baseSize) * nodeScale;
      if (target) targets[id] = { ...target, size };
    });
    const moves = graph.someNode((id, attributes) => {
      const target = targets[id];
      return target !== undefined && (target.x !== attributes.x || target.y !== attributes.y);
    });
    const resizes = graph.someNode((id, attributes) => {
      const target = targets[id];
      return target !== undefined && target.size !== attributes.size;
    });
    if (!moves && !resizes) return;
    return animateNodes(graph, targets, { duration: animationMs(LAYOUT_ANIMATION_MS) }, () => {
      // Process the final positions now, so the camera fits where nodes ended up.
      sigma.refresh();
      // Only resized: the camera stays where the reader left it.
      if (!moves) return;
      if (frameIdsRef.current.length > 0) frameRef.current(sigma);
      else if (openingIdsRef.current.length > 0) {
        openAtScale(
          sigma,
          openingIdsRef.current,
          obstacleRects(obstacleRefs),
          OPENING_PIXELS_PER_UNIT,
        );
      } else void sigma.getCamera().reset({ duration: animationMs(CAMERA_ANIMATION_MS) });
    });
  }, [sigma, graph, positions, sizes, nodeScale, obstacleRefs]);

  useEffect(() => {
    if (!sigma || !timeline || year === null) return;
    // Follow the time slider: once its year leaves the screen, look at those born last by then.
    const container = sigma.getContainer().getBoundingClientRect();
    const area = visibleArea(container, obstacleRects(obstacleRefs));
    const yearX = sigma.graphToViewport({ x: yearToX(year), y: 0 }).x;
    if (yearX >= area.left && yearX <= area.left + area.width) return;
    openAtScale(sigma, timeline.openingIds, obstacleRects(obstacleRefs), OPENING_PIXELS_PER_UNIT);
  }, [sigma, timeline, year, obstacleRefs]);

  useEffect(() => {
    if (!sigma) return;
    sigma.setSetting(
      'zoomToSizeRatioFunction',
      keepsNodeSize ? () => 1 : (ratio) => Math.sqrt(ratio / layoutRatioRef.current),
    );
  }, [sigma, keepsNodeSize]);

  useEffect(() => {
    updateDetailRef.current();
  }, [sigma, graph, look, drawn, visible, alwaysShown, drawsRows, keepsNodeSize, path, selectedId]);

  return (
    <>
      {/* Before the canvas, so gridlines and labels are drawn behind the nodes. */}
      {sigma && timeline && (
        <TimelineAxis sigma={sigma} timeline={timeline} year={year} look={look} />
      )}
      {sigma && land && <LandOutline sigma={sigma} path={land} />}
      {sigma && places && <PlaceLabels sigma={sigma} places={places} look={look} />}
      {/* An application, so that screen readers pass on the arrow keys. */}
      <div
        ref={containerRef}
        className="map-canvas"
        role="application"
        tabIndex={0}
        aria-label="Map of thinkers"
        aria-describedby={HELP_ID}
        onKeyDown={(event) => {
          if (sigma && moveByKey(sigma, event)) event.preventDefault();
        }}
      />
      <p id={HELP_ID} className="visually-hidden">
        Arrow keys move the map, plus and minus zoom, and zero shows all of it. The map itself is
        drawn, not written: to reach a thinker, use the search box or the All thinkers page.
      </p>
    </>
  );
}

const HELP_ID = 'map-help';

/** @returns whether the key was one that moves the map. */
function moveByKey(sigma: MapSigma, event: KeyboardEvent): boolean {
  // Left to the browser: Ctrl and + zoom the page.
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const move = cameraKey(event.key);
  if (!move) return false;
  const camera = sigma.getCamera();
  const options = { duration: animationMs(KEY_ANIMATION_MS) };
  if (move === 'reset') void camera.reset(options);
  else {
    const { width, height } = sigma.getDimensions();
    const middle = { x: width / 2 + move.right, y: height / 2 + move.down };
    const ratio = camera.getBoundedRatio(camera.ratio * move.zoom);
    void camera.animate({ ...sigma.viewportToFramedGraph(middle), ratio }, options);
  }
  return true;
}

function createSigma(graph: MapGraph, container: HTMLElement, look: MapLook): MapSigma {
  return new Sigma<
    MapNodeAttributes,
    MapEdgeAttributes,
    Attributes,
    MapNodeState,
    MapEdgeState,
    {},
    typeof PRIMITIVES
  >(graph, container, {
    primitives: PRIMITIVES,
    settings: {
      // Sizes in screen pixels; sigma 4 defaults to graph units, which depend on the layout's scale.
      itemSizesReference: 'screen',
      stagePadding: 60,
    },
    styles: mapStyles(look),
  });
}

/** Pixels around a name that its background covers. */
const LABEL_BACKGROUND_PADDING = 2;

/** What nodes, names and lines look like in each state. */
function mapStyles({
  palette,
  label,
  hasLabelBackground,
}: MapLook): Parameters<MapSigma['setStyles']>[0] {
  return {
    nodes: [
      DEFAULT_STYLES.nodes,
      {
        image: (attributes, state) => (state.hasPortrait ? attributes.image : ''),
        shape: { attribute: 'shape' },
        labelColor: palette.label,
        labelFont: label.family,
        labelSize: label.size,
        labelBackgroundColor: hasLabelBackground ? palette.labelBackground : '',
        labelBackgroundPadding: LABEL_BACKGROUND_PADDING,
        backdropColor: palette.labelBackdrop,
        backdropShadowColor: palette.labelShadow,
        cursor: 'pointer',
        opacity: (_attributes, state, graphState) =>
          graphState.hasHighlighted && !state.isHighlighted ? DIMMED_OPACITY : 1,
        visibility: (_attributes, state) =>
          state.isHidden || (state.isZoomHidden && !state.isHighlighted) ? 'hidden' : 'visible',
        // Labels are chosen by updateDetail, not by sigma's own grid, so that none overlap.
        labelVisibility: (_attributes, state, graphState) => {
          if (state.isHovered) return 'visible';
          if (graphState.hasHighlighted) {
            return state.isHighlighted && state.hasLabelRoom ? 'visible' : 'hidden';
          }
          return state.hasLabelRoom ? 'visible' : 'hidden';
        },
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
          state.isHighlighted ? attributes.size * HIGHLIGHTED_EDGE_SIZE_FACTOR : attributes.size,
        opacity: (_attributes, state, graphState) =>
          graphState.hasHighlighted && !state.isHighlighted ? DIMMED_OPACITY : 0.85,
        visibility: (_attributes, state) =>
          state.isHidden || (state.isZoomHidden && !state.isHighlighted) ? 'hidden' : 'visible',
      },
    ],
  };
}

/** The tiers left out at a zoom, kept until the zoom changes them: thousands of nodes and edges depend on it. */
interface ZoomCut {
  sigma: MapSigma;
  maxTier: number;
  alwaysShown: ReadonlySet<string>;
  /** Nodes whose tier is above `maxTier`, but for those always shown. */
  hidden: ReadonlySet<string>;
}

/** Leaves out thinkers above `maxTier` but those in `alwaysShown`, and their relations. */
function cutByZoom(
  sigma: MapSigma,
  graph: MapGraph,
  maxTier: number,
  alwaysShown: ReadonlySet<string>,
): ZoomCut {
  const hidden = hiddenByZoom(
    graph.mapNodes((id, attributes) => ({ id, tier: attributes.tier })),
    maxTier,
    alwaysShown,
  );
  syncNodeState(sigma, graph, 'isZoomHidden', (id) => hidden.has(id));
  syncEdgeState(sigma, graph, 'isZoomHidden', (id) => {
    const [source, target] = graph.extremities(id);
    return hidden.has(source) || hidden.has(target);
  });
  return { sigma, maxTier, alwaysShown, hidden };
}

interface LabelOptions {
  /** Nodes left out at the current zoom. */
  zoomHidden: ReadonlySet<string>;
  /** Nodes named before the others and at any size. */
  preferred: ReadonlySet<string>;
  keepsNodeSize: boolean;
  /** The hovered or selected node whose neighbourhood is lit, if any. */
  litCentre: string | null;
  /** Panels drawn over the map (drawer, controls, legend, time bar), in page coordinates. */
  panels: readonly (DOMRect | null)[];
  font: LabelFont;
}

/**
 * Picks the labels that fit without overlapping. Where nodes keep their size,
 * small ones may have labels too. While thinkers are lit up, only their labels
 * are drawn, and the one lit around keeps its name. No other name is drawn
 * under a panel.
 *
 * @returns How many visible thinkers the zoom leaves out.
 */
function updateLabels(
  sigma: MapSigma,
  graph: MapGraph,
  drawn: Drawn,
  { zoomHidden, preferred, keepsNodeSize, litCentre, panels, font }: LabelOptions,
): number {
  const onScreen: LabelledNode[] = [];
  const lit: LabelledNode[] = [];
  graph.forEachNode((id, attributes) => {
    if (!drawn.nodes.has(id)) return;
    const isLit = sigma.getNodeState(id).isHighlighted;
    if (zoomHidden.has(id) && !isLit) return;
    const node = { label: attributes.label, ...drawnNode(sigma, id, attributes) };
    if (!zoomHidden.has(id)) onScreen.push(node);
    if (isLit) lit.push(node);
  });
  const viewport = sigma.getDimensions();
  const obstacles = panelBoxes(sigma.getContainer().getBoundingClientRect(), panels);
  // Lit thinkers' names are drawn whatever their size, and the dimmed ones'
  // are not drawn at all, so only the lit compete for room.
  const labelled =
    lit.length > 0
      ? chooseNodeLabels(lit, {
          minRadius: 0,
          viewport,
          obstacles,
          kept: new Set(litCentre ? [litCentre] : []),
          font,
        })
      : chooseNodeLabels(onScreen, {
          minRadius: keepsNodeSize ? 0 : NETWORK_LABEL_SIZE_THRESHOLD,
          preferred,
          viewport,
          obstacles,
          font,
        });
  syncNodeState(sigma, graph, 'hasLabelRoom', (id) => labelled.has(id));

  let hiddenCount = 0;
  for (const id of drawn.nodes) if (zoomHidden.has(id)) hiddenCount++;
  return hiddenCount;
}

/** Panels' boxes relative to the map's container, where sigma's viewport coordinates start. */
function panelBoxes(container: DOMRect, panels: readonly (DOMRect | null)[]): Box[] {
  return panels
    .filter((panel) => panel !== null)
    .map((panel) => ({
      left: panel.left - container.left,
      top: panel.top - container.top,
      right: panel.right - container.left,
      bottom: panel.bottom - container.top,
    }));
}

/**
 * Where a node is on screen. Read from the graph rather than from sigma's display
 * data, which it copies whole for each node asked about: too slow for every node
 * on every frame.
 */
function drawnNode(sigma: MapSigma, id: string, attributes: MapNodeAttributes): DrawnNode {
  const { x, y } = sigma.graphToViewport(attributes);
  return { id, tier: attributes.tier, x, y, radius: sigma.scaleSize(attributes.size) };
}

/** Loads the portraits of the nodes in view; those loaded before stay. */
function loadPortraits(sigma: MapSigma, graph: MapGraph): void {
  const drawn: DrawnNode[] = [];
  graph.forEachNode((id, attributes) => {
    const state = sigma.getNodeState(id);
    if (state.hasPortrait || state.isHidden) return;
    if (state.isZoomHidden && !state.isHighlighted) return;
    drawn.push(drawnNode(sigma, id, attributes));
  });
  const inView = portraitsInView(drawn, sigma.getDimensions());
  if (inView.length > 0) sigma.setNodesState(inView, { hasPortrait: true });
}

/**
 * Sets a boolean node state on exactly the nodes `isOn` picks, touching only
 * those whose state changes: sigma works out every touched node's look anew, and
 * each change makes it render again.
 */
function syncNodeState(
  sigma: MapSigma,
  graph: MapGraph,
  key: 'isHidden' | 'isHighlighted' | 'isZoomHidden' | 'hasLabelRoom',
  isOn: (id: string) => boolean,
): void {
  const changed = graph.filterNodes((id) => Boolean(sigma.getNodeState(id)[key]) !== isOn(id));
  const [turnOn, turnOff] = partition(changed, isOn);
  if (turnOn.length > 0) sigma.setNodesState(turnOn, { [key]: true });
  if (turnOff.length > 0) sigma.setNodesState(turnOff, { [key]: false });
}

/** syncNodeState for edges. */
function syncEdgeState(
  sigma: MapSigma,
  graph: MapGraph,
  key: 'isHidden' | 'isHighlighted' | 'isZoomHidden',
  isOn: (id: string) => boolean,
): void {
  const changed = graph.filterEdges((id) => Boolean(sigma.getEdgeState(id)[key]) !== isOn(id));
  const [turnOn, turnOff] = partition(changed, isOn);
  if (turnOn.length > 0) sigma.setEdgesState(turnOn, { [key]: true });
  if (turnOff.length > 0) sigma.setEdgesState(turnOff, { [key]: false });
}

/** The IDs `isOn` picks, then the rest. */
function partition(ids: readonly string[], isOn: (id: string) => boolean): [string[], string[]] {
  const on: string[] = [];
  const off: string[] = [];
  for (const id of ids) (isOn(id) ? on : off).push(id);
  return [on, off];
}

/** What the map draws: the visible thinkers and relations, and any concepts shown among them. */
interface Drawn {
  nodes: ReadonlySet<string>;
  edges: readonly { id: string; source: string; target: string }[];
}

function drawnOf(visible: Visible, concepts: ConceptOverlay | null): Drawn {
  if (!concepts) return { nodes: visible.thinkers, edges: visible.edges };
  return {
    nodes: new Set([...visible.thinkers, ...concepts.concepts]),
    edges: [
      ...visible.edges,
      ...concepts.links.map(({ id, thinker, concept }) => ({
        id,
        source: thinker,
        target: concept,
      })),
    ],
  };
}

function hideAllBut(sigma: MapSigma, graph: MapGraph, drawn: Drawn): void {
  const visibleEdges = new Set(drawn.edges.map((edge) => edge.id));
  syncNodeState(sigma, graph, 'isHidden', (id) => !drawn.nodes.has(id));
  syncEdgeState(sigma, graph, 'isHidden', (id) => !visibleEdges.has(id));
}

/**
 * Lights up, in order of precedence: the hovered node's neighbourhood, the
 * path, or the selected thinker's or concept's neighbourhood. Everything else is
 * dimmed. Only the relations and concept links drawn count.
 */
function highlight(
  sigma: MapSigma,
  graph: MapGraph,
  drawn: Drawn,
  hoveredId: string | null,
  path: PathStep[] | null,
  selectedId: string | null,
): void {
  const litNodes = new Set<string>();
  const litEdges = new Set<string>();
  const centre = highlightCentre(hoveredId, path, selectedId);
  const lightNeighbourhood = (id: string) => {
    if (!drawn.nodes.has(id)) return;
    litNodes.add(id);
    for (const edge of drawn.edges) {
      if (edge.source !== id && edge.target !== id) continue;
      litEdges.add(edge.id);
      litNodes.add(edge.source).add(edge.target);
    }
  };

  if (centre) lightNeighbourhood(centre);
  else if (path) {
    for (const step of path) {
      litNodes.add(step.from).add(step.to);
      litEdges.add(step.edge.id);
    }
  }

  syncNodeState(sigma, graph, 'isHighlighted', (id) => litNodes.has(id));
  syncEdgeState(sigma, graph, 'isHighlighted', (id) => litEdges.has(id));
}

/**
 * The node whose neighbourhood is lit up: the hovered one, else the selected
 * one unless a path is shown, which takes its place.
 */
function highlightCentre(
  hoveredId: string | null,
  path: PathStep[] | null,
  selectedId: string | null,
): string | null {
  if (hoveredId) return hoveredId;
  if (path && path.length > 0) return null;
  return selectedId;
}

function obstacleRects(refs: readonly RefObject<HTMLElement | null>[]): (DOMRect | null)[] {
  return refs.map((ref) => ref.current?.getBoundingClientRect() ?? null);
}

/**
 * Moves the camera so the given nodes fill the part of the map the obstacles
 * leave visible, between the camera ratios `ratios.min` and `ratios.max`. A
 * single node is zoomed in on, to at least `ratios.single`, instead.
 */
function fitCamera(
  sigma: MapSigma,
  nodeIds: readonly string[],
  obstacles: readonly (DOMRect | null)[],
  ratios: { single: number; min: number; max: number },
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

  let ratio = Math.min(camera.ratio, ratios.single);
  if (points.length > 1) {
    // Measure the group on screen at ratio 1; its size on screen scales with 1 / ratio.
    const cameraState = { ...camera.getState(), ...middle, ratio: 1 };
    const lowOnScreen = sigma.framedGraphToViewport(low, { cameraState });
    const highOnScreen = sigma.framedGraphToViewport(high, { cameraState });
    const needed = Math.max(
      Math.abs(highOnScreen.x - lowOnScreen.x) / Math.max(area.width, 1),
      Math.abs(highOnScreen.y - lowOnScreen.y) / Math.max(area.height, 1),
    );
    ratio = Math.min(Math.max(needed, ratios.min), ratios.max);
  }

  moveCamera(sigma, middle, ratio, area);
}

/**
 * Centres the given nodes in the visible area at `pixelsPerUnit`, however much
 * of them that shows.
 */
function openAtScale(
  sigma: MapSigma,
  nodeIds: readonly string[],
  obstacles: readonly (DOMRect | null)[],
  pixelsPerUnit: number,
): void {
  const points = nodeIds.flatMap((id) => sigma.getNodeDisplayData(id) ?? []);
  if (points.length === 0) return;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const middle = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const container = sigma.getContainer().getBoundingClientRect();
  moveCamera(sigma, middle, ratioAtScale(sigma, pixelsPerUnit), visibleArea(container, obstacles));
}

/** The camera ratio at which one layout unit is `pixelsPerUnit` pixels long on screen. */
function ratioAtScale(sigma: MapSigma, pixelsPerUnit: number): number {
  // Measure one layout unit on screen at ratio 1; on screen it scales with 1 / ratio.
  const cameraState = { ...sigma.getCamera().getState(), ratio: 1 };
  const origin = sigma.graphToViewport({ x: 0, y: 0 }, { cameraState });
  const unit = sigma.graphToViewport({ x: 1, y: 0 }, { cameraState });
  return Math.hypot(unit.x - origin.x, unit.y - origin.y) / pixelsPerUnit;
}

/** Animates the camera to `ratio` with `middle` (framed graph coordinates) at the centre of `area`. */
function moveCamera(sigma: MapSigma, middle: Position, ratio: number, area: Rect): void {
  const camera = sigma.getCamera();
  // With the camera centred on the point, find where the target screen point falls;
  // shifting the camera by the opposite amount puts the point on the target.
  const centred = { ...camera.getState(), ...middle, ratio };
  const target = { x: area.left + area.width / 2, y: area.top + area.height / 2 };
  const targetInGraph = sigma.viewportToFramedGraph(target, { cameraState: centred });
  void camera.animate(
    { x: 2 * middle.x - targetInGraph.x, y: 2 * middle.y - targetInGraph.y, ratio },
    { duration: animationMs(CAMERA_ANIMATION_MS) },
  );
}

/** Century gridlines, school lane labels and the time slider's year, following the camera. */
function TimelineAxis({
  sigma,
  timeline,
  year,
  look,
}: {
  sigma: MapSigma;
  timeline: TimelineLayout;
  year: number | null;
  look: MapLook;
}) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const onRender = () => redraw((count) => count + 1);
    sigma.on('afterRender', onRender);
    return () => {
      sigma.off('afterRender', onRender);
    };
  }, [sigma]);

  const ticks = centuryTicks(timeline.yearRange.first, timeline.yearRange.last).map((year) => ({
    year,
    x: sigma.graphToViewport({ x: yearToX(year), y: 0 }).x,
  }));
  const shownYears = new Set(spacedTicks(ticks, MIN_TICK_SPACING));
  const lanes = timeline.lanes.map((lane) => ({
    ...lane,
    anchor: sigma.graphToViewport({ x: lane.startX, y: lane.y }),
  }));
  const shownLanes = placeLabels(
    // School lanes before the catch-all "No school" ones.
    [...lanes]
      .sort((left, right) => Number(isUnaffiliated(left.id)) - Number(isUnaffiliated(right.id)))
      .map((lane) => ({ id: lane.id, box: laneLabelBox(lane.label, lane.anchor, look) })),
  );
  return (
    <div className="timeline-axis" aria-hidden="true">
      {year !== null && (
        <div
          className="timeline-year"
          style={{ left: sigma.graphToViewport({ x: yearToX(year), y: 0 }).x }}
        />
      )}
      {ticks
        .filter((tick) => shownYears.has(tick.year))
        .map(({ year, x }) => (
          <div key={year} className="timeline-tick" style={{ left: x }}>
            <span>{formatDate({ year })}</span>
          </div>
        ))}
      {lanes
        .filter((lane) => shownLanes.has(lane.id))
        .map((lane) => (
          <div
            key={lane.id}
            className="timeline-lane"
            style={{ left: lane.anchor.x, top: lane.anchor.y }}
          >
            {lane.label}
          </div>
        ))}
    </div>
  );
}

/** Map units measured to find how the camera maps them to the screen; large, so rounding does not show. */
const TRANSFORM_SPAN = 10_000;

/** The land, drawn in map units and moved with the camera by one SVG transform. */
function LandOutline({ sigma, path }: { sigma: MapSigma; path: string }) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const onRender = () => redraw((count) => count + 1);
    sigma.on('afterRender', onRender);
    return () => {
      sigma.off('afterRender', onRender);
    };
  }, [sigma]);

  // Map units to screen pixels is affine (the camera does not rotate here), so
  // three points fix it.
  const origin = sigma.graphToViewport({ x: 0, y: 0 });
  const east = sigma.graphToViewport({ x: TRANSFORM_SPAN, y: 0 });
  const north = sigma.graphToViewport({ x: 0, y: TRANSFORM_SPAN });
  const matrix = [
    (east.x - origin.x) / TRANSFORM_SPAN,
    (east.y - origin.y) / TRANSFORM_SPAN,
    (north.x - origin.x) / TRANSFORM_SPAN,
    (north.y - origin.y) / TRANSFORM_SPAN,
    origin.x,
    origin.y,
  ];
  return (
    <svg className="land-outline" aria-hidden="true">
      <path d={path} transform={`matrix(${matrix.join(' ')})`} />
    </svg>
  );
}

/**
 * Names the birthplaces under their thinkers, once zoomed in on a region. A
 * label is left out when none of its thinkers is drawn at this zoom, or when it
 * would overlap a thinker, a thinker's name, or the label of a place where more
 * of the thinkers shown were born.
 */
function PlaceLabels({
  sigma,
  places,
  look,
}: {
  sigma: MapSigma;
  places: readonly Place[];
  look: MapLook;
}) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const onRender = () => redraw((count) => count + 1);
    sigma.on('afterRender', onRender);
    return () => {
      sigma.off('afterRender', onRender);
    };
  }, [sigma]);

  const pixelsPerDegree =
    sigma.graphToViewport({ x: UNITS_PER_DEGREE, y: 0 }).x -
    sigma.graphToViewport({ x: 0, y: 0 }).x;
  if (pixelsPerDegree < MIN_PLACE_LABEL_PIXELS_PER_DEGREE) return null;

  const viewport = sigma.getDimensions();
  const thinkerBoxes: Box[] = [];
  const labels: { id: string; name: string; box: Box }[] = [];
  for (const place of places) {
    const drawn = place.thinkers.flatMap((id) => drawnThinker(sigma, id, look.label) ?? []);
    if (drawn.length === 0) continue;
    for (const thinker of drawn) {
      thinkerBoxes.push(thinker.disc);
      if (thinker.name) thinkerBoxes.push(thinker.name);
    }
    const box = placeLabelBox(
      place.name,
      drawn.map(({ disc }) => disc),
      look,
    );
    const onScreen =
      box.right > 0 && box.left < viewport.width && box.bottom > 0 && box.top < viewport.height;
    if (onScreen) labels.push({ id: place.id, name: place.name, box });
  }
  const shown = placeLabels(labels, { gap: PLACE_LABEL_GAP, obstacles: thinkerBoxes });
  return (
    <div className="place-labels" aria-hidden="true">
      {labels
        .filter((label) => shown.has(label.id))
        .map(({ id, name, box }) => (
          <div key={id} className="place-label" style={{ left: box.left, top: box.top }}>
            {name}
          </div>
        ))}
    </div>
  );
}

/**
 * The screen boxes of a thinker's circle and, when drawn, their name; null when
 * the thinker is not drawn at this zoom.
 */
function drawnThinker(
  sigma: MapSigma,
  id: string,
  font: LabelFont,
): { disc: Box; name: Box | null } | null {
  const state = sigma.getNodeState(id);
  if (state.isZoomHidden && !state.isHighlighted) return null;
  const data = sigma.getNodeDisplayData(id);
  if (!data) return null;
  const node = {
    ...sigma.framedGraphToViewport(data),
    radius: sigma.scaleSize(data.size),
    label: sigma.getGraph().getNodeAttribute(id, 'label'),
  };
  // Generous: a name that may be drawn, hovered or lit up, keeps its room.
  const named = state.hasLabelRoom || state.isHighlighted || state.isHovered;
  return { disc: discBox(node), name: named ? labelBox(node, font) : null };
}

/** Where a place label is drawn: centred under the thinkers born there. */
function placeLabelBox(
  name: string,
  thinkers: readonly Box[],
  { sansFamily, textScale }: MapLook,
): Box {
  const text = name.toUpperCase();
  const font = `600 ${PLACE_LABEL_SIZE * textScale}px ${sansFamily}`;
  const width = textWidth(text, font) + PLACE_LABEL_LETTER_SPACING * textScale * text.length;
  const middle =
    (Math.min(...thinkers.map(({ left }) => left)) +
      Math.max(...thinkers.map(({ right }) => right))) /
    2;
  const top = Math.max(...thinkers.map(({ bottom }) => bottom)) + PLACE_LABEL_OFFSET;
  return {
    left: middle - width / 2,
    top,
    right: middle + width / 2,
    bottom: top + PLACE_LABEL_HEIGHT * textScale,
  };
}

function isUnaffiliated(laneId: string): boolean {
  return laneId.startsWith(`${UNAFFILIATED_LANE}:`);
}

/** Where a lane label is drawn: to the left of its anchor, centred on it (see `.timeline-lane`). */
function laneLabelBox(name: string, anchor: Position, { label, textScale }: MapLook): Box {
  const right = anchor.x - LANE_LABEL_OFFSET * textScale;
  const halfHeight = (LANE_LABEL_HEIGHT * textScale) / 2;
  const font = `italic ${LANE_LABEL_SIZE * textScale}px ${label.family}`;
  return {
    left: right - textWidth(name, font),
    top: anchor.y - halfHeight,
    right,
    bottom: anchor.y + halfHeight,
  };
}
