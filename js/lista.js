"use strict";
const [, clave] = /^#([0-9a-f]{32})$/.exec(location.hash) || [];
const contenido = $("contenido");
const FILTROS = { todos: "Todos", falta: "Faltan", si: "Van", no: "No pueden", papelera: "Papelera" };
let evento, invitados, filtro = "todos", busca = "", editando = "", borrando = "", resaltado = "", ficha = null, guardando = 0, vuelta = 0;
const partes = {};

const igual = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const vivos = () => invitados.filter((i) => !i.borrado);
const enFiltro = (i, f = filtro) => f === "papelera" ? i.borrado : !i.borrado && (f === "todos" || (f === "falta" ? !i.respuesta : i.respuesta === f));
const suma = (l) => l.reduce((t, i) => t + i.personas, 0);
const enfocar = (s) => contenido.querySelector(s)?.focus({ preventScroll: true });
const cerrarFicha = () => { editando = borrando = ""; ficha = null; };

function recibir(r) { ({ evento, invitados } = r); pintar(); }
async function mandar(accion, datos) {
  guardando++; vuelta++;
  try { recibir(await pedir({ accion, clave, ...datos })); return true; }
  catch (error) {
    if (error.codigo === "termino" || error.codigo === "enlace") cerrar(error.message);
    if (error.codigo === "cambio") { cerrarFicha(); await cargar().catch(() => {}); }
    throw error;
  } finally { guardando--; }
}
const intentar = (...a) => mandar(...a).catch((error) => { avisar(error.message); pintar(); return false; });
async function cargar() {
  const mia = ++vuelta, r = await pedir({ accion: "lista", clave });
  if (mia === vuelta) recibir(r); // si mientras tanto se guardó algo, esta copia ya es vieja
}
function cerrar(mensaje) { evento = null; contenido.replaceChildren(crear("p", { className: "espera", role: "alert" }, mensaje)); }
async function empezar() {
  if (!clave) return cerrar("Este enlace está incompleto. Pide que te lo manden otra vez.");
  try { await cargar(); }
  catch (error) {
    cerrar(error.message);
    if (error.codigo === "conexion") contenido.append(boton("Intentar otra vez", empezar, "fuerte"));
  }
}

function formulario(i) {
  const id = i?.id || crypto.randomUUID();
  const contador = (nombre, etiqueta, valor, ayuda) => {
    const n = crear("input", { type: "number", id: `f-${nombre}`, name: nombre, value: valor, min: 1, max: 30, required: true, inputMode: "numeric" });
    const mover = (d) => () => { n.value = Math.min(30, Math.max(1, (Number(n.value) || 1) + d)); };
    return crear("div", {}, crear("label", { htmlFor: `f-${nombre}` }, etiqueta), crear("div", { className: "contador" }, boton("−", mover(-1), "", `Menos: ${etiqueta}`), n, boton("+", mover(1), "", `Más: ${etiqueta}`)), ayuda && crear("small", {}, ayuda));
  };
  const personas = contador("personas", "¿Cuántos van?", i?.personas || i?.lugares || 1);
  const opcion = (valor, texto) => crear("label", {}, crear("input", { type: "radio", name: "respuesta", value: valor, checked: (i?.respuesta || "") === valor, onchange: () => { personas.hidden = valor !== "si"; } }), texto);
  personas.hidden = i?.respuesta !== "si";
  const error = crear("p", { className: "error", role: "alert" });
  const salir = () => { cerrarFicha(); pintar(); enfocar(i ? `[data-id="${id}"] .editar` : ".agregar"); };
  return crear("form", { className: "ficha", noValidate: true, onkeydown: (e) => { if (e.key === "Escape") salir(); }, onsubmit: async (e) => {
    e.preventDefault();
    const f = e.target, b = f.querySelector("[type=submit]"), nombre = f.nombre.value.trim(), respuesta = f.respuesta.value;
    if (b.disabled) return;
    b.disabled = true; b.textContent = "Guardando…"; error.textContent = "";
    try {
      const registro = { id, nombre, lugares: Number(f.lugares.value), respuesta, personas: Number(f.personas.value), modificado: i?.modificado };
      await mandar("invitado", { registro });
      resaltado = id; cerrarFicha(); if (!i) { filtro = "todos"; busca = partes.buscar.value = ""; }
      pintar(); enfocar(`[data-id="${id}"] ${i ? ".editar" : ".enviar"}`);
      avisar(i ? `Guardaste los cambios de ${nombre}.` : `Agregaste a ${nombre}. Ahora envíale su invitación.`);
    } catch (fallo) { error.textContent = fallo.message; if (!ficha) avisar(fallo.message); }
    b.disabled = false; b.textContent = i ? "Guardar" : "Agregar";
  } },
    crear("label", {}, "Nombre", crear("input", { type: "text", name: "nombre", value: i?.nombre || "", maxLength: 60, autocomplete: "off", placeholder: "Familia Ramírez" })),
    contador("lugares", "¿Para cuántas personas es?", i?.lugares || 2, "No podrán confirmar más de las que pongas."),
    crear("fieldset", {}, crear("legend", {}, "¿Ya te contestó?"), crear("div", { className: "opciones" }, opcion("", "Todavía no"), opcion("si", "Sí va"), opcion("no", "No puede"))),
    personas, error,
    crear("div", { className: "acciones" }, crear("button", { type: "submit", className: "fuerte" }, i ? "Guardar" : "Agregar"), boton("Cancelar", salir), i?.respuesta && boton("Copiar su enlace", (e) => copiar(enlaceInvitacion(evento, i.clave), e.currentTarget))));
}

