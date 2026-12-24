/** Projection isométrique 2:1. La simulation reste dans le plan à plat. */
export function toScreen(x: number, y: number): { x: number; y: number } {
  return { x: x - y, y: (x + y) * 0.5 };
}

export function toWorld(sx: number, sy: number): { x: number; y: number } {
  return { x: sy + sx / 2, y: sy - sx / 2 };
}
