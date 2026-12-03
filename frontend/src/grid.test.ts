import { describe, expect, it } from 'vitest';
import { correctCells, wrongCells } from './grid';

describe('multiplication grid highlighting', () => {
  it('uses the original factor when possible and keeps rectangle cells', () => {
    expect(wrongCells(12, 4, 4, 10)).toHaveLength(12);
    expect(wrongCells(12, 4, 4, 10).slice(0, 4)).toEqual([0, 1, 2, 10]);
  });
  it('uses a non-unit factorization or consecutive cells', () => {
    expect(wrongCells(10, 3, 3, 10)).toEqual([0, 1, 2, 3, 4, 10, 11, 12, 13, 14]);
    expect(wrongCells(17, 3, 4, 10)).toEqual(Array.from({ length: 17 }, (_, i) => i));
  });
  it('fills the grid when the answer exceeds capacity and respects grid coordinates', () => {
    expect(wrongCells(101, 2, 3, 10)).toHaveLength(100);
    expect(correctCells(2, 3, 5)).toEqual([0, 1, 2, 5, 6, 7]);
  });
});
