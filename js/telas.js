// Telas dibujadas en código: un mosaico de tejido (relieve + tono) por cada tela de la lista de la sastrería.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from './three.module.min.js';

const N = 256;
let semilla = 7;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

const tejidos = {
  liso: (x, y) => ((x >> 1) + (y >> 1)) % 2 ? .75 : .35,
  sarga: (x, y) => .5 + .5 * Math.sin((x + y) * Math.PI / 4),
  espiga: (x, y) => { const c = Math.floor(x / 32) % 2, d = c ? x - y : x + y; return .5 + .5 * Math.sin(d * Math.PI / 4) - (x % 32 < 2 ? .35 : 0); },
  raso: (x, y) => .5 + .22 * Math.sin((x * .5 + y * 2) * Math.PI / 8),
};
const mezcla = { liso: .1, sarga: .2, espiga: .2, raso: .05 };

export function tejido(nombre, aniso) {
  const f = tejidos[nombre], h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x, y);
  const hacer = (pinta) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); pinta(im.data); g.putImageData(im, 0, 0); return c; };
  const vetas = Array.from({ length: N }, () => azar()); // hilos de tono distinto, como en la lana jaspeada
  const color = hacer((d) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, m = mezcla[nombre], v = 255 * Math.min(1, .86 + (h[y * N + x] - .5) * m * 1.4 + (vetas[x] - .5) * m * .22 + (vetas[(y * 7) % N] - .5) * m * .22 + (azar() - .5) * m * .7);
      d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255;
    }
  });
  const normal = hacer((d) => {
    const a = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4;
      d[k] = 127 + (a(x - 1, y) - a(x + 1, y)) * 90; d[k + 1] = 127 + (a(x, y - 1) - a(x, y + 1)) * -90; d[k + 2] = 235; d[k + 3] = 255;
    }
  });
  const T = (c, srgb) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1.15, 1.15); t.anisotropy = aniso; if (srgb) t.colorSpace = SRGBColorSpace; return t; };
  return { map: T(color, true), normalMap: T(normal) };
}
