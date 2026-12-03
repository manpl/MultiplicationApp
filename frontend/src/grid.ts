export type CellTone = 'correct' | 'wrong' | 'revealed' | null;

export function wrongCells(answer: number, a: number, b: number, max: number): number[] {
  const capacity = max * max;
  if (answer <= 0) return [];
  if (answer > capacity) return Array.from({ length: capacity }, (_, i) => i);
  let rows = 0;
  let cols = 0;
  for (const factor of [a, b]) {
    if (answer % factor === 0 && answer / factor > 1 && answer / factor <= max) {
      rows = factor; cols = answer / factor; break;
    }
  }
  if (!rows) {
    for (let factor = 2; factor <= Math.sqrt(answer); factor += 1) {
      if (answer % factor === 0 && answer / factor <= max && factor <= max) { rows = factor; cols = answer / factor; break; }
    }
  }
  if (!rows) return Array.from({ length: Math.min(answer, capacity) }, (_, i) => i);
  const cells: number[] = [];
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) cells.push(row * max + col);
  return cells;
}

export function correctCells(a: number, b: number, max: number): number[] {
  const cells: number[] = [];
  for (let row = 0; row < a; row += 1) for (let col = 0; col < b; col += 1) cells.push(row * max + col);
  return cells;
}
