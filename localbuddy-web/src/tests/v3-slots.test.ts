import { expect, it } from 'vitest';
import { availableV3Starts } from '../lib/supabaseV3';

it('offers only starts with all requested hourly slots, in chronological order', () => {
  const slots = [
    { start_at: '2027-01-02T09:00:00+07:00' },
    { start_at: '2027-01-02T06:00:00+07:00' },
    { start_at: '2027-01-02T00:00:00Z' },
    { start_at: '2027-01-02T10:00:00+07:00' },
  ];
  expect(availableV3Starts(slots, 2)).toEqual(['2027-01-02T06:00:00+07:00', '2027-01-02T09:00:00+07:00']);
  expect(availableV3Starts(slots, 3)).toEqual([]);
});
