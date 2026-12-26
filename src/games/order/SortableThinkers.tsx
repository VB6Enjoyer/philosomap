import { useRef, useState, type PointerEvent } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import { ThinkerFace } from '../ThinkerFace.tsx';
import { moveTo } from './order.ts';

interface SortableThinkersProps {
  world: GraphIndex;
  ids: readonly string[];
  onChange: (ids: string[]) => void;
}

/** A list to put in order by dragging its rows, or with the two buttons on each of them. */
export function SortableThinkers({ world, ids, onChange }: SortableThinkersProps) {
  const list = useRef<HTMLOListElement>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const nameOf = (id: string) => world.thinkers.get(id)?.name ?? id;

  const startDrag = (event: PointerEvent, id: string) => {
    const target = event.target as Element;
    if (event.button !== 0 || target.closest('button')) return;
    // A finger anywhere else on the row scrolls the page.
    if (event.pointerType !== 'mouse' && !target.closest('.drag-handle')) return;
    // The list keeps hold of the pointer, since the rows change places under it.
    list.current?.setPointerCapture(event.pointerId);
    setDraggedId(id);
  };
  const drag = (event: PointerEvent) => {
    if (!draggedId || !list.current) return;
    const middles = [...list.current.children].map((row) => {
      const { top, height } = row.getBoundingClientRect();
      return top + height / 2;
    });
    const from = ids.indexOf(draggedId);
    const position = middles.filter(
      (middle, index) => index !== from && middle < event.clientY,
    ).length;
    if (position !== from) onChange(moveTo(ids, draggedId, position));
  };
  const step = (id: string, position: number) => {
    if (position < 0 || position >= ids.length) return;
    onChange(moveTo(ids, id, position));
    setMessage(`${nameOf(id)} is now ${position + 1} of ${ids.length}`);
  };

  return (
    <>
      <p className="games-note">First born</p>
      <ol
        ref={list}
        className="sortable"
        onPointerMove={drag}
        onPointerUp={() => setDraggedId(null)}
        onPointerCancel={() => setDraggedId(null)}
      >
        {ids.map((id, position) => (
          <li
            key={id}
            className={id === draggedId ? 'is-dragged' : undefined}
            onPointerDown={(event) => startDrag(event, id)}
          >
            <span className="drag-handle" aria-hidden="true">
              ⠿
            </span>
            <ThinkerFace index={world} thinker={world.thinkers.get(id)!} />
            <strong>{nameOf(id)}</strong>
            {/* Not disabled at the ends, where the button would lose the focus. */}
            <button
              type="button"
              aria-label={`Move ${nameOf(id)} up`}
              aria-disabled={position === 0}
              onClick={() => step(id, position - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Move ${nameOf(id)} down`}
              aria-disabled={position === ids.length - 1}
              onClick={() => step(id, position + 1)}
            >
              ↓
            </button>
          </li>
        ))}
      </ol>
      <p className="games-note">Last born</p>
      <p role="status" className="visually-hidden">
        {message}
      </p>
    </>
  );
}
