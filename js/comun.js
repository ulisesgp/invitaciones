"use strict";
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "/api" : DIRECCION;
const $ = (id) => document.getElementById(id);
const TIPOS = {
  xv: { nombre: "XV años", titulo: "Mis XV años", de: "los XV años de", frase: "Quiero que me acompañes" },
  boda: { nombre: "Boda", titulo: "Nuestra boda", de: "la boda de", frase: "Queremos que nos acompañes" },
  bautizo: { nombre: "Bautizo", titulo: "Mi bautizo", de: "el bautizo de", frase: "Quiero que me acompañes" },
  comunion: { nombre: "Primera comunión", titulo: "Mi primera comunión", de: "la primera comunión de", frase: "Quiero que me acompañes" },
  cumple: { nombre: "Cumpleaños", titulo: "Mi cumpleaños", de: "el cumpleaños de", frase: "Quiero que me acompañes" },
  baby: { nombre: "Baby shower", titulo: "Baby shower", de: "el baby shower de", frase: "Queremos que nos acompañes" },
  graduacion: { nombre: "Graduación", titulo: "Mi graduación", de: "la graduación de", frase: "Quiero que me acompañes" },
};
// La primera es la de siempre y vive en la raíz; cada una de las demás tiene su carpeta, para que la vista previa de WhatsApp salga de su color
const COLORES = { rosa: "Rosa", "rosa-mexicano": "Rosa mexicano", rojo: "Rojo", champana: "Champaña", verde: "Verde", turquesa: "Turquesa", "azul-cielo": "Azul cielo", "azul-rey": "Azul rey", lila: "Lila", negro: "Negro" };
Object.assign(COLORES, DISENOS); // los diseños hechos a la idea de un cliente se escogen igual que un color
const colorDe = (e) => (Object.hasOwn(COLORES, e?.color || "") ? e.color : "rosa");
const festejo = (e) => `${TIPOS[e.tipo].de} ${e.nombre}`;
const aFestejo = (e) => `a ${festejo(e)}`.replace(/^a el /, "al ");
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const fechaDe = (t) => { const [a, m, d] = t.split("-"); return new Date(+a, m - 1, +d); };
const enPalabras = (t, forma = { day: "numeric", month: "long" }) => fechaDe(t).toLocaleDateString("es-MX", forma).replace(",", "");
const horaDe = (t) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, 0)} ${h < 12 ? "a.m." : "p.m."}`; };
const wa = (texto, numero = "") => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
const enlace = (carpeta, clave) => new URL(`${carpeta}#${clave}`, RAIZ).href;
const enlaceInvitacion = (e, clave) => enlace(colorDe(e) === "rosa" ? "" : `${colorDe(e)}/`, clave);
const RAIZ = new URL("../", document.currentScript.src).href;

async function pedir(cuerpo) {
  if (!API) throw new Error("Esta página todavía no está conectada.");
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 40000);
  let r;
  try { r = await (await fetch(API, { method: "POST", body: JSON.stringify(cuerpo), credentials: "omit", signal: corte.signal })).json(); }
  catch { throw Object.assign(new Error("No hubo conexión. Revisa tu internet e intenta otra vez."), { codigo: "conexion" }); }
  finally { clearTimeout(reloj); }
  if (r.ok) return r;
  throw Object.assign(new Error(r.mensaje || "Algo falló. Intenta otra vez."), { codigo: r.error });
}

// Arma los elementos con texto, nunca con HTML, para que un nombre no pueda meter código
function crear(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  Object.entries(atributos).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v);
  });
  el.append(...hijos.filter((h) => h !== null && h !== undefined && h !== false));
  return el;
}
const boton = (texto, onclick, className = "", aria) => crear("button", { type: "button", className, onclick, "aria-label": aria }, texto);

async function copiar(texto, b) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const caja = crear("textarea", { value: texto, className: "copia", readOnly: true });
    document.body.append(caja); caja.select(); document.execCommand("copy"); caja.remove();
  }
  const antes = b.textContent; b.textContent = "Copiado"; setTimeout(() => { b.textContent = antes; }, 1800);
}

let relojAviso;
function avisar(texto, deshacer) {
  clearTimeout(relojAviso);
  const caja = $("aviso");
  caja.replaceChildren(crear("span", {}, texto), ...(deshacer ? [boton("Deshacer", () => { caja.replaceChildren(); deshacer(); })] : []));
  relojAviso = setTimeout(() => caja.replaceChildren(), deshacer ? 9000 : 5000);
}
