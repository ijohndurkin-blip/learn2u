import { useReducer } from 'react';

export interface PlacementState<S extends string> {
  slots: Record<S, string | null>;
  selected: string | null;
}

type Action<S extends string> =
  | { type: 'select'; tile: string | null }
  | { type: 'place'; tile: string; slot: S }
  | { type: 'remove'; slot: S }
  | { type: 'reset'; slots: S[] };

function emptySlots<S extends string>(ids: readonly S[]): Record<S, string | null> {
  return Object.fromEntries(ids.map((id) => [id, null])) as Record<S, string | null>;
}

function reducer<S extends string>(state: PlacementState<S>, action: Action<S>): PlacementState<S> {
  switch (action.type) {
    case 'select':
      return { ...state, selected: action.tile };
    case 'place': {
      const slots = { ...state.slots };
      // A tile can only be in one slot at a time.
      for (const id of Object.keys(slots) as S[]) if (slots[id] === action.tile) slots[id] = null;
      slots[action.slot] = action.tile; // any tile already there goes back to the bank
      return { slots, selected: null };
    }
    case 'remove':
      return { slots: { ...state.slots, [action.slot]: null }, selected: null };
    case 'reset':
      return { slots: emptySlots(action.slots), selected: null };
  }
}

/**
 * One source of truth for which tile is in which slot. Both input methods feed it:
 * dragging (useDrag) and tap-a-tile-then-tap-a-slot.
 */
export function useTilePlacement<S extends string>(slotIds: readonly S[]) {
  const [state, dispatch] = useReducer(reducer<S>, undefined, () => ({
    slots: emptySlots(slotIds),
    selected: null,
  }));
  const placedTiles = new Set(Object.values(state.slots).filter((t): t is string => t != null));
  return {
    state,
    placedTiles,
    select: (tile: string | null) => dispatch({ type: 'select', tile }),
    place: (tile: string, slot: S) => dispatch({ type: 'place', tile, slot }),
    remove: (slot: S) => dispatch({ type: 'remove', slot }),
    reset: () => dispatch({ type: 'reset', slots: [...slotIds] }),
  };
}
