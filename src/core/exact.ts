/**
 * Calculs au résultat identique dans tous les navigateurs. La norme laisse à chacun le dernier chiffre de `Math.sin`, `Math.hypot` et des autres :
 * cet écart suffit à changer l'issue d'un combat rejoué. Ici, seulement + − × ÷ et la racine carrée, dont le résultat est imposé.
 * Formules de fdlibm. Tout `src/core` passe par ce fichier.
 */
const HALF_PI = Math.PI / 2, PIO2_1 = 1.57079632673412561417, PIO2_1T = 6.07710050650619224932e-11, REST = 6.123233995736766e-17;

/** Sinus sur [−π/4, π/4] ; `y` est la queue de la réduction. */
function kSin(x: number, y: number): number {
  const z = x * x, v = z * x, r = 8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)));
  return x - (z * (0.5 * y - v * r) - y - v * -1.66666666666666324348e-1);
}

function kCos(x: number, y: number): number {
  const z = x * x, r = z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
  const hz = 0.5 * z, w = 1 - hz;
  return w + (1 - w - hz + (z * r - x * y));
}

/** Sinus de x + quart·π/2. */
function turn(x: number, quarter: number): number {
  const n = Math.round(x / HALF_PI), r = x - n * PIO2_1, w = n * PIO2_1T, y0 = r - w, y1 = r - y0 - w;
  switch ((((n + quarter) % 4) + 4) % 4) {
    case 0: return kSin(y0, y1);
    case 1: return kCos(y0, y1);
    case 2: return -kSin(y0, y1);
    default: return -kCos(y0, y1);
  }
}

export const sin = (x: number): number => turn(x, 0);
export const cos = (x: number): number => turn(x, 1);

const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2] as const;

/** Arc tangente d'un nombre positif. */
function atan(v: number): number {
  let x = v, hi = 0, lo = 0;
  if (v >= 2.4375) { x = -1 / v; hi = 1.57079632679489655800; lo = REST; }
  else if (v >= 1.1875) { x = (v - 1.5) / (1 + 1.5 * v); hi = 9.82793723247329054082e-1; lo = 1.39033110312309984516e-17; }
  else if (v >= 0.6875) { x = (v - 1) / (v + 1); hi = 7.85398163397448278999e-1; lo = 3.06161699786838301793e-17; }
  else if (v >= 0.4375) { x = (2 * v - 1) / (2 + v); hi = 4.63647609000806093515e-1; lo = 2.26987774529616870924e-17; }
  const z = x * x, w = z * z;
  const a = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10]))))), b = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  return hi === 0 ? x - x * (a + b) : hi - (x * (a + b) - lo - x);
}

export function atan2(y: number, x: number): number {
  const left = x < 0 || Object.is(x, -0);
  if (y === 0) return left ? (Object.is(y, -0) ? -Math.PI : Math.PI) : y;
  const angle = x === 0 ? HALF_PI : atan(Math.abs(y / x)), a = left ? Math.PI - (angle - 2 * REST) : angle;
  return y < 0 ? -a : a;
}

export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);

export function exp(x: number): number {
  if (x < -745) return 0;
  if (x > 709) return Infinity;
  const k = Math.round(x * 1.44269504088896338700), hi = x - k * 6.93147180369123816490e-1, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r;
  const c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.65339022054652515390e-6 + t * 4.13813679705723846039e-8))));
  let y = 1 - (lo - (r * c) / (2 - c) - hi);
  for (let i = Math.abs(k); i > 0; i--) y *= k > 0 ? 2 : 0.5;
  return y;
}
