export type ComparisonUiState =
  | 'empty'
  | 'compact'
  | 'expanded'
  | 'minimized'
  | 'dismissed'
  | 'modal_open'
  | 'full_page'
  | 'suspended';

export interface ComparisonMachineSnapshot {
  state: ComparisonUiState;
  previousState: ComparisonUiState | null;
}

export type ComparisonMachineAction =
  | { type: 'SELECT_ITEM'; count: number }
  | { type: 'REMOVE_ITEM'; count: number }
  | { type: 'EXPAND_DOCK' }
  | { type: 'COLLAPSE_DOCK' }
  | { type: 'MINIMIZE' }
  | { type: 'DISMISS' }
  | { type: 'OPEN_MODAL'; count: number }
  | { type: 'CLOSE_MODAL' }
  | { type: 'MINIMIZE_MODAL' }
  | { type: 'RESTORE'; count: number }
  | { type: 'ENTER_FULL_PAGE' }
  | { type: 'LEAVE_FULL_PAGE'; count: number }
  | { type: 'SUSPEND' }
  | { type: 'RESUME'; count: number }
  | { type: 'CLEAR' };

export const INITIAL_COMPARISON_SNAPSHOT: ComparisonMachineSnapshot = {
  state: 'empty',
  previousState: null,
};

/**
 * Pure state machine for the Unified Comparison Experience V4.1.
 * Guarantees distinct behavior between `minimized` (compact restore indicator),
 * `dismissed` (hidden without losing selection or reopening involuntarily),
 * and `suspended` (temporarily hidden while a higher-priority surface is active).
 */
export function transitionComparisonState(
  current: ComparisonMachineSnapshot,
  action: ComparisonMachineAction
): ComparisonMachineSnapshot {
  switch (action.type) {
    case 'CLEAR':
      return { state: 'empty', previousState: null };

    case 'SELECT_ITEM':
      if (action.count <= 0) return { state: 'empty', previousState: null };
      if (current.state === 'modal_open' || current.state === 'full_page') {
        return current;
      }
      return { state: 'compact', previousState: current.state };

    case 'REMOVE_ITEM':
      if (action.count <= 0) return { state: 'empty', previousState: null };
      if (current.state === 'modal_open' && action.count < 2) {
        return { state: 'compact', previousState: 'modal_open' };
      }
      return current;

    case 'EXPAND_DOCK':
      if (current.state === 'empty') return current;
      return { state: 'expanded', previousState: current.state };

    case 'COLLAPSE_DOCK':
      if (current.state === 'empty') return current;
      return { state: 'compact', previousState: current.state };

    case 'MINIMIZE':
    case 'MINIMIZE_MODAL':
      if (current.state === 'empty') return current;
      return { state: 'minimized', previousState: current.state };

    case 'DISMISS':
    case 'CLOSE_MODAL':
      if (current.state === 'empty') return current;
      return { state: 'dismissed', previousState: current.state };

    case 'OPEN_MODAL':
      if (action.count < 2) return current;
      return { state: 'modal_open', previousState: current.state };

    case 'RESTORE':
      if (action.count <= 0) return { state: 'empty', previousState: null };
      return { state: 'compact', previousState: current.state };

    case 'ENTER_FULL_PAGE':
      return { state: 'full_page', previousState: current.state };

    case 'LEAVE_FULL_PAGE':
      if (action.count <= 0) return { state: 'empty', previousState: null };
      return { state: 'minimized', previousState: 'full_page' };

    case 'SUSPEND':
      if (current.state === 'empty' || current.state === 'suspended') return current;
      return { state: 'suspended', previousState: current.state };

    case 'RESUME': {
      if (action.count <= 0) return { state: 'empty', previousState: null };
      if (current.state !== 'suspended') return current;
      const target =
        current.previousState &&
        current.previousState !== 'suspended' &&
        current.previousState !== 'empty'
          ? current.previousState
          : 'compact';
      return { state: target, previousState: 'suspended' };
    }

    default:
      return current;
  }
}

