const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* Color de la tela: tinte del traje, fondo que lo acompaña, tinta del texto y seda del cuello */
const COLORES = {
  'azul grisáceo': ['#3d4f69', '#c3bf3c', '#1f2b3d', '#8d1f2c'],
  'azul noche': ['#1c2745', '#f0b9a4', '#161f38', '#c65a3a'],
  gris: ['#70747b', '#a9c9dd', '#26303b', '#2f5a86'],
  negro: ['#1d1d20', '#d6c4e6', '#201a26', '#6b3f8a'],
  burdeo: ['#5c1f2e', '#f2b7bf', '#3d1220', '#d9a441'],
  'verde botella': ['#23432f', '#e3cf6c', '#17301f', '#b0452c'],
};
const NOMBRES = {
  tela: { rayon: 'poliéster rayón', lana: 'lana poliéster', s100: 'lana S-100', s140: 'lana S-140 con seda o satín' },
  solapa: { muesca: 'solapa de muesca', punta: 'solapa en punta', chal: 'solapa chal' },
  cuello: { corbata: 'corbata', humita: 'humita', plastron: 'plastrón con chaleco' },
};
{ // borde dentado de tijera para las muestras
  const n = 7, d = 7, z = [];
  for (let i = 0; i <= n * 2; i++) z.push([i / n * 50, i % 2 ? 0 : d]);
  for (let i = 1; i <= n * 2; i++) z.push([i % 2 ? 100 : 100 - d, d + i / n * (50 - d)]);
  for (let i = 1; i <= n * 2; i++) z.push([100 - i / n * 50, i % 2 ? 100 : 100 - d]);
  for (let i = 1; i < n * 2; i++) z.push([i % 2 ? 0 : d, 100 - d - i / n * (50 - d)]);
  $('#colores').style.setProperty('--zig', `polygon(${z.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`)})`);
}
$('#colores').innerHTML = Object.entries(COLORES).map(([n, [c]], i) => `<label title="${n}"><input type="radio" name="color" value="${n}" aria-label="${n}"${i ? '' : ' checked'}><span style="--c:${c}"></span></label>`).join('');

const form = $('#armar');
let traje = null, sucio = true;
function vestir() {
  const d = Object.fromEntries(new FormData(form)), [color, fondo, tinta, seda] = COLORES[d.color];
  document.documentElement.style.setProperty('--fondo', fondo); document.documentElement.style.setProperty('--tinta', tinta);
  $('meta[name=theme-color]').content = fondo;
  $('#pedido').textContent = `Traje de ${NOMBRES.tela[d.tela]}, color ${d.color}, con ${NOMBRES.solapa[d.solapa]} y ${NOMBRES.cuello[d.cuello]}.`;
  traje?.vestir({ ...d, color, seda }); sucio = true;
}
form.addEventListener('change', vestir);
form.addEventListener('submit', (e) => e.preventDefault());

/* En el celular se elige una parte a la vez */
const fichas = $$('[role=tab]', form);
fichas.forEach((f, i) => {
  f.addEventListener('click', () => { form.dataset.ver = f.id.slice(6); fichas.forEach((o) => { o.setAttribute('aria-selected', o === f); o.tabIndex = o === f ? 0 : -1; }); });
  f.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const o = fichas[(i + d + fichas.length) % fichas.length]; o.focus(); o.click(); } });
});

/* El letrero se corta al ancho exacto de la ventana */
const letrero = $('#letrero');
function ajustarLetrero() {
  letrero.style.fontSize = '100px';
  const m = parseFloat(getComputedStyle(letrero).left);
  letrero.style.fontSize = 100 * (document.documentElement.clientWidth - m * 2) / letrero.getBoundingClientRect().width + 'px';
}
document.fonts.ready.then(ajustarLetrero);

/* Accesorios: cada línea busca su ancho de letra y, si no alcanza, su cuerpo */
const ajustado = $('#ajustado');
function ajustarLineas() {
  const total = ajustado.clientWidth, filas = $$('span', ajustado);
  for (const f of filas) f.style.transition = 'none';
  for (const f of filas) {
    const medir = (w, px) => { f.style.fontStretch = w + '%'; f.style.fontSize = px + 'px'; return f.getBoundingClientRect().width; };
    const angosto = medir(84, 100), extendido = medir(122, 100), px = 100 * total / ((angosto + extendido) / 2);
    const tope = Math.min(px, innerWidth * .125); let a = 75, b = 125;
    for (let i = 0; i < 9; i++) { const m = (a + b) / 2; medir(m, tope) > total ? (b = m) : (a = m); }
    f.style.setProperty('--w', a.toFixed(2) + '%'); f.style.fontStretch = '';
  }
  ajustado.offsetWidth; for (const f of filas) f.style.transition = '';
}
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); document.fonts.ready.then(ajustarLineas); } }, { rootMargin: '150% 0px' }).observe(ajustado); // mide mucho: solo al acercarse

/* Barra */
let antes = scrollY;
addEventListener('scroll', () => {
  const y = scrollY, b = $('#barra');
  b.classList.toggle('sobre', y > innerHeight * .6); document.documentElement.classList.toggle('bajando', y > 90); b.classList.toggle('fuera', y > antes && y > 200);
  if (Math.abs(y - antes) > 4) antes = y;
}, { passive: true });

const mirar = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vista'); } }), { threshold: .45 });
$$('.paso, .huincha, .ajustado').forEach((e) => mirar.observe(e));

/* Escena 3D */
const vertical = matchMedia('(max-width:900px) and (orientation:portrait),(max-width:600px)'), movil = () => vertical.matches;
const BASE = { armado: 1, manga: 1, mesa: 1, camisa: 1, corbata: 1, botones: 1, tiza: 1, hilvan: 0, huincha: 0, x: .17, y: -.1, escala: 1.15, giro: 0 };
const SIN = { armado: 0, manga: 0, mesa: 0, corbata: 0, botones: 0, tiza: 0 };
const ESCRITORIO = {
  inicio: { x: .02, y: -.17, escala: 1.22 },
  medidas: { ...SIN, huincha: 1, giro: -.16, x: .16, y: -.16, escala: 1.3 },
  tizado: { ...SIN, camisa: 0, mesa: 1, tiza: 1, x: .15, y: .0, escala: .8 },
  pruebas: { manga: 0, corbata: 0, botones: 0, hilvan: 1, giro: .18, x: .075, y: -.1, escala: 1.1 },
  ficha: { giro: -.12, x: .16, y: -.13, escala: 1.2 },
  telas: { x: -.23, y: -.13, escala: 1.2, giro: .14 },
  camisas: { ...SIN, giro: -.1, x: .16, y: -.1, escala: 1.1 },
};
const TELEFONO = {
  inicio: { x: 0, y: -.2, escala: .86 },
  medidas: { ...SIN, huincha: 1, giro: -.1, x: 0, y: .05, escala: .86 },
  tizado: { ...SIN, camisa: 0, mesa: 1, tiza: 1, x: 0, y: .11, escala: .46 },
  pruebas: { manga: 0, corbata: 0, botones: 0, hilvan: 1, giro: .12, x: 0, y: .05, escala: .84 },
  ficha: { giro: -.1, x: 0, y: .05, escala: .84 },
  telas: { x: 0, y: .15, escala: .66, giro: 0 },
  camisas: { ...SIN, x: 0, y: .05, escala: .86, giro: -.08 },
};
const partes = $$('[data-paso]');
function clave(i) {
  const n = partes[i].dataset.paso, r = { ...BASE, ...(movil() ? TELEFONO : ESCRITORIO)[n] };
  if (movil()) return r;
  const forma = innerWidth / innerHeight; // en ventanas angostas la figura se achica para no pisar el texto
  if (n === 'telas') { const m = parseFloat(getComputedStyle(partes[i]).paddingLeft), libre = innerWidth - $('.panel').offsetWidth - m; r.x = libre / 2 / innerWidth - .5; r.escala = Math.min(r.escala, libre / innerWidth * forma * 11.05 / 6.8); }
  else r.escala *= Math.min(1, forma / (n === 'inicio' ? 1.6 : 1.55));
  if (n === 'inicio' && forma < 1.6) r.x = 0;
  return r;
}
function mezclar(i, k) { const a = clave(i), b = clave(i + 1), r = {}; for (const n in a) r[n] = a[n] + (b[n] - a[n]) * k; return r; }
function metaMovil() { // el traje cambia justo cuando el texto de abajo pasa a la sección siguiente
  const H = innerHeight, s = scrollY - $('#taller').offsetTop + H;
  for (let i = 0; i < partes.length - 1; i++) { const m = partes[i + 1].offsetTop + H * (i ? .1 : .42), f = (s - m) / (H * .6) + .5; if (f < 1) return f <= 0 ? clave(i) : mezclar(i, quieto ? Math.round(f) : suave(0, 1, f)); }
  return clave(partes.length - 1);
}
function meta() { // mezcla los estados de las dos secciones que se ven
  if (movil()) return metaMovil();
  const c = scrollY + innerHeight / 2 - $('#taller').offsetTop; let i = 0;
  const medio = (k) => partes[k].offsetTop + partes[k].offsetHeight / 2;
  while (i < partes.length - 1 && medio(i + 1) < c) i++;
  if (i === partes.length - 1 || c < medio(0)) return clave(i);
  const f = lim((c - medio(i)) / (medio(i + 1) - medio(i))), k = quieto ? Math.round(f) : suave(.14, .86, f);
  return mezclar(i, k);
}

async function escena() {
  const prueba = document.createElement('canvas');
  if (!prueba.getContext('webgl2')) throw new Error('sin WebGL2');
  const { crearTraje } = await import('./traje.js');
  await document.fonts.load('600 46px "Mona Sans"');
  const enCelular = movil();
  traje = await crearTraje($('#lienzo'), { movil: enCelular, liviano: enCelular || Math.min(innerWidth, innerHeight) <= 500 });
  vestir();
  const est = traje.est, raton = { x: 0, y: 0, gx: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { raton.x = e.clientX / innerWidth * 2 - 1; raton.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

  // En "Arme su traje" se puede girar con el dedo o el ratón
  const telas = $('#telas'); let tira = null;
  telas.addEventListener('pointerdown', (e) => { if (!e.target.closest('.panel')) tira = { x: e.clientX, g: raton.gx }; });
  addEventListener('pointermove', (e) => { if (tira) raton.gx = lim(tira.g + (e.clientX - tira.x) / 320, -.55, .55); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => (tira = null));

  const inicio = performance.now(), etiquetas = $('#etiquetas'), lis = $$('li', etiquetas);
  let intro = !quieto && scrollY < innerHeight * .3, previo = inicio, viendo = true, ultimo = '';
  Object.assign(est, meta()); if (intro) Object.assign(est, SIN, { mesa: 1, camisa: 0 });
  new IntersectionObserver(([e]) => { viendo = e.isIntersecting; }).observe($('#taller'));
  let giroR = 0, inclR = 0;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    if (!viendo || document.hidden) { previo = ahora; return; }
    const dt = Math.min(.4, (ahora - previo) / 1000), t = (ahora - inicio) / 1000; previo = ahora;
    const m = meta();
    if (intro && (t > 4.2 || scrollY > innerHeight * .35)) intro = false;
    if (intro) {
      Object.assign(m, { tiza: suave(.1, 1.5, t), camisa: suave(1.1, 2.7, t), armado: suave(1.35, 3.3, t), manga: suave(1.35, 3.3, t), corbata: suave(2.1, 3.5, t), botones: suave(3, 3.9, t) });
      const k = 1 - suave(1.2, 2.8, t), f = movil() ? { x: 0, y: .05, escala: .48 } : { x: 0, y: -.03, escala: .92 };
      for (const n of ['x', 'y', 'escala']) m[n] += (f[n] - m[n]) * k;
      Object.assign(est, m);
    } else { const k = quieto ? 1 : 1 - Math.exp(-dt * 7); for (const n in m) est[n] += (m[n] - est[n]) * k; }
    const plano = 1 - est.armado * .0 - (est.camisa < .5 && est.armado < .5 ? .75 : 0), kr = quieto ? 1 : 1 - Math.exp(-dt * 5);
    if (!tira && scrollY + innerHeight / 2 < telas.offsetTop) raton.gx *= .96;
    giroR += ((quieto ? 0 : raton.x * .13 * plano) + raton.gx - giroR) * kr; inclR += ((quieto ? 0 : raton.y * .035 * plano) - inclR) * kr;
    const g = est.giro; est.giro += giroR; est.inclina = inclR;
    const firma = Object.values(est).map((v) => v.toFixed(4)).join();
    if (firma !== ultimo || sucio) { traje.pintar(); ultimo = firma; sucio = false; marcar(); }
    est.giro = g;
  }
  const PUNTOS = [[.62, -.95], [.12, -3.4], [2.52, -6.5, 1.1]];
  function marcar() {
    const s = partes[partes.length - 1], r = s.getBoundingClientRect(), ver = (movil() ? r.top < innerHeight * .5 && r.bottom > innerHeight * .85 : Math.abs(r.top) < innerHeight * .3) && est.armado < .1;
    etiquetas.classList.toggle('ver', ver); if (!ver) return;
    const lejos = movil() ? 26 : 56;
    lis.forEach((li, i) => { const [x, y] = traje.punto(...PUNTOS[i]); li.style.transform = `translate(${Math.min(x + lejos, innerWidth - li.offsetWidth - 8)}px, ${y - r.top - 18}px)`; });
  }
  const lienzo = $('#lienzo'); let talla = '';
  addEventListener('resize', () => { const t = lienzo.clientWidth + 'x' + lienzo.clientHeight; if (t !== talla) { talla = t; traje.medir(); sucio = true; } if (movil() !== enCelular) location.reload(); });
  requestAnimationFrame(cuadro);
}
let ancho = innerWidth; // al bajar, la barra del navegador del celular cambia el alto: eso no obliga a medir de nuevo
addEventListener('resize', () => { if (innerWidth === ancho) return; ancho = innerWidth; ajustarLetrero(); ajustarLineas(); });
vestir();
escena().catch((e) => { console.warn(e.message); document.documentElement.classList.add('sin3d'); });

/* Perchero: se arrastra y los retazos se balancean con la velocidad */
{
  const p = $('#perchero'), items = $$('li', p); let v = 0, x0 = p.scrollLeft, a = items.map(() => 0), w = items.map(() => 0), arr = null, activo = false, yo = scrollY;
  p.addEventListener('click', (e) => { const b = e.target.closest('.etiqueta'), abierta = b?.getAttribute('aria-expanded') === 'true'; $$('.etiqueta', p).forEach((x) => x.setAttribute('aria-expanded', 'false')); if (b && !abierta) b.setAttribute('aria-expanded', 'true'); });
  p.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.target.closest('.etiqueta')) { arr = { x: e.clientX, s: p.scrollLeft }; p.classList.add('agarrado'); p.setPointerCapture(e.pointerId); } });
  p.addEventListener('pointermove', (e) => { if (arr) p.scrollLeft = arr.s - (e.clientX - arr.x); });
  for (const n of ['pointerup', 'pointercancel']) p.addEventListener(n, () => { arr = null; p.classList.remove('agarrado'); });
  const mover = () => {
    if (!activo) return; requestAnimationFrame(mover);
    v = (p.scrollLeft - x0) * .5 + (scrollY - yo) * .12; x0 = p.scrollLeft; yo = scrollY;
    items.forEach((li, i) => { w[i] += (-a[i] * (.018 + i % 3 * .003) + v * (.055 + i % 2 * .012)) ; w[i] *= .955; a[i] = lim(a[i] + w[i], -11, 11); li.style.transform = `rotate(${a[i].toFixed(2)}deg)`; });
  };
  if (!quieto) new IntersectionObserver(([e]) => { if (e.isIntersecting && !activo) { activo = true; x0 = p.scrollLeft; yo = scrollY; mover(); } else if (!e.isIntersecting) activo = false; }).observe(p);
}

/* Abierto o cerrado según la hora de Santiago. Horas en minutos desde medianoche. */
{
  const horario = { 1: [630, 1170], 2: [630, 1170], 3: [630, 1170], 4: [630, 1170], 5: [630, 1170], 6: [630, 840] };
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min = +p.hour * 60 + +p.minute;
  const h = horario[dia], hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, e = $('#estado');
  e.textContent = h && min >= h[0] && min < h[1] ? `Abierto ahora, hasta las ${hm(h[1])}` : h && min < h[0] ? `Cerrado, abre hoy a las ${hm(h[0])}` : 'Cerrado en este momento';
  e.hidden = false;
}
