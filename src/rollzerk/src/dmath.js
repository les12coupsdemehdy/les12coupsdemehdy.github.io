// Fonctions mathématiques faites uniquement de + - * / et sqrt : mêmes bits sur tous les navigateurs et sur le serveur.
// (Math.sin, Math.hypot, etc. peuvent différer d'un moteur à l'autre, ce qui ferait diverger une course rejouée.)
export const PI = 3.141592653589793, TAU = 6.283185307179586;
export const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
export function sin(x) { x -= TAU * Math.floor(x / TAU + .5); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const y = x * x; return x * (1 + y * (-1/6 + y * (1/120 + y * (-1/5040 + y * (1/362880 + y * (-1/39916800 + y / 6227020800)))))); }
export const cos = x => sin(x + PI / 2);
function atan(z) { let n = 0; while (z > .2) { z = z / (1 + Math.sqrt(1 + z * z)); n++; } const y = z * z; let r = z * (1 - y * (1/3 - y * (1/5 - y * (1/7 - y * (1/9 - y * (1/11 - y / 13)))))); while (n--) r *= 2; return r; }
export function atan2(y, x) { if (x === 0 && y === 0) return 0; const a = Math.abs(x), b = Math.abs(y); let r = a >= b ? atan(b / a) : PI / 2 - atan(a / b); if (x < 0) r = PI - r; return y < 0 ? -r : r; }
