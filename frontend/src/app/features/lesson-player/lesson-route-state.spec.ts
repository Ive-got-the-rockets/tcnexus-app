import { describe, expect, it } from 'vitest';
import { closeDestinationQuery, resumeTimeFromQuery } from './lesson-route-state';

describe('lesson route state', () => {
  it('does not turn a missing resume query parameter into a zero-second resume', () => {
    expect(resumeTimeFromQuery(null)).toBeNull();
  });

  it('preserves an explicit resume time, including zero', () => {
    expect(resumeTimeFromQuery('128.5')).toBe(128.5);
    expect(resumeTimeFromQuery('0')).toBe(0);
  });

  it('keeps the selected course level when closing the player', () => {
    expect(closeDestinationQuery('advanced')).toEqual({ level: 'advanced' });
    expect(closeDestinationQuery(null)).toEqual({});
  });
});
