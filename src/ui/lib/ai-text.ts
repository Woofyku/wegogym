import type { AiFailure } from '../../data/claude';

export const AI_FAILURE = {
  offline: 'Claude cannot be reached. Check your connection.',
  key: 'Claude refused this key. Check it in the settings.',
  credit: 'No credit left on your Claude account.',
  busy: 'Claude is busy. Try again in a moment.',
  'no-food': 'No food found on this photo.',
  failed: 'The photo could not be analysed.',
} as const satisfies Record<AiFailure, string>;
