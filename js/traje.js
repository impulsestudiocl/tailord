// Chaqueta en 3D que pasa de moldes sobre la mesa a prenda terminada.
import * as T from './three.module.min.js';
import { cuerpo, malla, parche, sobreCuerpo, anillo, curva, paso, mez, lim, ruido } from './corte.js';
import { tejido } from './telas.js';

export const TELAS = {
  rayon: { tejido: 'liso', rough: .82, brillo: .25 },
  lana: { tejido: 'sarga', rough: .9, brillo: .45 },
  s100: { tejido: 'espiga', rough: .8, brillo: .6 },
  s140: { tejido: 'raso', rough: .6, brillo: .9 },
};

/* Se arma por partes, cediendo el paso entre una y otra, para no congelar la página en teléfonos lentos. */
const pausa = () => new Promise((r) => setTimeout(r));
export async function crearTraje(lienzo, { movil = false, liviano = movil } = {}) {
  const R = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, liviano ? 1.75 : 2));
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const esc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 80);
  cam.position.set(0, -3.4, 26); cam.lookAt(0, -3.4, 0);

  // Luz de estudio: dos cajas grandes y un rebote
  {
    const s = new T.Scene(); s.background = new T.Color(.42, .43, .46);
    const caja = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    caja(-7, 5, 5, 6, 7, 6); caja(8, 2, 2, 3, 9, 4); caja(0, -8, 3, 10, 4, .8); caja(0, 9, -2, 10, 4, 2);
    const p = new T.PMREMGenerator(R); esc.environment = p.fromScene(s, .03).texture; esc.environmentIntensity = .66; p.dispose();
  }
  const sol = new T.DirectionalLight(0xfff6ea, 3.7);
  sol.position.set(-7, 6, 11); sol.target.position.set(0, -3.5, 0); sol.castShadow = true;
  sol.shadow.mapSize.setScalar(liviano ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 34 });
  sol.shadow.bias = -.0004; sol.shadow.normalBias = .018; sol.shadow.radius = 1.6;
  esc.add(sol, sol.target);

  const traje = new T.Group(); esc.add(traje);
  const pared = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShadowMaterial({ opacity: .2 }));
  pared.position.set(0, -3.4, -2.2); pared.receiveShadow = true; esc.add(pared);

  /* Materiales */
  const U = { uTiza: { value: 0 }, uHilvan: { value: 0 }, uTizaAlfa: { value: 1 } };
  const SIN = { uTiza: { value: 0 }, uHilvan: { value: 0 }, uTizaAlfa: { value: 0 } }; // la camisa y el pantalón no llevan tiza
  const conCostura = (m, costura = .1, V = U) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, V, { uCostura: { value: costura } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBorde; varying vec3 vBorde;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBorde = aBorde;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBorde; uniform float uTiza, uHilvan, uCostura, uTizaAlfa;
        float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float gr(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + 1.), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float d = vBorde.x, cost = smoothstep(.016, .0, abs(d - uCostura)) * (gl_FrontFacing ? 1. : 0.);
        diffuseColor.rgb *= 1. - .34 * cost * (1. - uTizaAlfa) - .12 * smoothstep(.02, .0, d);`)
        .replace('#include <opaque_fragment>', `
        vec2 gp = vMapUv * 34.;
        float grano = smoothstep(.22, .62, gr(gp) * .65 + gr(gp * 2.7) * .5);
        float linea = smoothstep(.042, .02, abs(d - .13 + (gr(gp * .16) - .5) * .02)) * step(vBorde.y, uTiza * vBorde.z) * grano;
        float punt = smoothstep(.036, .02, abs(d - .3)) * smoothstep(.16, .2, abs(fract(vBorde.y * 2.1) - .5));
        outgoingLight = mix(outgoingLight, vec3(.93, .94, .92), max(linea * uTizaAlfa, punt * uHilvan * step(vBorde.y, uHilvan * vBorde.z)));
        #include <opaque_fragment>`);
    };
    return m;
  };
  const pano = conCostura(new T.MeshPhysicalMaterial({ color: 0x4a5b74, roughness: .85, sheen: 1, sheenRoughness: .45, side: T.DoubleSide }));
  const solapa = pano.clone(); conCostura(solapa, .1);
  const satin = new T.MeshPhysicalMaterial({ color: 0x20252e, roughness: .34, sheen: .4, sheenRoughness: .3, side: T.DoubleSide });
  const camisa = conCostura(new T.MeshPhysicalMaterial({ color: 0xf4f3ef, roughness: .78, sheen: .3, side: T.DoubleSide }), .09, SIN);
  const seda = new T.MeshPhysicalMaterial({ color: 0xb7b13a, roughness: .42, sheen: 1, sheenRoughness: .35, side: T.DoubleSide });
  const panuelo = conCostura(seda.clone(), .035, SIN); // dobladillo
  const chalecoM = conCostura(new T.MeshPhysicalMaterial({ color: 0xb79a4b, roughness: .5, sheen: 1, sheenRoughness: .4, side: T.DoubleSide }), .09, SIN);
  const cuerno = new T.MeshPhysicalMaterial({ color: 0x35241a, roughness: .38, clearcoat: .4, side: T.DoubleSide });
  const cacheTejido = {}, aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  const tex = (n) => cacheTejido[n] ||= tejido(n, aniso);
  const algodon = tex('liso'); camisa.map = algodon.map; camisa.normalMap = algodon.normalMap; camisa.normalScale.set(.12, .12);
  await pausa();
  const sarga = tex('sarga'); for (const m of [seda, panuelo, chalecoM]) { m.map = sarga.map; m.normalMap = sarga.normalMap; m.normalScale.set(.3, .3); }

  /* Piezas. mesa: [x, y, giro] donde descansa el molde; orden: turno al armarse */
  const piezas = [];
  function pieza(g, mat, orden, { espejo = false, padre = traje, vuelo = 1.6, canal = 'armado' } = {}) {
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (espejo) m.scale.x = -1;
    m.morphTargetInfluences = [1]; m.frustumCulled = false; padre.add(m); piezas.push({ m, orden, vuelo, canal }); return m;
  }
  const enMesa = (cx, cy, giro, ox, oy, k = 1) => (x, y) => { // lleva el punto (x,y) del dibujo a la mesa
    const a = x * k - ox, b = y - oy, c = Math.cos(giro), s = Math.sin(giro); return [cx + a * c - b * s, cy + a * s + b * c, 0];
  };

  // Dónde descansa cada molde: en ancho (escritorio) o en dos filas (teléfono)
  const M = movil
    ? { del: [2.5, .1, -.05], manga: [3.05, -6.2], sol: [1.35, -9.1, .35], cuello: -5.05, esp: 3.4, tapa: [1.1, -11.9], ojal: [0, -6.1] }
    : { del: [3.6, -3.7, -.06], manga: [5.95, -.65], sol: [1.62, -4.55, .3], cuello: .98, esp: -.55, tapa: [1.75, -7.4], ojal: [0, -8.1] };
  const tizaMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTiza: U.uTiza, uAlfa: { value: 1 } }, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vUv; varying vec2 vP; void main(){ vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; varying vec2 vP; uniform float uTiza, uAlfa;
      float az(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float gr(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + 1.), f.x), f.y); }
      void main(){ float a = smoothstep(.2, .6, gr(vP * 34.) * .65 + gr(vP * 92.) * .5) * smoothstep(1., .5, abs(vUv.y * 2. - 1.)) * step(vUv.x, (uTiza - .45) * 1.85); gl_FragColor = vec4(.93, .94, .92, a * uAlfa * .8); }`,
  });
  // Marcas de tiza por dentro del molde: hilo de la tela, pinzas, bolsillos, botones
  const marcar = (m, plana, trazos, ancho = .032) => {
    const P = [], V = [], I = [];
    for (const t of trazos) {
      const c = curva(t, Math.max(1, (t.length - 1) * 8), true).map((q) => plana(...q)), b = P.length / 3;
      c.forEach((q, i) => {
        const a = c[Math.max(0, i - 1)], d = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, nx = -(d[1] - a[1]) / l * ancho, ny = (d[0] - a[0]) / l * ancho;
        P.push(q[0] + nx, q[1] + ny, .02, q[0] - nx, q[1] - ny, .02); V.push(i / (c.length - 1), 0, i / (c.length - 1), 1);
        if (i) { const k = b + i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1); }
      });
    }
    const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2));
    const k = new T.Mesh(g, tizaMat.clone()); k.material.uniforms.uTiza = U.uTiza; k.material.side = T.DoubleSide; k.frustumCulled = false; m.add(k); m.userData.marcas = k;
  };
  const hilo = (x, y0, y1) => [[[x, y0], [x, y1]], [[x - .12, y0 - .2], [x, y0], [x + .12, y0 - .2]], [[x - .12, y1 + .2], [x, y1], [x + .12, y1 + .2]]];
  const equis = (x, y, l = .11) => [[[x - l, y - l], [x + l, y + l]], [[x - l, y + l], [x + l, y - l]]];

  await pausa();
  // Delanteros
  const D = parche(
    [[.72, -.1], [1.5, -.34], [2.12, -.55]],
    [[.62, -7.3], [1.3, -7.52], [2.26, -7.42]],
    [[.72, -.1], [.52, -1.1], [.2, -2.7], [-.12, -4], [-.17, -4.6], [-.14, -5.5], [.04, -6.45], [.3, -7.05], [.62, -7.3]],
    [[2.12, -.55], [1.93, -1.2], [1.9, -1.8], [2.06, -2.45], [1.94, -3.4], [1.83, -4.3], [1.99, -5.4], [2.2, -6.5], [2.26, -7.42]], 36, 72);
  const pliegue = (x, y) => .035 * Math.exp(-Math.pow((y + 4.5 + (x - .1) * .55) / .16, 2)) * paso(1.7, .3, x) * paso(-.1, .35, x)
    + .028 * Math.exp(-Math.pow((y + 4.35 - (x - .1) * .5) / .18, 2)) * paso(1.7, .3, x) * paso(-.1, .35, x)
    + .022 * ruido(x * 1.3, y * .5) + .03 * paso(-5, -7.4, y) * Math.sin(x * 4.2 + .6);
  const mesaD = enMesa(...M.del, 1.05, -3.7, 1.12);
  const marcasD = [...hilo(1.02, -1.5, -4.9), [[.6, -.74], [-.1, -4.35]], [[1.45, -2.9], [1.5, -4.1], [1.4, -5.1], [1.36, -4.1], [1.45, -2.9]],
    [[.78, -5.35], [1.74, -5.22], [1.76, -5.62], [.8, -5.75], [.78, -5.35]], ...equis(.14, -4.75), ...equis(.2, -5.75)];
  const der = pieza(sobreCuerpo(D, 36, 72, { alto: (x, y) => .1 + pliegue(x, y), plana: mesaD }), pano, .1);
  const izq = pieza(sobreCuerpo(D, 36, 72, { alto: (x, y) => .055 + pliegue(x + 1, y) * .7, plana: mesaD }), pano, 0, { espejo: true });
  marcar(der, mesaD, marcasD); marcar(izq, mesaD, marcasD);

  await pausa();
  // Solapas: muesca, punta y chal
  const quiebre = [[.6, -.74], [.44, -1.6], [.2, -2.75], [-.08, -3.95], [-.17, -4.42]];
  const escote = [[.6, -.74], [1.12, -1.02]];
  const formas = {
    muesca: [[...escote, [1.66, -1.3]], [[1.66, -1.3], [1.5, -2.15], [1.06, -3.1], [.44, -3.98], [-.17, -4.42]]],
    punta: [[...escote, [1.3, -1.02], [1.92, -.84]], [[1.92, -.84], [1.62, -1.95], [1.12, -3.05], [.46, -3.98], [-.17, -4.42]]],
    chal: [[[.7, -.24], [.95, -.34], [1.2, -.46]], [[1.2, -.46], [1.42, -1.5], [1.2, -2.75], [.54, -3.88], [-.17, -4.42]], [[.7, -.24], [.46, -1.5], [.2, -2.75], [-.08, -3.95], [-.17, -4.42]]],
  };
  const solapas = {};
  for (const [n, [arriba, der, dentro = quiebre]] of Object.entries(formas)) {
    const P = parche(arriba, [[-.17, -4.42], [-.169, -4.42]], dentro, der, 24, 60, { arriba: true });
    const cae = (hasta) => (x, y, u, v) => mez(.2 + .09 * Math.exp(-Math.pow(u / .22, 2)) * (1 - v * .5) - .02 * u, hasta, paso(.72, 1, v)), alto = cae(.13);
    const g = sobreCuerpo(P, 24, 60, { alto, caida: .035, plana: enMesa(...M.sol, .6, -2.5, 1) });
    const g2 = sobreCuerpo(P, 24, 60, { alto: cae(.02), caida: .035, plana: enMesa(...M.sol, .6, -2.5, 1) });
    const mat = n === 'chal' ? satin : solapa;
    solapas[n] = [pieza(g, mat, .52), pieza(g2, mat, .46, { espejo: true })];
  }

  await pausa();
  // Cuello de la chaqueta: rodea el cuello y cae sobre los hombros
  const cuelloGeo = (n) => {
    const fin = 2.35, punta = curva({ muesca: [[.6, -.74], [1.12, -1.02], [1.47, -.8]], punta: [[.6, -.74], [1.12, -1.02], [1.42, -.84]], chal: [[.7, -.26], [.95, -.36], [1.2, -.48]] }[n], 14, true);
    return malla(80, 14, (u, v) => {
      const a = mez(-fin, fin, u), l = Math.sign(a), t = Math.abs(a) / fin, ang = Math.PI - Math.abs(a), k = paso(.5, 1, t);
      const den = anillo(ang, .8, .84, -.42, .5), fue = anillo(ang, 1.12, 1.1, -.55, -.02), f = punta[Math.round(v * 14)];
      const fz = cuerpo(f[0], f[1]) + .27 - .05 * v;
      const x = mez(mez(den[0], fue[0], v), f[0], k), y = mez(mez(den[1], fue[1], v), f[1], k), z = mez(mez(den[2], fue[2], v), fz, k);
      const s = Math.sin(v * Math.PI);
      const yy = y + .1 * s * (1 - k), zz = z + .07 * s * (.4 + k * .6);
      return [x * l || 0, yy, (ang < 1.9 ? Math.max(zz, cuerpo(x, yy) + .235 + .05 * s) : zz) - .04 * Math.pow(v, 12)];
    }, (u, v) => { const q = Math.abs(u - .5) * 2; return [(.5 - u) * 4, M.cuello - v * .74 - .42 * Math.pow(q, 2.2) + v * .1 * q, 0]; }, { vuelta: true });
  };
  const cuello = pieza(cuelloGeo('muesca'), solapa, .6);

  await pausa();
  // Mangas
  const eje = curva([[1.9, -.5, .02], [2.2, -1.4, 0], [2.42, -2.8, .02], [2.52, -4.4, .22], [2.44, -6.55, .72]], 72);
  const tubo = (k, plana, y1 = 1) => malla(40, 72, (u, v) => {
    v *= y1;
    const c = eje[Math.round(v * 72)], a = -u * Math.PI * 2 - Math.PI / 2, cap = Math.sqrt(1 - Math.pow(1 - lim(v / .13), 2));
    let r = k * mez(.72, .46, paso(.1, 1, v)) * mez(.1, 1, cap);
    const codo = Math.exp(-Math.pow((v - .55) / .11, 2)), alto = Math.exp(-Math.pow((v - .2) / .08, 2));
    r += .02 * codo * Math.sin(v * 80 + Math.cos(a) * 2.2) + .012 * ruido(v * 7, a * 1.4) + .008 * alto * Math.sin(v * 60 + a * 2);
    return [c[0] + Math.cos(a) * r * .92, c[1] + Math.sin(a) * r * .1 * (1 - v), c[2] + Math.sin(a) * r];
  }, plana, { cerrada: true });
  const mesaM = (u, v) => { const w = mez(1.5, 1, v), a = (u - .5) * 2; return [M.manga[0] + a * w * .52, M.manga[1] - v * 5.9 - (1 - v) * (1 - v) * 1.2 * Math.pow(Math.abs(a), 1.7), 0]; };
  const manga = tubo(1, mesaM);
  const mangaD = pieza(manga, pano, .24, { vuelo: 2.2, canal: 'manga' }), mangaI = pieza(manga, pano, .2, { espejo: true, vuelo: 2.2 });
  const marcasM = [...hilo(0, -1.2, -4.6), [[-.55, -3.1], [.55, -3.1]]], enManga = (x, y) => [M.manga[0] + x, M.manga[1] + y, 0];
  marcar(mangaD, enManga, marcasM); marcar(mangaI, enManga, marcasM);

  const puno = malla(36, 6, (u, v) => { const a = -u * Math.PI * 2 - Math.PI / 2, y = mez(-6.22, -6.8, v); return [2.44 + Math.cos(a) * .385, y, .72 + (v - .4) * .1 + Math.sin(a) * .42 - .02]; }, (u, v) => [2.4 + u, -16 - v, 0], { cerrada: true });

  const deCamisa = { canal: 'camisa' }, deCamisaI = { canal: 'camisa', espejo: true };
  pieza(puno, camisa, .34, deCamisa); pieza(puno, camisa, .32, deCamisaI);
  const mangaC = tubo(.84, (u, v) => [2.4 + u, -16 - v * 6, 0], .98); pieza(mangaC, camisa, .3, deCamisa); pieza(mangaC, camisa, .28, deCamisaI);
  await pausa();
  // Espalda: molde propio en la mesa, fondo oscuro del escote una vez puesta
  const esp = parche([[-1.5, -.62], [-.5, -.3], [0, -.42], [.5, -.3], [1.5, -.62]], [[-1.7, -7.1], [1.7, -7.1]], [[-1.5, -.62], [-1.55, -2.4], [-1.45, -4.3], [-1.7, -7.1]], [[1.5, -.62], [1.55, -2.4], [1.45, -4.3], [1.7, -7.1]], 30, 40);
  const forro = pano.clone(); conCostura(forro);
  const pantalon = pano.clone(); conCostura(pantalon, .1, SIN);
  const mEsp = pieza(malla(30, 40, (u, v) => { const [x, y] = esp(u, v); return [x, y, -.55]; }, (u, v) => { const [x, y] = esp(u, v); return [x * .62, y + M.esp, 0]; }), forro, 0, { vuelo: .3 });
  marcar(mEsp, (x, y) => [x, y + M.esp, 0], [...hilo(0, -1.3, -6.2), [[-.5, -4.3], [.5, -4.3]]]);

  await pausa();
  // Bolsillos, tapas y pañuelo
  const plano = (pts, off, nu, nv, plana) => sobreCuerpo(parche(...pts, nu, nv), nu, nv, { alto: () => off, caida: .03, plana });
  const tapa = plano([[[.78, -5.32], [1.72, -5.18]], [[.8, -5.82], [1.3, -5.78], [1.76, -5.66]], [[.78, -5.32], [.8, -5.82]], [[1.72, -5.18], [1.76, -5.66]]], .17, 18, 8, enMesa(...M.tapa, 0, 1.25, -5.5));
  const tapas = [pieza(tapa, pano, .72), pieza(tapa, pano, .7, { espejo: true })];
  // El bolsillo y el pañuelo van pegados al delantero, siempre más bajos que la solapa que los tapa en parte
  const solapaEn = (y) => 1.66 + (y + 1.95) * .4545; // borde de la solapa más ancha a esa altura
  const ojal = sobreCuerpo(parche([[1.04, -2.5], [1.86, -2.34]], [[1.05, -2.76], [1.88, -2.6]], [[1.04, -2.5], [1.05, -2.76]], [[1.86, -2.34], [1.88, -2.6]], 20, 6), 20, 6, { alto: (x, y) => .134 + pliegue(x, y) + .05 * paso(0, .14, x - solapaEn(y)), caida: .012, plana: enMesa(...M.ojal, 0, 1.4, -2.5) });
  const bolsillo = pieza(ojal, pano, .74), petalos = [];
  const petalo = (cx, sube, medio, inc, capa) => malla(18, 22, (u, v) => {
    const q = u * 2 - 1, t = 1 - v, w = medio * (.03 + .97 * Math.pow(v, .82)), x = cx + q * w + inc * t, y = -2.5 + (x - 1.04) * .195 - .09 + t * (sube + .09);
    const libre = paso(-.02, .16, x - solapaEn(y));
    return [x, y, cuerpo(x, y) + pliegue(x, y) + .106 + capa * .009 + libre * (1 - paso(.62, .86, v)) * (.012 * capa + .05 * (1 - q * q) * Math.pow(v, .5) + .01 * Math.cos(q * 8 + capa) * v)];
  }, (u, v) => [cx + (u - .5) * .4, -17 - v * .6, 0]);
  for (const [cx, sube, medio, inc, capa] of [[1.67, .37, .18, .05, 0], [1.33, .42, .22, -.02, 1], [1.545, .5, .22, .025, 2]]) petalos.push(pieza(petalo(cx, sube, medio, inc, capa), panuelo, .78, { canal: 'corbata' }));

  await pausa();
  // Camisa: pechera, tapeta, pie de cuello y puntas
  const sisa = (l) => [[2.02, -.53], [1.9, -1.2], [1.88, -1.8], [2, -2.45], [1.88, -3.4], [1.8, -4.3], [1.88, -5.3], [1.9, -5.7]].map(([x, y]) => [x * l, y]);
  const pech = parche([[-2.02, -.53], [-1.4, -.33], [-.8, -.16], [0, -.27], [.8, -.16], [1.4, -.33], [2.02, -.53]], [[-1.9, -5.7], [1.9, -5.7]], sisa(-1), sisa(1), 56, 60);
  pieza(sobreCuerpo(pech, 56, 60, { alto: (x, y) => -.06 + .016 * ruido(x * 1.6, y * .8) + .02 * paso(-4.4, -5.6, y) * Math.sin(x * 7), caida: 0, plana: enMesa(0, -17, 0, 0, -3.6) }), camisa, .28, deCamisa);
  const tapeta = parche([[-.17, -.4], [.17, -.4]], [[-.17, -5.8], [.17, -5.8]], [[-.17, -.4], [-.17, -5.8]], [[.17, -.4], [.17, -5.8]], 6, 40);
  pieza(sobreCuerpo(tapeta, 6, 40, { alto: () => -.02, caida: .02, plana: enMesa(0, -17, 0, 0, -4.6) }), camisa, .3, deCamisa);
  const pie = malla(60, 6, (u, v) => { const a = mez(-3.1, 3.1, u) ; const p = anillo(a, .67, .7, -.28, .26); return [p[0], p[1] + (1 - v) * mez(.4, .36, (Math.cos(a) + 1) / 2), p[2] - (1 - v) * .03]; }, (u, v) => [(u - .5) * 2.6, 10 - v * .3, 0]);
  pieza(pie, camisa, .32, deCamisa);
  const hoja = malla(40, 14, (u, v) => {
    const a = mez(.035, 3.17, Math.pow(u, 1.15)), t = 1 - paso(0, 1.05, a);
    const ar = anillo(a, .685, .72, .07, .64), ab = anillo(a, .82, .84, -.42, .16);
    const tip = [.6, -1.02], tz = cuerpo(tip[0], tip[1]) + .1, k = Math.pow(t, 1.35);
    const bx = mez(ab[0], tip[0], k), by = mez(ab[1], tip[1], k), bz = mez(ab[2], tz, k);
    const s = Math.sin(v * Math.PI) * .07;
    return [mez(ar[0], bx, v) + s * Math.sin(a), mez(ar[1], by, v) + s * .3, mez(ar[2], bz, v) + s * Math.cos(a) + .015];
  }, (u, v) => [.1 + u * 1.7, 10.8 - v * .62 - (1 - u) * v * .35, 0]);
  pieza(hoja, camisa, .36, deCamisa); pieza(hoja, camisa, .34, deCamisaI);

  await pausa();
  // Pantalón y cinturón: sostienen la figura por abajo
  const pierna = (l) => malla(28, 50, (u, v) => {
    const a = Math.PI * (1 - u), y = mez(-5.62, -15, v), sep = paso(-8.4, -9.6, y), cx = l * (.98 + .1 * sep), rx = mez(1.02, .72, paso(.25, 1, v)) - .02 * sep, raya = .06 * Math.pow(Math.max(0, Math.sin(a)), 40);
    const z = mez(cuerpo(cx + Math.cos(a) * rx, y) - .05, Math.sin(a) * .95 + .1, paso(-7, -8.8, y)) + raya;
    return [cx + Math.cos(a) * rx, y, z];
  }, (u, v) => [l * .98 + (u - .5) * 2, -18 - v * 9.4, 0]);
  for (const l of [-1, 1]) pieza(pierna(l), pantalon, .2, { canal: 'camisa', vuelo: 0 });
  const cuero = new T.MeshPhysicalMaterial({ color: 0x4a2a1a, roughness: .42, clearcoat: .3 });
  const cinturon = pieza(malla(60, 5, (u, v) => { const x = mez(-1.97, 1.97, u), y = -5.52 - v * .27; return [x, y, cuerpo(x, y) + .03 + .02 * Math.sin(v * Math.PI)]; }, (u, v) => [(u - .5) * 4, -17.6 - v * .3, 0]), cuero, .22, { canal: 'camisa', vuelo: 0 });
  const metal = new T.MeshPhysicalMaterial({ color: 0xd8c690, roughness: .25, metalness: 1 });
  const hebilla = new T.Mesh(new T.TorusGeometry(.17, .028, 10, 4, Math.PI * 2), metal); hebilla.rotation.z = Math.PI / 4; hebilla.position.set(0, -5.655, cuerpo(0, -5.6) + .1); hebilla.castShadow = true; hebilla.scale.set(1.25, 1.25, 1); traje.add(hebilla);
  const nacar = new T.MeshPhysicalMaterial({ color: 0xe9e6dc, roughness: .25, clearcoat: 1 });

  await pausa();
  // Corbata, humita y plastrón
  const nudo = (w0, w1, h, y0, prof) => malla(20, 14, (u, v) => { const s = u * 2 - 1, w = mez(w0, w1, Math.pow(v, .8)), y = y0 - v * h - .05 * (1 - s * s); return [s * w, y, cuerpo(0, -.35) - .02 + prof * Math.pow(1 - Math.pow(Math.abs(s), 2.8), 1 / 2.8) - .06 * Math.pow(v * 2 - 1, 4) - .022 * Math.exp(-Math.pow((v - .25 - s * .4) / .06, 2))]; }, (u, v) => [(u - .5) * .6, 11 - v * .5, 0]);
  const pala = (w0, w1, y0, y1, hoyo) => malla(20, 50, (u, v) => {
    const s = u * 2 - 1, w = mez(w0, w1, Math.pow(v, .7)), x = s * w, y = mez(y0, y1, v);
    return [x, y, cuerpo(x * .6, y) - .01 - .14 * paso(-3.2, -4.4, y) + .07 * Math.sqrt(1 - s * s * .98) - hoyo * Math.exp(-s * s * 14) * Math.exp(-v * 7)];
  }, (u, v) => [(u - .5) * .8, 10 - v * 4.6, 0]);
  const cuellos = { corbata: new T.Group(), humita: new T.Group(), plastron: new T.Group() };
  Object.values(cuellos).forEach((g) => traje.add(g));
  pieza(nudo(.31, .165, .5, .1, .2), seda, .4, { padre: cuellos.corbata, canal: 'corbata' });
  pieza(pala(.17, .42, -.36, -5.1, .07), seda, .38, { padre: cuellos.corbata, canal: 'corbata' });
  const ala = malla(26, 16, (u, v) => {
    const s = 1 - v * 2, h = mez(.13, .37, Math.pow(paso(0, .9, u), .8)) * (1 - .12 * paso(.85, 1, u)), x = .08 + u * .86, y = -.16 + s * h + .02 * u;
    const pl = .05 * (1 - u) * Math.cos(s * 9);
    return [x, y, cuerpo(0, -.4) + .16 + .13 * Math.sin(u * 2.6) * (1 - s * s * .6) + pl - .12 * u * u];
  }, (u, v) => [.1 + u * .9, 11 - v * .7, 0]);
  pieza(ala, seda, .4, { padre: cuellos.humita, canal: 'corbata' }); pieza(ala, seda, .4, { padre: cuellos.humita, espejo: true, canal: 'corbata' });
  pieza(nudo(.17, .17, .32, .02, .2), seda, .42, { padre: cuellos.humita, canal: 'corbata' });
  pieza(malla(34, 44, (u, v) => {
    const s = u * 2 - 1, w = mez(.25, .74, paso(.02, .6, v)), x = s * w, y = mez(.06, -4.1, v);
    return [x, y, cuerpo(x * .7, Math.min(y, -.3)) - .01 - .16 * paso(-2.74, -3.3, y) + .15 * Math.sqrt(1 - s * s * .97) * mez(1, .7, v) + .04 * Math.cos(s * 9 + v * 2) * Math.exp(-v * 2)];
  }, (u, v) => [(u - .5) * .9, 11 - v * 3.2, 0]), seda, .4, { padre: cuellos.plastron, canal: 'corbata' });
  const perla = new T.Mesh(new T.SphereGeometry(.07, 20, 14), new T.MeshPhysicalMaterial({ color: 0xf3efe4, roughness: .15, clearcoat: 1 })); perla.position.set(0, -.95, cuerpo(0, -.95) + .17); perla.castShadow = true; cuellos.plastron.add(perla);

  await pausa();
  // Chaleco: siempre acompaña al plastrón
  const chaleco = new T.Group(); traje.add(chaleco); chaleco.visible = false;
  const med = parche([[.8, -.42], [1.4, -.55]], [[-.05, -5.95], [.5, -6.3], [1.62, -5.95]], [[.8, -.42], [.6, -1.3], [.3, -2.4], [.02, -2.95], [-.05, -3.4], [-.05, -5], [-.05, -5.95]], [[1.4, -.55], [1.55, -2.4], [1.55, -4.3], [1.62, -5.95]], 24, 60);
  const gm = (k) => sobreCuerpo(med, 24, 60, { alto: () => k, caida: .02, plana: enMesa(0, 12, 0, 0, -3) });
  pieza(gm(.042), chalecoM, .3, { padre: chaleco, canal: 'corbata' }); pieza(gm(.028), chalecoM, .28, { padre: chaleco, canal: 'corbata', espejo: true });
  for (const y of [-3.35, -3.95, -4.55, -5.15]) { const b = new T.Mesh(new T.SphereGeometry(.075, 16, 10), chalecoM); b.scale.z = .5; b.position.set(0, y, cuerpo(0, y) + .06); b.castShadow = true; b.userData.bajo = y < -4.2; chaleco.add(b); }

  // Gancho, solo para las prendas colgadas de la sección de novios
  const gancho = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0, -.6, .1], [0, .9, .1], [0, 1.3, .1], [.18, 1.52, .1], [.42, 1.8, .1], [.4, 2.16, .1], [.08, 2.36, .1], [-.26, 2.22, .1], [-.36, 1.92, .1]].map((q) => new T.Vector3(...q))), 80, .05, 12), new T.MeshPhysicalMaterial({ color: 0xe6e8ea, metalness: 1, roughness: .22 })); gancho.visible = false; traje.add(gancho);

  await pausa();
  // Botones
  const perfil = [[0, .035], [.09, .03], [.12, .05], [.165, .045], [.18, .02], [.175, 0]].map(([a, b]) => new T.Vector2(a, b));
  const bg = new T.LatheGeometry(perfil, 28); bg.rotateX(Math.PI / 2);
  const botones = [[.03, -4.52, .2, 1], [.04, -5.62, .185, 1]].map(([x, y, off, k]) => { const m = new T.Mesh(bg, cuerno); m.position.set(x, y, cuerpo(x, y) + off); m.castShadow = true; m.userData.k = .85; m.userData.frente = 1; traje.add(m); return m; });
  for (const l of [1, -1]) for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(bg, cuerno); m.position.set(l * 2.44, -6.36 + i * .24, 1.165 - i * .035); m.userData.k = .52; m.userData.lado = l; m.castShadow = true; traje.add(m); botones.push(m);
  }

  for (const y of [-.72, -1.5, -2.3, -3.1, -3.9, -4.7]) { const m = new T.Mesh(bg, nacar); m.position.set(0, y, cuerpo(0, y) - .005); m.scale.setScalar(.4); m.castShadow = true; m.userData.nacar = 1; traje.add(m); botones.push(m); }
  const hoyo = new T.CircleGeometry(.026, 10), negro = new T.MeshBasicMaterial({ color: 0x0c0806 });
  for (const b of botones) if (!b.userData.nacar) for (const [x, y] of [[-.05, -.05], [.05, -.05], [-.05, .05], [.05, .05]]) { const h = new T.Mesh(hoyo, negro); h.position.set(x, y, .046); b.add(h); }

  await pausa();
  // Huincha de medir: rodea el pecho y deja una punta colgando
  const cinta = document.createElement('canvas'); cinta.width = 2048; cinta.height = 128;
  {
    const g = cinta.getContext('2d'); g.fillStyle = '#f6f1df'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#1d2430'; g.textAlign = 'center'; g.font = '600 46px "Mona Sans", sans-serif';
    for (let i = 0; i < 80; i++) { const x = i * 25.6; g.fillRect(x, 0, 3, i % 5 ? 26 : 44); if (i % 5 === 0) { g.fillStyle = i % 10 ? '#1d2430' : '#b3202c'; g.fillText(i + 20, x + 1 + (i ? 0 : 26), 100); g.fillStyle = '#1d2430'; } }
  }
  const cintaT = new T.CanvasTexture(cinta); cintaT.wrapS = T.RepeatWrapping; cintaT.colorSpace = T.SRGBColorSpace; cintaT.anisotropy = aniso;
  const cintaM = new T.MeshStandardMaterial({ map: cintaT, roughness: .5, side: T.DoubleSide });
  const banda = (n, f) => { const P = [], V = [], I = []; for (let i = 0; i <= n; i++) { const { p, w, u } = f(i / n); P.push(p[0] + w[0], p[1] + w[1], p[2] + w[2], p[0] - w[0], p[1] - w[1], p[2] - w[2]); V.push(u, 1, u, 0); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1); } } const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); g.computeVertexNormals(); const m = new T.Mesh(g, cintaM); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const huincha = new T.Group(); traje.add(huincha);
  huincha.add(banda(120, (t) => { const x = mez(-2.02, 2.02, t), y = -2.62 - .1 * Math.cos(x * .75); return { p: [x, y, cuerpo(x, y) + .035], w: [0, .13, .01], u: t * .52 }; }));
  huincha.add(banda(60, (t) => { const x = .42 + .06 * Math.sin(t * 5) * t, y = -2.55 - t * 2.3; return { p: [x, y, cuerpo(x, y) + .09 + .05 * Math.sin(t * 6)], w: [.13, .01, .02 * Math.sin(t * 7)], u: .52 + t * .3 }; }));

  // Lo que se corre hacia el lado cuando la chaqueta va abierta
  for (const { m } of piezas) if ([der, izq, ...Object.values(solapas).flat(), ...tapas, bolsillo, ...petalos].includes(m)) m.userData.frente = 1;

  /* Estado: armado 0..1 (moldes a prenda), tiza 0..1, hilvan 0..1 */
  const est = { armado: 0, manga: 0, mesa: 1, camisa: 0, corbata: 0, tiza: 0, hilvan: 0, huincha: 0, botones: 0, abre: 0, x: 0, y: 0, escala: 1, giro: 0, inclina: 0 };
  let ancho = 1, altoPx = 1;
  function medir() {
    const r = lienzo.getBoundingClientRect(); if (!r.width) return;
    ancho = r.width; altoPx = r.height; R.setSize(ancho, altoPx, false); cam.aspect = ancho / altoPx; cam.updateProjectionMatrix();
  }
  const visible = () => { const h = 2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * cam.position.z; return [h * cam.aspect, h]; };
  const girar = (x, y, a, l) => { const px = 1.1 * l, py = -.3, c = Math.cos(a), s = Math.sin(a) * l, dx = x - px, dy = y - py; return [px + dx * c - dy * s, py + dx * s + dy * c]; }; // en torno al hombro
  function pintar(t = 0) {
    for (const { m, orden, vuelo, canal } of piezas) {
      const k = lim(est[canal] * 1.78 - orden), e = paso(0, 1, k); if (canal === 'camisa' || canal === 'corbata') m.visible = k > 0 && !m.userData.fuera;
      m.morphTargetInfluences[0] = 1 - e; m.position.z = Math.sin(e * Math.PI) * vuelo; m.position.y = canal === 'armado' || canal === 'manga' ? -(1 - est.mesa) * 17 * (1 - e) : 0; m.position.y += m.userData.dy || 0; perla.visible = est.corbata > .95; m.rotation.x = Math.sin(e * Math.PI) * -.16; if (m.userData.frente) { const l = m.scale.x < 0 ? -1 : 1, [gx, gy] = girar(0, 0, est.abre * e, l); m.rotation.z = est.abre * e * l; m.position.x = gx; m.userData.dy = gy; } m.rotation.y = Math.sin(e * Math.PI) * .22 * (m.scale.x < 0 ? -1 : 1);
      if (m.userData.marcas) { m.userData.marcas.visible = k < .2; m.userData.marcas.material.uniforms.uAlfa.value = 1 - paso(0, .2, k); }
    }
    botones.forEach((b, i) => {
      const { k, lado, nacar } = b.userData;
      const v = nacar ? .4 * paso(.6, .75, est.camisa) * (est.corbata > .5 && est.armado > .5 ? 0 : 1) : k * paso(i * .1, .5 + i * .1, est.botones) * (lado === 1 ? paso(.8, 1, est.manga) : 1);
      if (b.userData.frente) { const [bx, by] = b.userData.lugar ||= [b.position.x, b.position.y]; [b.position.x, b.position.y] = girar(bx, by, est.abre, 1); }
      b.visible = v > .01; b.scale.setScalar(Math.max(.0001, v));
    });
    for (const b of chaleco.children) if (b.userData.bajo) b.visible = est.abre > .02; // con la chaqueta cerrada no se ven
    huincha.visible = est.huincha > .01; huincha.scale.set(1, 1, 1); cintaT.offset.x = (1 - est.huincha) * .35; huincha.position.z = (1 - est.huincha) * 1.2; cintaM.transparent = est.huincha < .99; cintaM.opacity = paso(0, .6, est.huincha);
    cinturon.visible = est.armado < .45; hebilla.visible = est.camisa > .9 && cinturon.visible && !hebilla.userData.fuera;
    U.uTiza.value = est.tiza; U.uTizaAlfa.value = 1 - paso(.55, .95, est.armado); U.uHilvan.value = est.hilvan;
    const [w, h] = visible();
    traje.position.set(est.x * w, -3.4 + est.y * h + 3.4 * est.escala, 0); traje.scale.setScalar(est.escala);
    traje.rotation.set(est.inclina, est.giro, 0);
    pared.position.z = mez(-.1, -1.5, paso(.1, .8, est.armado)) * est.escala;
    R.render(esc, cam);
  }
  const c1 = new T.Color();
  function vestir({ tela, color, solapa: s, cuello: c, seda: cs, camisa: cc, panuelo: cp, chaleco: ch, raso, colgado }) {
    if (tela) { const d = TELAS[tela], x = tex(d.tejido); for (const m of [pano, solapa, forro, pantalon]) { m.map = x.map; m.normalMap = x.normalMap; m.roughness = d.rough; m.sheen = d.brillo; m.normalScale.setScalar(d.tejido === 'raso' ? .16 : .42); m.needsUpdate = true; } }
    if (color) { satin.color.set(color).multiplyScalar(.5); forro.color.set(color).multiplyScalar(.8); pantalon.color.copy(forro.color); for (const m of [pano, solapa]) { m.color.set(color); m.sheenColor.set(color).lerp(c1.set('#ffffff'), .35); } }
    if (s) { for (const [n, ms] of Object.entries(solapas)) ms.forEach((m) => (m.visible = n === s)); cuello.geometry = (cuelloGeo.g ||= {})[s] ||= cuelloGeo(s); cuello.material = s === 'chal' ? satin : solapa; }
    if (c) for (const [n, g] of Object.entries(cuellos)) g.visible = n === c;
    if (cs) { for (const m of [seda, panuelo]) { m.color.set(cs); m.sheenColor.set(cs).lerp(c1.set('#ffffff'), .4); }  }
    if (cc) camisa.color.set(cc);
    if (cp) { panuelo.color.set(cp); panuelo.sheenColor.set(cp).lerp(c1.set('#ffffff'), .4); }
    if (c) { chaleco.visible = !!ch || c === 'plastron'; for (const g of Object.values(cuellos)) g.position.z = chaleco.visible ? -.05 : 0; }
    if (ch || (color && !ch)) { chalecoM.color.set(ch || color); if (!ch) chalecoM.color.lerp(c1.set('#ffffff'), .12); chalecoM.sheenColor.copy(chalecoM.color).lerp(c1.set('#ffffff'), .35); chalecoM.roughness = ch ? .46 : .8; }
    if (raso !== undefined) { for (const m of Object.values(solapas).flat()) m.material = raso ? satin : solapa; }
    if (colgado) { gancho.visible = true; for (const { m } of piezas) if (m.material === pantalon || m === cinturon) m.userData.fuera = true; hebilla.userData.fuera = true; pared.visible = false; }
  }
  const V = new T.Vector3();
  const punto = (x, y, z) => { V.set(x, y, z ?? cuerpo(x, y)); traje.localToWorld(V).project(cam); return [(V.x + 1) / 2 * ancho, (1 - V.y) / 2 * altoPx]; };
  medir();
  return { punto, est, vestir, pintar, medir, sol, piezas, visible, R, cam };
}
