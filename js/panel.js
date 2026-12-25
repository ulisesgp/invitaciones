"use strict";
const SIN_USO_MIN = 15; // minutos sin tocar nada para volver a pedir el PIN
const app = $("app"), entrada = $("entrada"), contenido = $("contenido");
let llave = null, eventos = null, editando = "", borrando = "", ficha = null, ultimoUso = Date.now();
try { llave = sessionStorage.getItem("invitaciones-llave"); } catch { /* pedirá el PIN */ }
const enfocar = (s) => contenido.querySelector(s)?.focus({ preventScroll: true });
const cerrarFicha = () => { editando = borrando = ""; ficha = null; };

/* ---------- PIN ---------- */
function recordar(v) { llave = v; try { v ? sessionStorage.setItem("invitaciones-llave", v) : sessionStorage.removeItem("invitaciones-llave"); } catch { /* sigue mientras la página esté abierta */ } }
function bloquear() { recordar(null); eventos = null; app.hidden = true; contenido.replaceChildren(); $("aviso").replaceChildren(); entrada.hidden = false; $("pin").value = ""; $("pin").focus(); }
function abrir(r) { eventos = r.eventos; entrada.hidden = true; app.hidden = false; pintar(); }
async function mandar(accion, datos) {
  try { eventos = (await pedir({ accion, llave, ...datos })).eventos; }
  catch (error) { if (error.codigo === "sesion") bloquear(); throw error; }
}
$("form-pin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = e.target.querySelector("button"), pin = $("pin").value.trim();
  if (b.disabled) return;
  b.disabled = true; b.textContent = "Entrando…"; $("error-pin").textContent = "";
  try { const r = await pedir({ accion: "entrar", pin }); recordar(r.llave); $("pin").value = ""; ultimoUso = Date.now(); abrir(r); }
  catch (error) { $("error-pin").textContent = error.message; $("pin").value = ""; $("pin").focus(); }
  b.disabled = false; b.textContent = "Entrar";
});
$("salir").addEventListener("click", () => { const l = llave; bloquear(); pedir({ accion: "salir", llave: l }).catch(() => {}); });
for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => { ultimoUso = Date.now(); }, true);
const revisarUso = () => { if (llave && Date.now() - ultimoUso > SIN_USO_MIN * 60000 && !ficha) bloquear(); };
setInterval(revisarUso, 20000);
document.addEventListener("visibilitychange", () => { if (document.hidden) return; revisarUso(); if (llave && eventos && !ficha) mandar("eventos").then(pintar).catch(() => {}); });

/* ---------- Eventos ---------- */
const sobreDe = (color, alt = "") => crear("img", { src: `${RAIZ}img/${color}/mini.webp`, alt, width: 300, height: 187 });
function formulario(e) {
  const id = e?.id || crypto.randomUUID();
  const campo = (nombre, etiqueta, mas = {}, ayuda) => crear("label", {}, etiqueta, crear("input", { type: "text", name: nombre, value: e?.[nombre] || "", autocomplete: "off", ...mas }), ayuda && crear("small", {}, ayuda));
  const lugar = (n, titulo, ejemplo) => crear("fieldset", { className: "grupo" }, crear("legend", {}, titulo),
    crear("div", { className: "dos" }, campo(`lugar${n}`, "Qué es", { maxLength: 30, placeholder: ejemplo }), campo(`hora${n}`, "Hora", { type: "time" })),
    campo(`sitio${n}`, "Nombre del lugar", { maxLength: 120 }), campo(`mapa${n}`, "Dirección o enlace de Google Maps", { maxLength: 400 }));
  const tipo = crear("select", { name: "tipo" }, ...Object.entries(TIPOS).map(([k, t]) => crear("option", { value: k, selected: e?.tipo === k }, t.nombre)));
  const colores = crear("fieldset", {}, crear("legend", {}, "Color o diseño de la invitación"), crear("div", { className: "colores" }, ...Object.entries(COLORES).map(([k, t]) =>
    crear("label", {}, crear("input", { type: "radio", name: "color", value: k, checked: colorDe(e) === k }), sobreDe(k), crear("span", {}, t)))));
  const error = crear("p", { className: "error", role: "alert" });
  const salir = () => { cerrarFicha(); pintar(); };
  return crear("form", { className: "ficha", noValidate: true, onsubmit: async (ev) => {
    ev.preventDefault();
    const f = ev.target, b = f.querySelector("[type=submit]");
    if (b.disabled) return;
    b.disabled = true; b.textContent = "Guardando…"; error.textContent = "";
    try {
      await mandar("evento", { registro: { ...Object.fromEntries(new FormData(f)), id, modificado: e?.modificado } });
      cerrarFicha(); pintar(); avisar(e ? "Guardado. La invitación ya muestra los cambios." : "Evento creado. Ya puedes enviar la muestra.");
    } catch (fallo) { error.textContent = fallo.message; if (!llave) $("error-pin").textContent = fallo.message; }
    b.disabled = false; b.textContent = e ? "Guardar" : "Crear evento";
  } },
    crear("h2", {}, e ? "Editar evento" : "Evento nuevo"),
    crear("div", { className: "dos" }, crear("label", {}, "Qué evento es", tipo), campo("nombre", "Quién festeja", { maxLength: 40, placeholder: "Valeria" }, "Así sale en la invitación. En una boda: Ana y Luis")),
    crear("div", { className: "dos" }, campo("fecha", "Fecha del evento", { type: "date" }), campo("limite", "Confirmar a más tardar (opcional)", { type: "date" })),
    colores, lugar(1, "Primer lugar", "Misa"), lugar(2, "Segundo lugar (opcional)", "Fiesta"),
    campo("cancion", "Canción (opcional)", { type: "url", maxLength: 300, placeholder: "https://youtu.be/…", value: e?.cancion ? `https://youtu.be/${e.cancion}` : "" }, "Pega el enlace de YouTube de la canción que escogió. Después abre la muestra y revisa que suene: algunas canciones no dejan ponerse en otras páginas."),
    campo("whatsapp", "WhatsApp del cliente (opcional)", { type: "tel", value: e?.whatsapp?.slice(2) || "" }, "Los invitados verán un botón para avisarle también por WhatsApp."),
    error, crear("div", { className: "acciones" }, crear("button", { type: "submit", className: "fuerte" }, e ? "Guardar" : "Crear evento"), boton("Cancelar", salir)));
}

