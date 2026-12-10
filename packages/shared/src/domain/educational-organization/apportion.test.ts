import { describe, expect, it } from 'vitest';
import { apportion } from './apportion';

describe('apportion (largest remainder)', () => {
  it('apportion(150, [84, 28, 16, 12]) -> [90, 30, 17, 13]', () => {
    expect(apportion(150, [84, 28, 16, 12])).toEqual([90, 30, 17, 13]);
  });

  it('apportion(7, [1, 1, 1]) -> [3, 2, 2]', () => {
    expect(apportion(7, [1, 1, 1])).toEqual([3, 2, 2]);
  });

  it('apportion(5, [0, 0]) -> [5, 0]', () => {
    expect(apportion(5, [0, 0])).toEqual([5, 0]);
  });

  it('apportion(0, [3, 4]) -> [0, 0]', () => {
    expect(apportion(0, [3, 4])).toEqual([0, 0]);
  });
});
