/** Linear-time sliding extrema. Clipped windows are equivalent to edge replication for min/max. */
function extremaPass(input: Float32Array, width: number, height: number, radius: number, maximum: boolean, horizontal: boolean): Float32Array {
  const out = new Float32Array(input.length);
  const length = horizontal ? width : height, lines = horizontal ? height : width;
  const deque = new Int32Array(length);
  const at = (line: number, index: number) => horizontal ? line * width + index : index * width + line;
  for (let line = 0; line < lines; line++) {
    let head = 0, tail = 0, end = 0;
    for (let index = 0; index < length; index++) {
      const right = Math.min(length - 1, index + radius);
      for (; end <= right; end++) {
        const value = input[at(line, end)];
        while (tail > head && (maximum ? input[at(line, deque[tail - 1])] <= value : input[at(line, deque[tail - 1])] >= value)) tail--;
        deque[tail++] = end;
      }
      while (deque[head] < Math.max(0, index - radius)) head++;
      out[at(line, index)] = input[at(line, deque[head])];
    }
  }
  return out;
}

export function grayExtrema(input: Float32Array, width: number, height: number, radius: number, maximum: boolean): Float32Array {
  return extremaPass(extremaPass(input, width, height, radius, maximum, true), width, height, radius, maximum, false);
}

/** Sliding 8-bit histogram, keeping the median rank as the window moves. */
function medianPass(input: Float32Array, width: number, height: number, radius: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(input.length);
  const length = horizontal ? width : height, lines = horizontal ? height : width;
  const at = (line: number, index: number) => horizontal ? line * width + index : index * width + line;
  for (let line = 0; line < lines; line++) {
    const histogram = new Int32Array(256);
    let end = -1, start = 0, total = 0, median = 0, below = 0;
    const value = (index: number) => Math.max(0, Math.min(255, Math.round(input[at(line, index)])));
    for (let index = 0; index < length; index++) {
      const left = Math.max(0, index - radius), right = Math.min(length - 1, index + radius);
      while (start < left) {
        const v = value(start++); histogram[v]--; total--; if (v < median) below--;
      }
      while (end < right) {
        const v = value(++end); histogram[v]++; total++; if (v < median) below++;
      }
      const rank = Math.floor(total / 2);
      while (below > rank) { median--; below -= histogram[median]; }
      while (below + histogram[median] <= rank) { below += histogram[median++]; }
      out[at(line, index)] = median;
    }
  }
  return out;
}

/** Separable median background: removes narrow strokes while retaining broad material fields. */
export function medianBackground(input: Float32Array, width: number, height: number, radius: number): Float32Array {
  return medianPass(medianPass(input, width, height, radius, true), width, height, radius, false);
}