function tarjeta(e) {
  const li = crear("li", { className: `tarjeta${e.termino ? " terminado" : ""}` });
  if (editando === e.id) { li.append(ficha ||= formulario(e)); return li; }
  const hasta = enPalabras(e.hasta, { day: "numeric", month: "long", year: "numeric" });
  li.append(crear("div", { className: "cabeza" }, crear("div", {}, crear("h2", {}, mayuscula(festejo(e))),
    crear("p", { className: "nota" }, e.termino ? `Terminó el ${hasta}. Los invitados ya se borraron.` : `${mayuscula(enPalabras(e.fecha, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}. Activa hasta el ${hasta}.`),
    !e.termino && crear("p", {}, `${cuantos(e.invitaciones, "invitación", "invitaciones")}, ${cuantos(e.contestaron, "contestó", "contestaron")}, ${cuantos(e.van, "persona va", "personas van")}.`)), sobreDe(colorDe(e), `Color: ${COLORES[colorDe(e)]}`)));
  if (!e.termino) {
    const muestra = enlaceInvitacion(e, `muestra-${e.muestra}`), lista = enlace("lista/", e.clave);
    const paso = (titulo, url, mensaje, ver) => crear("div", {}, crear("strong", {}, titulo), crear("div", { className: "acciones" },
      crear("a", { className: "boton fuerte", target: "_blank", rel: "noopener", href: wa(mensaje, e.whatsapp), "aria-label": `Enviar por WhatsApp: ${titulo}` }, "Enviar por WhatsApp"),
      boton("Copiar mensaje", (ev) => copiar(mensaje, ev.currentTarget)), crear("a", { className: "boton", target: "_blank", rel: "noopener", href: url }, ver)));
    li.append(crear("div", { className: "pasos" },
      paso("Antes de que pague: la muestra", muestra, `Hola, esta es la muestra de la invitación para ${festejo(e)}. Dinos si quieres cambiar algo:\n${muestra}\n\nLa invitación y la lista de invitados estarán activas hasta 30 días después del evento (${hasta}). Después se borran, y te entregamos la invitación en video para que la guardes de recuerdo.`, "Ver muestra"),
      paso("Cuando dé su anticipo: su lista", lista, `¡Listo! Esta es tu lista de invitados para ${festejo(e)}:\n${lista}\n\nAgrega a cada familia, pon para cuántas personas es y mándale su invitación con el botón de WhatsApp. Ahí verás quién va y quién falta por contestar.\n\nGuarda este enlace y no lo compartas: quien lo tenga puede cambiar tu lista. Estará activa hasta el ${hasta}.`, "Ver lista")));
  }
  li.append(borrando === e.id
    ? crear("div", { className: "acciones" }, crear("span", {}, "¿Eliminar este evento con todos sus invitados? No se puede recuperar."),
      boton("Sí, eliminar", async (ev) => { ev.currentTarget.disabled = true; try { await mandar("eliminarEvento", { id: e.id }); cerrarFicha(); avisar("Evento eliminado."); } catch (error) { avisar(error.message); } if (llave) pintar(); }, "fuerte confirmar"), boton("No", () => { cerrarFicha(); pintar(); }))
    : crear("div", { className: "acciones" }, !e.termino && boton("Editar", () => { cerrarFicha(); editando = e.id; pintar(); enfocar(".ficha input"); }, "", `Editar ${festejo(e)}`), boton("Eliminar", () => { cerrarFicha(); borrando = e.id; pintar(); enfocar(".confirmar"); }, "", `Eliminar ${festejo(e)}`)));
  return li;
}

function pintar() {
  if (!eventos) return;
  const orden = [...eventos].sort((a, b) => a.termino - b.termino || a.fecha.localeCompare(b.fecha));
  contenido.replaceChildren(crear("h1", {}, "Eventos"),
    editando === "nuevo" ? (ficha ||= formulario()) : crear("div", { className: "herramientas" }, boton("Evento nuevo", () => { cerrarFicha(); editando = "nuevo"; pintar(); enfocar("select"); }, "fuerte")),
    orden.length ? crear("ul", { className: "filas" }, ...orden.map(tarjeta)) : crear("p", { className: "vacio" }, "Todavía no hay eventos. Crea el primero cuando tengas un cliente."));
}

if (llave) pedir({ accion: "eventos", llave }).then(abrir).catch((error) => { bloquear(); if (error.codigo !== "sesion") $("error-pin").textContent = error.message; });
else $("pin").focus();
