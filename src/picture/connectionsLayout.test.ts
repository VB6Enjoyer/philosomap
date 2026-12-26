import { describe, expect, it } from 'vitest';
import type { Box } from '../map/labelPlacement.ts';
import {
  layoutConnections,
  linkBox,
  type PictureGroup,
  type PictureLink,
} from './connectionsLayout.ts';

const CENTRE = { halfWidth: 90, halfHeight: 110 };
const FONT = 'Georgia, serif';

function link(id: string, tier = 4, year?: number): PictureLink {
  return {
    node: { id, name: `Name of ${id}`, tier, year, color: '#fff', image: null, shape: 'circle' },
    confidence: 'documented',
  };
}

function group(label: string, links: PictureLink[]): PictureGroup {
  return { label, color: '#888', links };
}

function overlaps(first: Box, second: Box): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

const crowd = (name: string, count: number) =>
  Array.from({ length: count }, (_, position) => link(`${name}-${position}`, (position % 4) + 1));

describe('layoutConnections', () => {
  const groups = [group('Taught', crowd('student', 3)), group('Influenced', crowd('heir', 120))];

  it('gives every connection, heading and the middle a place of its own', () => {
    const { links, headings } = layoutConnections(groups, CENTRE, FONT);
    expect(links).toHaveLength(123);
    const middle = { left: -90, right: 90, top: -110, bottom: 110 };
    const boxes = [
      middle,
      ...headings.map(({ box }) => box),
      ...links.map((one) => linkBox(one, FONT)),
    ];
    boxes.forEach((box, position) => {
      expect(boxes.slice(position + 1).some((other) => overlaps(box, other))).toBe(false);
    });
  });

  it('covers all of it with its bounds', () => {
    const { links, bounds } = layoutConnections(groups, CENTRE, FONT);
    for (const one of links) {
      const box = linkBox(one, FONT);
      expect(box.left).toBeGreaterThanOrEqual(bounds.left);
      expect(box.right).toBeLessThanOrEqual(bounds.right);
      expect(box.top).toBeGreaterThanOrEqual(bounds.top);
      expect(box.bottom).toBeLessThanOrEqual(bounds.bottom);
    }
  });

  it('puts the more canonical nearer the middle', () => {
    const { links } = layoutConnections(groups, CENTRE, FONT);
    const distance = (tier: number) => {
      const distances = links
        .filter(({ node }) => node.tier === tier)
        .map(({ x, y }) => Math.hypot(x, y));
      return distances.reduce((sum, one) => sum + one, 0) / distances.length;
    };
    expect(distance(1)).toBeLessThan(distance(2));
    expect(distance(2)).toBeLessThan(distance(4));
  });

  it('goes round a sector from the earliest born to the latest, those without a year last', () => {
    const links = [link('unknown'), link('late', 4, 1900), link('early', 4, -400)];
    const placed = layoutConnections([group('Influenced', links)], CENTRE, FONT).links;
    // Clockwise from the top.
    const turn = (id: string) => {
      const { x, y } = placed.find(({ node }) => node.id === id)!;
      return (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
    };
    expect(turn('early')).toBeLessThan(turn('late'));
    expect(turn('late')).toBeLessThan(turn('unknown'));
  });

  it('says how many each kind of relation has', () => {
    const { headings } = layoutConnections(groups, CENTRE, FONT);
    expect(headings.map(({ text }) => text)).toEqual(['Taught (3)', 'Influenced (120)']);
  });

  it('leaves the middle alone for an entry without connections', () => {
    expect(layoutConnections([], CENTRE, FONT)).toEqual({
      links: [],
      headings: [],
      bounds: { left: -90, top: -110, right: 90, bottom: 110 },
    });
  });
});
