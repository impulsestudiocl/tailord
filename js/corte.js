// Geometría de la chaqueta. Unidades: decímetros. Cada pieza existe dos veces: plana sobre la mesa y puesta en el cuerpo.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from './three.module.min.js';

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const paso = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mez = (a, b, t) => a + (b - a) * t;
const tabla = (t) => (y) => { // interpola una tabla [[y, valor]...] ordenada de arriba abajo
  if (y >= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (y >= t[i][0]) return mez(t[i][1], t[i - 1][1], paso(t[i][0], t[i - 1][0], y));
  return t[t.length - 1][1];
};

const ancho = tabla([[0, 2.42], [-1.4, 2.26], [-2.5, 2.16], [-3.5, 2], [-4.3, 1.9], [-5.4, 2.05], [-6.6, 2.25], [-7.6, 2.34]]);
const fondo = tabla([[0, 1], [-1.2, 1.18], [-2.3, 1.3], [-3.5, 1.2], [-4.3, 1.12], [-5.4, 1.14], [-7.6, 1.2]]);
const hombro = (x) => .12 - .325 * Math.abs(x);
export const cuerpo = (x, y) => {
  const u = lim(Math.abs(x) / ancho(y)), s = lim((hombro(x) + .03 - y) / .9);
  return fondo(y) * Math.pow(1 - Math.pow(u, 2.5), 1 / 2.5) * Math.sqrt(1 - (1 - s) * (1 - s));
};

/* Curvas: puntos unidos por Catmull-Rom, muestreados a distancia pareja */
export function curva(p, n, recta) {
  const q = [];
  const g = (i) => p[lim(i, 0, p.length - 1)];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    q.push(b.map((_, j) => recta ? mez(b[j], c[j], t)
      : .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  q.push(p[p.length - 1]);
  const L = [0];
  for (let i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(...q[i].map((v, j) => v - q[i - 1][j])));
  const T = L[L.length - 1] || 1, r = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const s = T * k / n; while (i < L.length - 1 && L[i] < s) i++;
    const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
    r.push(q[i].map((v, j) => mez(q[i - 1][j], v, lim(t))));
  }
  return r;
}

function alBorde(b, x, y) { // distancia a una línea quebrada, tramo más cercano y posición en él
  let m = 1e9, k = 1, r = 0;
  for (let i = 1; i < b.length; i++) {
    const A = b[i - 1], B = b[i], ax = A[0], ay = A[1], dx = B[0] - ax, dy = B[1] - ay, q = dx * dx + dy * dy;
    let t = q ? ((x - ax) * dx + (y - ay) * dy) / q : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = x - ax - t * dx, v = y - ay - t * dy, d = u * u + v * v;
    if (d < m) { m = d; k = i; r = t; }
  }
  return [Math.sqrt(m), k, r];
}

/* Malla nu x nv a partir de posiciones puesta/plana. Calcula distancia al borde (tiza, costura) y largo del contorno. */
export function malla(nu, nv, puesta, plana, { cerrada = false, vuelta = false } = {}) {
  const P = [], F = [], UV = [], I = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, f = plana(u, v);
    P.push(...puesta(u, v)); F.push(f[0], f[1], f[2] || 0); UV.push(f[0], f[1]);
    if (i < nu && j < nv) { const a = j * w + i; vuelta ? I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) : I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  }
  const borde = [];
  const meter = (i, j) => { const k = (j * w + i) * 3; borde.push([F[k], F[k + 1]]); };
  for (let i = 0; i <= nu; i++) meter(i, 0);
  for (let j = 1; j <= nv; j++) meter(nu, j);
  for (let i = nu - 1; i >= 0; i--) meter(i, nv);
  for (let j = nv - 1; j > 0; j--) meter(0, j);
  borde.push(borde[0]);
  const L = [0]; for (let i = 1; i < borde.length; i++) L.push(L[i - 1] + Math.hypot(borde[i][0] - borde[i - 1][0], borde[i][1] - borde[i - 1][1]));
  const total = L[L.length - 1], E = [];
  for (let k = 0; k < F.length; k += 3) {
    const [m, i, t] = alBorde(borde, F[k], F[k + 1]);
    E.push(m, L[i - 1] + t * (L[i] - L[i - 1]), total);
  }
  const g = new BufferGeometry();
  g.setIndex(I);
  g.setAttribute('position', new Float32BufferAttribute(F, 3));
  g.setAttribute('uv', new Float32BufferAttribute(UV, 2));
  g.setAttribute('aBorde', new Float32BufferAttribute(E, 3));
  g.computeVertexNormals();
  const nPlana = g.attributes.normal.clone();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  if (cerrada) coser(g, nu, nv);
  g.morphAttributes.position = [new Float32BufferAttribute(F, 3)];
  g.morphAttributes.normal = [nPlana];
  g.userData.plana = F;
  return g;
}
function coser(g, nu, nv) { // une las normales donde el tubo se cierra
  const n = g.attributes.normal, a = new Vector3(), b = new Vector3(), w = nu + 1;
  for (let j = 0; j <= nv; j++) { a.fromBufferAttribute(n, j * w); b.fromBufferAttribute(n, j * w + nu); a.add(b).normalize(); n.setXYZ(j * w, a.x, a.y, a.z); n.setXYZ(j * w + nu, a.x, a.y, a.z); }
}

/* Parche de Coons: superficie entre cuatro curvas. arriba y abajo van de izquierda a derecha, los lados de arriba abajo. */
export function parche(arriba, abajo, izq, der, nu, nv, recta = {}) {
  const A = curva(arriba, nu, recta.arriba), B = curva(abajo, nu, recta.abajo), C = curva(izq, nv, recta.izq), D = curva(der, nv, recta.der);
  return (u, v) => {
    const i = Math.round(u * nu), j = Math.round(v * nv);
    return [0, 1].map((k) => (1 - v) * A[i][k] + v * B[i][k] + (1 - u) * C[j][k] + u * D[j][k]
      - ((1 - u) * (1 - v) * A[0][k] + u * (1 - v) * A[nu][k] + (1 - u) * v * B[0][k] + u * v * B[nu][k]));
  };
}

const ruido = (x, y) => Math.sin(x * 1.9 + y * .7) * .5 + Math.sin(x * .8 - y * 1.7 + 2) * .5;

/* Pieza que descansa sobre el cuerpo. alto(x, y, u, v) es la separación; el borde cae para dar grosor a la tela. */
export function sobreCuerpo(P, nu, nv, { alto = () => .04, caida = .035, plana }) {
  const lados = [];
  for (let i = 0; i <= nu; i++) lados.push(P(i / nu, 0));
  for (let j = 1; j <= nv; j++) lados.push(P(1, j / nv));
  for (let i = nu - 1; i >= 0; i--) lados.push(P(i / nu, 1));
  for (let j = nv - 1; j >= 0; j--) lados.push(P(0, j / nv));
  return malla(nu, nv, (u, v) => {
    const [x, y] = P(u, v);
    const d = alBorde(lados, x, y)[0];
    return [x, y, cuerpo(x, y) + alto(x, y, u, v) - caida * Math.exp(-d / .05)];
  }, (u, v) => plana(...P(u, v)));
}

/* Anillo del cuello, inclinado: más bajo adelante */
export const anillo = (a, rx, rz, yf, yb) => [rx * Math.sin(a), mez(yb, yf, (Math.cos(a) + 1) / 2), .08 + rz * Math.cos(a)];
export { mez, lim, ruido };
