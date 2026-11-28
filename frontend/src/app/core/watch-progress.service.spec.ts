// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WatchProgressService } from './watch-progress.service';

describe('WatchProgressService history', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('returns the newest watched entries first', () => {
    const service = new WatchProgressService();
    vi.spyOn(Date, 'now').mockReturnValueOnce(100).mockReturnValueOnce(200);
    service.update(10, 1, 20, 100);
    service.update(11, 2, 40, 100);

    expect(service.history().map(entry => entry.lessonId)).toEqual([11, 10]);
  });
});
