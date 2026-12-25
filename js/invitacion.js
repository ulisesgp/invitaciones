"use strict";
const raiz = document.documentElement, portada = $("portada"), invitacion = $("invitacion");
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
invitacion.inert = true;

// Escena: todos los movimientos duran lo mismo y comparten el reloj. Los tiempos van en milisegundos.
const TOTAL = 15000, SUAVE = "cubic-bezier(.45, 0, .25, 1)";
const PAUSA = "M7 5h4v14H7zM14 5h4v14h-4z", SEGUIR = "M8 5v14l11-7z";
let pistas = [];
function mover(el, pasos) {
  const cuadros = pasos.map(([ms, estilo, easing = SUAVE]) => ({ offset: ms / TOTAL, easing, ...estilo }));
  if (cuadros[0].offset > 0) cuadros.unshift({ ...cuadros[0], offset: 0 });
  if (cuadros.at(-1).offset < 1) cuadros.push({ ...cuadros.at(-1), offset: 1 });
  const pista = el.animate(cuadros, { duration: TOTAL, fill: "both" });
  pista.pause();
  pistas.push(pista);
}
function armar() {
  const q = (s) => portada.querySelector(s), giro = (g, opacity = 1) => ({ transform: `rotateX(${g}deg)`, opacity });
  const camara = (y, z) => ({ transform: `translateY(calc(var(--an) * ${y})) scale(${z})` });
  mover($("camara"), [[0, camara(0, 1)], [3000, camara(0, 1.07)], [6600, camara(.1, 1)], [10600, camara(.14, 1.04)], [14200, camara(.63, 2.1)]]);
  mover(q(".titulo"), [[0, { opacity: 1 }], [1500, { opacity: 0 }]]);
  mover(q(".pista"), [[0, { opacity: 1 }], [600, { opacity: 0 }]]);
  mover(q(".cerrado"), [[2400, { opacity: 1 }], [3000, { opacity: 0 }]]);
  for (const capa of [".solapa-cerrada", ".sello"]) mover(q(capa), [[3000, giro(0), "cubic-bezier(.5, 0, .9, .6)"], [4900, giro(90)], [4901, giro(90, 0)]]);
  mover(q(".solapa"), [[4899, giro(-90, 0)], [4900, giro(-90), "cubic-bezier(.1, .4, .4, 1)"], [6900, giro(0)]]);
  mover(q(".carta"), [[6700, { transform: "none" }], [10600, { transform: "translateY(-54%)" }]]);
  mover(q(".velo"), [[12600, { opacity: 0 }], [13900, { opacity: 1 }]]);
  mover($("escena"), [[13900, { opacity: 1 }], [TOTAL, { opacity: 0 }]]);
  // Pétalos: [imagen, inicio, duración, de dónde sale, a dónde llega (en % del ancho), giro]
  [[1, 0, 7000, 12, 30, 200], [5, 700, 8000, 78, 62, -260], [3, 2200, 7500, 55, 80, 230], [2, 4200, 8000, 88, 70, -190], [6, 5200, 7500, 20, 6, 280], [4, 6400, 7000, 40, 18, -220], [1, 7600, 6000, 70, 90, 210]].forEach(([n, ini, dur, x0, x1, g]) => {
    const petalo = new Image();
    petalo.src = `${RAIZ}img/${raiz.dataset.color}/petalo-${n}.webp`; petalo.alt = ""; petalo.className = "petalo";
    $("petalos").append(petalo);
    const en = (x, y, a, opacity) => ({ transform: `translate(${x}vw, ${y}vh) rotate(${a}deg) rotateX(${a / 3}deg)`, opacity });
    mover(petalo, [[ini, en(x0, -25, 0, 1), "ease-in-out"], [ini + dur / 2, en((x0 + x1) / 2 + (x1 > x0 ? 7 : -7), 45, g / 2, 1), "ease-in-out"], [Math.min(ini + dur, TOTAL), en(x1, 115, g, 1)]]);
  });
  pistas[0].onfinish = terminar;
}
const corriendo = () => pistas[0]?.playState === "running";
function pintarBoton() {
  $("icono-pausa").setAttribute("d", corriendo() ? PAUSA : SEGUIR);
  $("pausa").setAttribute("aria-label", corriendo() ? "Pausar" : "Seguir");
}
function seguir() { pistas.forEach((p) => p.play()); pintarBoton(); requestAnimationFrame(reloj); }
function pausar() { pistas.forEach((p) => p.pause()); pintarBoton(); $("avance").value = pistas[0].currentTime / TOTAL * 1000; }
function reloj() {
  if (!corriendo()) return;
  $("avance").value = pistas[0].currentTime / TOTAL * 1000;
  requestAnimationFrame(reloj);
}
function terminar() {
  raiz.classList.remove("cerrada");
  invitacion.inert = false;
  $("nombre").focus({ preventScroll: true });
  tocar();
}
// La canción se oye con el reproductor de YouTube, que por sus reglas tiene que quedar a la vista.
// En Android y computadora empieza sola al abrir la invitación; en iPhone hay que tocar el video.
function tocar() {
  if (!evento?.cancion || !$("reproductor").hidden) return;
  $("reproductor").prepend(crear("iframe", { title: "Canción de la invitación", allow: "autoplay; encrypted-media", referrerPolicy: "strict-origin-when-cross-origin",
    src: `https://www.youtube-nocookie.com/embed/${evento.cancion}?autoplay=1&playsinline=1&rel=0&loop=1&playlist=${evento.cancion}` }));
  $("reproductor").hidden = false;
  $("musica").hidden = true;
}
function callar() {
  $("reproductor").querySelector("iframe")?.remove();
  $("reproductor").hidden = true;
  $("musica").hidden = !evento?.cancion;
}
$("musica").addEventListener("click", tocar);
$("quitar-musica").addEventListener("click", () => { callar(); $("musica").focus({ preventScroll: true }); });
function cerrar() {
  callar();
  pistas.forEach((p) => p.cancel());
  pistas = [];
  $("petalos").replaceChildren();
  $("controles").hidden = true;
  portada.classList.remove("en-marcha");
  $("avance").value = 0;
}
$("sobre").addEventListener("click", () => {
  if (pistas.length) return;
  if (quieto) return terminar();
  portada.classList.add("en-marcha");
  $("controles").hidden = false;
  armar();
  $("pausa").focus({ preventScroll: true });
  seguir();
});
$("escena").addEventListener("click", (e) => {
  // El toque que abre el sobre no cuenta como pausa
  if (!pistas.length || pistas[0].currentTime < 300) return;
  corriendo() ? pausar() : seguir();
});
$("pausa").addEventListener("click", () => corriendo() ? pausar() : seguir());
let ibaCorriendo = false;
$("avance").addEventListener("pointerdown", () => { ibaCorriendo = corriendo(); });
$("avance").addEventListener("input", (e) => {
  const t = Math.min(e.target.value / 1000 * TOTAL, TOTAL - 50);
  pistas.forEach((p) => { p.pause(); p.currentTime = t; });
  pintarBoton();
});
$("avance").addEventListener("change", () => { if (ibaCorriendo) seguir(); });
$("saltar").addEventListener("click", terminar);
$("otra").addEventListener("click", () => {
  scrollTo(0, 0);
  cerrar();
  raiz.classList.add("cerrada");
  invitacion.inert = true;
  $("sobre").focus({ preventScroll: true });
});