function fila(i) {
  const li = crear("li", { className: i.id === resaltado ? "nuevo" : "", "data-id": i.id });
  if (editando === i.id) { li.append(ficha ||= formulario(i)); return li; }
  const estado = i.respuesta === "si" ? ["si", i.personas === i.lugares ? `Van ${i.personas}` : `Van ${i.personas} de ${i.lugares}`] : i.respuesta === "no" ? ["no", "No puede ir"] : ["falta", `Falta que conteste (${cuantos(i.lugares, "persona", "personas")})`];
  if (i.personas === 1 && i.respuesta === "si") estado[1] = estado[1].replace("Van", "Va");
  li.append(crear("div", { className: "quien" }, crear("strong", {}, i.nombre), crear("span", { className: estado[0] }, estado[1])));
  const acciones = crear("div", { className: "acciones" });
  li.append(acciones);
  if (i.borrado) {
    if (borrando === i.id) acciones.append(crear("span", {}, "¿Eliminar para siempre?"),
      boton("Sí, eliminar", async () => { cerrarFicha(); if (await intentar("eliminar", { id: i.id })) avisar(`Eliminaste a ${i.nombre} para siempre.`); }, "fuerte confirmar"),
      boton("No", () => { cerrarFicha(); pintar(); }));
    else acciones.append(
      boton("Restablecer", async () => { if (await intentar("papelera", { id: i.id, valor: false })) avisar(`${i.nombre} está otra vez en la lista.`); }, "", `Restablecer a ${i.nombre}`),
      boton("Eliminar para siempre", () => { cerrarFicha(); borrando = i.id; pintar(); enfocar(".confirmar"); }, "", `Eliminar para siempre a ${i.nombre}`));
    return li;
  }
  if (i.personas) acciones.append(crear("label", { className: "llego" }, crear("input", { type: "checkbox", checked: i.llego === "si", "aria-label": `Ya llegó ${i.nombre}`, onchange: (e) => {
    // Se marca al momento, para no detener la fila en la puerta
    i.llego = e.target.checked ? "si" : ""; pintar(); enfocar(`[data-id="${i.id}"] .llego input`);
    mandar("llego", { id: i.id, valor: i.llego === "si" }).catch(async (error) => { avisar(`No se guardó la llegada de ${i.nombre}. ${error.message}`); i.llego = i.llego ? "" : "si"; pintar(); });
  } }), "Ya llegó"));
  const url = enlaceInvitacion(evento, i.clave);
  if (!i.respuesta) acciones.append(crear("a", { className: "boton fuerte enviar", target: "_blank", rel: "noopener", "aria-label": `Enviar por WhatsApp a ${i.nombre}`, href: wa(`¡Hola! Tienes una invitación ${aFestejo(evento)}, para ${cuantos(i.lugares, "persona", "personas")}. Ábrela y confirma si vas:\n${url}`) }, "Enviar por WhatsApp"));
  if (!i.respuesta) acciones.append(boton("Copiar enlace", (e) => copiar(url, e.currentTarget), "", `Copiar el enlace de ${i.nombre}`));
  acciones.append(boton("Editar", () => { cerrarFicha(); editando = i.id; pintar(); enfocar(".ficha input"); }, "editar", `Editar a ${i.nombre}`),
    boton("Eliminar", async () => { if (await intentar("papelera", { id: i.id, valor: true })) avisar(`${i.nombre} está en la papelera.`, () => intentar("papelera", { id: i.id, valor: false })); }, "", `Eliminar a ${i.nombre}`));
  return li;
}

