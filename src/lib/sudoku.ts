function count(board: number[]): number {
  const pos = board.indexOf(0);
  if (pos < 0) return 1;
  let total = 0;
  for (let digit = 1; digit <= 4 && total < 2; digit++) {
    if (board.some((n, i) => n === digit && (
      (i >> 2) === (pos >> 2) || i % 4 === pos % 4 || (i & 10) === (pos & 10)
    ))) continue;
    board[pos] = digit;
    total += count(board);
    board[pos] = 0;
  }
  return total;
}

export function sudoku(day: string) {
  let seed = Number(day.replace(/-/g, ''));
  function shuffle(list: number[]) {
    for (let i = list.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const digits = shuffle([1, 2, 3, 4]);
  const solution = Array.from('1234341221434321', n => digits[Number(n)-1]);
  const clues = solution.slice();
  for (const i of shuffle([...solution.keys()])) {
    clues[i] = 0;
    if (count(clues) !== 1) clues[i] = solution[i];
    if (clues.filter(Boolean).length === 6) break;
  }
  return { clues, solution };
}