// Datos: el enlace trae una clave secreta después del #. Si empieza con "muestra-", es la vista previa con marca de agua.
const [, esMuestra, clave] = /^#(muestra-)?([0-9a-f]{32})$/.exec(location.hash) || [];
let evento, familia;

async function cargar() {
  $("reintentar").hidden = true;
  $("espera-texto").textContent = "Abriendo tu invitación…";
  try {
    if (!clave) throw new Error("Este enlace está incompleto. Pide que te lo manden otra vez.");
    const r = await pedir({ accion: esMuestra ? "muestra" : "invitacion", clave });
    ({ evento, familia } = r);
    // Si después de mandar el enlace le cambiaron el color, se va a la página de ese color
    if (colorDe(evento) !== raiz.dataset.color) return location.replace(enlaceInvitacion(evento, location.hash.slice(1)));
    $("marca").hidden = !r.muestra;
    pintar();
    $("espera").hidden = true;
  } catch (error) {
    // No tiene caso abrir el sobre si no hay invitación
    portada.hidden = true;
    $("espera-texto").textContent = error.message;
    $("reintentar").hidden = error.codigo !== "conexion";
  }
}
$("reintentar").addEventListener("click", () => { portada.hidden = false; cargar(); });
addEventListener("hashchange", () => location.reload());

