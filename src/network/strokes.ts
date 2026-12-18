export const PARALLEL_STEP = 0;
export const ARROW_LENGTH = 0;
export const ARROW_HALF_WIDTH = 0;

export function fanOffsets(lines: readonly { source: number; target: number }[]): Float64Array {
  return new Float64Array(lines.length);
}

export function lineShape(
  _ax: number,
  _ay: number,
  _bx: number,
  _by: number,
  _rim: number,
  _bent: number,
  out: Float64Array,
): boolean {
  out.fill(0);
  return false;
}