function armar() {
  partes.titulo = crear("h1"); partes.nota = crear("p", { className: "nota" }); partes.cifras = crear("dl", { className: "cifras" });
  partes.buscar = crear("input", { type: "search", className: "buscar", placeholder: "Buscar por nombre", "aria-label": "Buscar por nombre", oninput: (e) => { busca = e.target.value; pintar(); } });
  partes.filtros = crear("div", { className: "filtros", role: "group", "aria-label": "Qué invitados quieres ver" });
  partes.nueva = crear("div"); partes.filas = crear("div");
  contenido.replaceChildren(partes.titulo, partes.nota, partes.cifras,
    crear("div", { className: "herramientas" }, partes.buscar, boton("Agregar invitado", () => { cerrarFicha(); editando = "nuevo"; pintar(); enfocar(".ficha input"); }, "fuerte agregar"), partes.filtros),
    partes.nueva, partes.filas);
}
function pintar() {
  if (!evento) return;
  if (!partes.titulo?.isConnected) armar();
  const foco = document.activeElement, filtroConFoco = foco?.dataset?.filtro;
  const van = vivos();
  document.title = `Lista: ${mayuscula(festejo(evento))}`;
  partes.titulo.textContent = mayuscula(festejo(evento));
  partes.nota.textContent = `${mayuscula(enPalabras(evento.fecha, { weekday: "long", day: "numeric", month: "long" }))}. Tu lista y tus invitaciones están activas hasta el ${enPalabras(evento.hasta, { day: "numeric", month: "long", year: "numeric" })}; después se borran.`;
  const dato = (t, n) => crear("div", {}, crear("dt", {}, t), crear("dd", {}, String(n)));
  partes.cifras.replaceChildren(dato("Personas que van", suma(van)), dato("Ya llegaron", suma(van.filter((i) => i.llego))), dato("Faltan por contestar", van.filter((i) => !i.respuesta).length), dato("No pueden", van.filter((i) => i.respuesta === "no").length));
  partes.filtros.replaceChildren(...Object.entries(FILTROS).map(([k, t]) => crear("button", { type: "button", "data-filtro": k, "aria-pressed": String(filtro === k), onclick: () => { filtro = k; cerrarFicha(); pintar(); } }, `${t} (${invitados.filter((i) => enFiltro(i, k)).length})`)));
  partes.nueva.replaceChildren(...(editando === "nuevo" ? [ficha ||= formulario()] : []));
  const ver = invitados.filter((i) => enFiltro(i) && igual(i.nombre).includes(igual(busca.trim()))).reverse();
  partes.filas.replaceChildren(ver.length ? crear("ul", { className: "filas" }, ...ver.map(fila))
    : crear("p", { className: "vacio" }, busca.trim() ? "No hay nadie con ese nombre aquí." : filtro === "papelera" ? "La papelera está vacía." : filtro === "todos" ? "Todavía no hay invitados. Agrega el primero y envíale su invitación." : "Aquí no hay nadie por ahora."));
  // Volver a pintar no debe quitar el cursor de donde se estaba escribiendo
  if (filtroConFoco) enfocar(`[data-filtro="${filtroConFoco}"]`); else if (foco?.isConnected) foco.focus({ preventScroll: true });
}

const refrescar = () => { if (evento && !document.hidden && !guardando) cargar().catch((e) => { if (e.codigo === "termino" || e.codigo === "enlace") cerrar(e.message); }); };
setInterval(refrescar, 45000);
document.addEventListener("visibilitychange", refrescar);
addEventListener("hashchange", () => location.reload());
empezar();