function pintar() {
  const tipo = TIPOS[evento.tipo];
  document.title = `${tipo.titulo}: ${evento.nombre}`;
  document.querySelectorAll("[data-titulo]").forEach((el) => { el.textContent = tipo.titulo; });
  document.querySelectorAll("[data-nombre]").forEach((el) => {
    el.textContent = evento.nombre;
    // La letra se achica según la palabra más larga, para que el nombre siempre quepa
    el.style.setProperty("--largo", Math.max(6, ...evento.nombre.split(" ").map((p) => p.length)));
  });
  $("sobre").setAttribute("aria-label", `Abrir la invitación ${aFestejo(evento)}`);
  // El sello lleva la inicial; en una boda, la de cada quien
  const iniciales = evento.nombre.split(/\s+(?:y|&)\s+/i).slice(0, 2).map((p) => p[0].toUpperCase());
  $("inicial").textContent = iniciales.join("&");
  $("inicial").style.setProperty("--letra", iniciales.length > 1 ? .062 : .115);
  $("fecha").textContent = enPalabras(evento.fecha, { weekday: "long", day: "numeric", month: "long" });
  $("para").replaceChildren(familia.nombre, crear("small", {}, `Invitación para ${cuantos(familia.lugares, "persona", "personas")}`));
  $("frase").textContent = tipo.frase;
  $("musica").hidden = !evento.cancion;
  $("lugares").replaceChildren(...[1, 2].filter((n) => evento[`lugar${n}`]).map((n) => {
    const mapa = evento[`mapa${n}`], esEnlace = mapa.startsWith("https://");
    return crear("div", {}, crear("dt", {}, evento[`lugar${n}`]),
      crear("dd", {}, horaDe(evento[`hora${n}`]), crear("br"), evento[`sitio${n}`], ...(mapa && !esEnlace ? [crear("br"), mapa] : []), crear("br"),
        crear("a", { className: "boton", target: "_blank", rel: "noopener", href: esEnlace ? mapa : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${evento[`sitio${n}`]} ${mapa}`)}`, "aria-label": `Cómo llegar: ${evento[`lugar${n}`]}` }, "Cómo llegar")));
  }));
  $("confirmar").personas.replaceChildren(...Array.from({ length: familia.lugares }, (_, i) => crear("option", { value: i + 1 }, String(i + 1))));
  contar();
  verRespuesta(!familia.respuesta);
}

// Hora del centro de México, aunque el invitado abra su enlace desde otro lugar
function contar() {
  if (!evento) return;
  const t = Math.floor((new Date(`${evento.fecha}T${evento.hora1}:00-06:00`) - new Date()) / 1000);
  $("cuenta").hidden = t <= 0;
  $("d").textContent = Math.floor(t / 86400);
  $("h").textContent = Math.floor(t / 3600) % 24;
  $("m").textContent = Math.floor(t / 60) % 60;
  $("s").textContent = t % 60;
}
setInterval(contar, 1000);

function verRespuesta(preguntar) {
  const { respuesta, personas, lugares } = familia, f = $("confirmar"), caja = $("respuesta");
  preguntar = preguntar && !evento.cerrada;
  f.hidden = !preguntar;
  caja.hidden = preguntar;
  $("pregunta").textContent = respuesta && !preguntar ? "Tu respuesta" : lugares > 1 ? "¿Van a venir?" : "¿Vas a venir?";
  $("limite").hidden = !preguntar || !evento.limite;
  $("limite").textContent = evento.limite ? `Confirma a más tardar el ${enPalabras(evento.limite)}.` : "";
  if (preguntar) {
    f.va.value = respuesta || "si";
    f.personas.value = personas || lugares;
    $("cuantos").hidden = f.va.value === "no" || lugares === 1;
    return;
  }
  const texto = !respuesta ? "Ya se cerró la confirmación. Avísale directamente a quien te invitó."
    : respuesta === "no" ? "Avisaste que no puedes ir. Gracias por decirnos." : personas === 1 ? "¡Gracias! Confirmaste para 1 persona." : `¡Gracias! Confirmaste para ${personas} personas.`;
  const mensaje = `Hola, respuesta de ${familia.nombre}: ${respuesta === "si" ? `${personas === 1 ? "va 1 persona" : `van ${personas} personas`}` : lugares === 1 ? "no podrá ir" : "no podrán ir"} ${aFestejo(evento)}.`;
  caja.replaceChildren(crear("p", { className: "grande" }, texto),
    ...(respuesta && evento.whatsapp && !esMuestra ? [crear("a", { className: "boton", href: wa(mensaje, evento.whatsapp), target: "_blank", rel: "noopener" }, "Avisar también por WhatsApp")] : []),
    ...(respuesta && !evento.cerrada ? [boton("Cambiar mi respuesta", () => { verRespuesta(true); f.va[0].focus(); }, "suave")] : []));
}

$("confirmar").addEventListener("change", (e) => { if (e.target.name === "va") $("cuantos").hidden = e.target.value === "no" || familia.lugares === 1; });
$("confirmar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, b = f.querySelector("button"), respuesta = f.va.value, personas = respuesta === "si" ? Number(f.personas.value) : 0;
  if (b.disabled) return;
  b.disabled = true; b.textContent = "Guardando…"; $("error").textContent = "";
  try {
    familia = esMuestra ? { ...familia, respuesta, personas } : (await pedir({ accion: "contestar", clave, respuesta, personas })).familia;
    verRespuesta(false);
    $("respuesta").focus({ preventScroll: true });
  } catch (error) { $("error").textContent = error.message; }
  b.disabled = false; b.textContent = "Confirmar asistencia";
});
cargar();
