/* ===============================================================
   Mis recetas: lógica de la web
   No hace falta tocar este archivo para usar la web.
   =============================================================== */
(function () {
  "use strict";

  // ---------- Configuración y modo ----------
  const cfg = window.RECETAS_CONFIG || {};
  const MODO_DEMO =
    !cfg.supabaseUrl || !cfg.supabaseKey ||
    cfg.supabaseUrl.includes("TU-PROYECTO") || cfg.supabaseKey.includes("PEGA-AQUI");
  const sb = !MODO_DEMO && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;
  const ALMACEN = "fotos-recetas";

  const app = document.getElementById("app");
  const menu = document.getElementById("menu");

  // ---------- Utilidades ----------
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const normal = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const comparar = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "es", { sensitivity: "base", numeric: true });
  const urlSegura = (u) => /^https?:\/\/[^\s]+$/i.test(String(u || "").trim());
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const parrafos = (txt) => String(txt || "").split(/\n{2,}|\n(?=- )/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

  let temporizador;
  function avisar(texto, tipo = "ok", ms = 3500) {
    const el = document.getElementById("mensaje");
    el.textContent = texto;
    el.className = "mensaje mensaje-" + tipo;
    el.hidden = false;
    clearTimeout(temporizador);
    if (ms) temporizador = setTimeout(() => { el.hidden = true; }, ms);
  }

  function limpiarReceta(r) {
    const txt = (v) => { const s = String(v ?? "").trim(); return s === "" ? null : s; };
    return {
      titulo: txt(r.titulo) || "Sin título",
      categoria: txt(r.categoria) || "Sin categoría",
      enlace: urlSegura(r.enlace) ? String(r.enlace).trim() : null,
      foto: txt(r.foto),
      grupos: (Array.isArray(r.grupos) ? r.grupos : [])
        .map((g) => ({
          nombre: String(g.nombre ?? "").trim() || "Ingredientes",
          ingredientes: (Array.isArray(g.ingredientes) ? g.ingredientes : []).map((i) => String(i).trim()).filter(Boolean),
        }))
        .filter((g) => g.ingredientes.length),
      elaboracion: txt(r.elaboracion),
    };
  }

  // Un plato dibujado para las recetas sin foto (el color sale de la categoría)
  const COLORES = [["#e8572a", "#f4b13e", "#fde3cf"], ["#7fae3a", "#d9432f", "#e4f0d3"], ["#f3c25b", "#8b4513", "#f6e6c8"], ["#d9432f", "#7fae3a", "#f7d6cf"], ["#f08a5d", "#f4d35e", "#d7e8f5"], ["#8a5a2b", "#c8502d", "#ecdcc8"]];
  function plato(texto) {
    let h = 0; for (const c of normal(texto)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const [a, b, f] = COLORES[h % COLORES.length];
    return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><rect width='400' height='300' fill='${f}'/><ellipse cx='200' cy='170' rx='150' ry='112' fill='#0000001a'/><circle cx='200' cy='150' r='118' fill='#fff'/><circle cx='200' cy='150' r='92' fill='#f1f1ee'/><circle cx='200' cy='150' r='70' fill='${a}'/><circle cx='176' cy='132' r='22' fill='${b}'/><circle cx='228' cy='166' r='16' fill='${b}'/><circle cx='214' cy='122' r='9' fill='#ffffff66'/></svg>`);
  }

  // Reduce la foto para que pese poco (y cargue rápido en el móvil)
  function reducirImagen(blob, lado = 1200, calidad = 0.82) {
    return new Promise((resolver, fallar) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const k = Math.min(1, lado / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolver(b) : fallar(new Error("No se pudo preparar la foto."))), "image/jpeg", calidad);
      };
      img.onerror = () => { URL.revokeObjectURL(url); fallar(new Error("La foto no se puede leer.")); };
      img.src = url;
    });
  }
  const blobADataUrl = (b) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(b); });
  const dataUrlABlob = async (d) => (await fetch(d)).blob();

  // ---------- Acceso a datos ----------
  const CLAVE_DEMO = "mis-recetas-demo";
  const FOTO_ALBONDIGAS = "data:image/jpeg;base64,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";
  const ejemplos = [
    { titulo: "Albóndigas de pollo", categoria: "Carnes", foto: FOTO_ALBONDIGAS, enlace: null,
      grupos: [{ nombre: "Ingredientes", ingredientes: ["Carne picada de pollo", "Huevo", "Miga de pan", "Leche", "Sal", "Ajo", "Perejil", "Especias al gusto"] },
               { nombre: "Para la salsa", ingredientes: ["Cebolla", "Pimiento", "Harina", "Caldo de pollo"] }],
      elaboracion: "Comenzamos poniendo en un bol todos los ingredientes para hacer las albóndigas: carne picada de pollo, huevo, queso rallado, miga de pan mojada en leche, sal, ajo y perejil picados y las especias.\n\nFormamos las albóndigas, las pasamos por harina y las doramos en una sartén con aceite. Reservamos.\n\nEn el mismo aceite pochamos la cebolla y el pimiento, añadimos una cucharada de harina y el caldo, y dejamos que espese. Metemos las albóndigas en la salsa y cocemos 15 minutos a fuego suave." },
    { titulo: "Lentejas estofadas", categoria: "Legumbres", foto: null, enlace: null,
      grupos: [{ nombre: "Ingredientes", ingredientes: ["300 g de lentejas", "1 chorizo", "1 zanahoria", "1 patata", "Pimentón", "Laurel"] },
               { nombre: "Para el sofrito", ingredientes: ["Cebolla", "Pimiento verde", "Ajo", "Tomate"] }],
      elaboracion: "Hacemos un sofrito con la cebolla, el pimiento, el ajo y el tomate. Añadimos el pimentón y enseguida las lentejas, la verdura troceada, el chorizo y el laurel.\n\nCubrimos con agua y cocemos a fuego lento unos 40 minutos." },
    { titulo: "Flan de huevo", categoria: "Postres", foto: null, enlace: null,
      grupos: [{ nombre: "Ingredientes", ingredientes: ["4 huevos", "500 ml de leche", "100 g de azúcar", "Vainilla"] },
               { nombre: "Para el caramelo", ingredientes: ["80 g de azúcar", "Unas gotas de agua"] }],
      elaboracion: "Hacemos el caramelo y lo repartimos en las flaneras. Batimos huevos, leche, azúcar y vainilla, rellenamos y cocemos al baño maría 45 minutos a 180 °C." },
  ];

  const datosDemo = {
    leer() {
      try { const g = localStorage.getItem(CLAVE_DEMO); if (g) return JSON.parse(g); } catch (e) { /* sin almacenamiento */ }
      const lista = ejemplos.map((r, i) => ({ id: i + 1, creado: new Date(Date.now() - i * 864e5).toISOString(), ...r }));
      this.escribir(lista);
      return lista;
    },
    escribir(lista) {
      try { localStorage.setItem(CLAVE_DEMO, JSON.stringify(lista)); } catch (e) { avisar("El navegador no tiene sitio para guardar más en modo demostración.", "error"); }
    },
    async sesion() { return { demo: true }; },
    async entrar() { return { demo: true }; },
    async salir() {},
    async listar() { return this.leer(); },
    async guardar(receta, id) {
      const lista = this.leer();
      if (id) {
        const i = lista.findIndex((r) => String(r.id) === String(id));
        if (i < 0) throw new Error("No se encontró la receta.");
        lista[i] = { ...lista[i], ...receta };
        this.escribir(lista);
        return lista[i];
      }
      const nueva = { id: lista.reduce((m, r) => Math.max(m, Number(r.id)), 0) + 1, creado: new Date().toISOString(), ...receta };
      lista.push(nueva);
      this.escribir(lista);
      return nueva;
    },
    async borrar(id) { this.escribir(this.leer().filter((r) => String(r.id) !== String(id))); },
    async subirFoto(blob) { return blobADataUrl(await reducirImagen(blob, 800, 0.75)); },
    async borrarFoto() {},
    async urlsFotos() {},
    urlFoto(r) { return r.foto || ""; },
    async descargarFoto(r) { return r.foto || null; },
  };

  const COLUMNAS = "id,titulo,categoria,enlace,foto,grupos,elaboracion,creado";
  const urls = new Map(); // ruta de la foto → dirección temporal para verla
  const datosSupabase = {
    async sesion() { const { data } = await sb.auth.getSession(); return data.session; },
    async entrar(email, clave) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: clave });
      if (error) throw new Error("No se pudo entrar: revisa el correo y la contraseña.");
      return data.session;
    },
    async salir() { await sb.auth.signOut(); },
    async listar() {
      const todas = [];
      for (let desde = 0; ; desde += 1000) {
        const { data, error } = await sb.from("recetas").select(COLUMNAS).range(desde, desde + 999);
        if (error) throw error;
        todas.push(...data);
        if (data.length < 1000) break;
      }
      await this.urlsFotos(todas);
      return todas;
    },
    async guardar(receta, id) {
      const q = id ? sb.from("recetas").update(receta).eq("id", id) : sb.from("recetas").insert(receta);
      const { data, error } = await q.select(COLUMNAS).single();
      if (error) throw error;
      await this.urlsFotos([data]);
      return data;
    },
    async borrar(id) {
      const { error } = await sb.from("recetas").delete().eq("id", id);
      if (error) throw error;
    },
    async subirFoto(blob) {
      const { data: { user } } = await sb.auth.getUser();
      const ruta = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await sb.storage.from(ALMACEN).upload(ruta, await reducirImagen(blob), { contentType: "image/jpeg" });
      if (error) throw new Error("No se pudo subir la foto: " + error.message);
      return ruta;
    },
    async borrarFoto(ruta) { if (ruta) await sb.storage.from(ALMACEN).remove([ruta]); },
    // Pide de una vez las direcciones de todas las fotos (valen 12 horas)
    async urlsFotos(lista) {
      const rutas = [...new Set(lista.map((r) => r.foto).filter((f) => f && !urls.has(f)))];
      for (let i = 0; i < rutas.length; i += 100) {
        const { data } = await sb.storage.from(ALMACEN).createSignedUrls(rutas.slice(i, i + 100), 43200);
        (data || []).forEach((d) => { if (d.signedUrl) urls.set(d.path, d.signedUrl); });
      }
    },
    urlFoto(r) { return r.foto ? urls.get(r.foto) || "" : ""; },
    async descargarFoto(r) {
      if (!r.foto) return null;
      const { data, error } = await sb.storage.from(ALMACEN).download(r.foto);
      return error ? null : blobADataUrl(data);
    },
  };

  const datos = MODO_DEMO ? datosDemo : datosSupabase;

  // ---------- Estado ----------
  let recetas = [];
  let categoria = "Todas";
  let texto = "";
  let orden = "titulo";
  let conectado = false;
  const recargar = async () => { recetas = await datos.listar(); };
  const buscar = (id) => recetas.find((r) => String(r.id) === String(id));
  const categorias = () => [...new Set(recetas.map((r) => r.categoria || "Sin categoría"))].sort(comparar);
  const fotoDe = (r) => datos.urlFoto(r) || plato(r.categoria || r.titulo);
  const nIngredientes = (r) => (r.grupos || []).reduce((n, g) => n + (g.ingredientes || []).length, 0);

  // ---------- Vistas ----------
  function vistaEntrar(error) {
    menu.hidden = true;
    app.innerHTML = `
      <section class="tarjeta entrar">
        <h1>Entrar</h1>
        <p class="suave">Tus recetas son privadas. Usa el mismo correo y contraseña que en tu web de libros.</p>
        <form id="form-entrar" class="formulario">
          <label>Correo electrónico <input type="email" name="email" required autocomplete="username"></label>
          <label>Contraseña <input type="password" name="clave" required autocomplete="current-password"></label>
          ${error ? `<p class="error">${esc(error)}</p>` : ""}
          <button type="submit" class="boton boton-principal">Entrar</button>
        </form>
      </section>`;
    document.getElementById("form-entrar").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const btn = e.target.querySelector("button");
      btn.disabled = true; btn.textContent = "Entrando…";
      try {
        await datos.entrar(f.get("email"), f.get("clave"));
        await recargar();
        conectado = true; menu.hidden = false;
        mostrar();
      } catch (err) { vistaEntrar(err.message); }
    });
  }

  function vistaLista() {
    const cats = categorias();
    if (categoria !== "Todas" && !cats.includes(categoria)) categoria = "Todas";
    app.innerHTML = `
      <nav class="pestanas" id="pestanas" aria-label="Categorías">
        ${["Todas", ...cats].map((c) => `<button type="button" class="pestana" data-c="${esc(c)}" aria-pressed="${c === categoria}">${esc(c)}<span>${c === "Todas" ? recetas.length : recetas.filter((r) => (r.categoria || "Sin categoría") === c).length}</span></button>`).join("")}
      </nav>
      <div class="barra-busqueda">
        <input type="search" id="buscar" placeholder="Buscar por nombre, ingrediente o elaboración…" value="${esc(texto)}" aria-label="Buscar">
        <select id="orden" aria-label="Ordenar">
          <option value="titulo">Ordenar de la A a la Z</option>
          <option value="recientes">Las últimas añadidas primero</option>
        </select>
      </div>
      <p id="contador" class="suave"></p>
      <section id="resultados" class="rejilla"></section>`;
    document.getElementById("orden").value = orden;
    document.getElementById("pestanas").addEventListener("click", (e) => {
      const b = e.target.closest(".pestana"); if (!b) return;
      categoria = b.dataset.c;
      document.querySelectorAll(".pestana").forEach((p) => p.setAttribute("aria-pressed", p === b));
      pintarResultados();
    });
    document.getElementById("buscar").addEventListener("input", (e) => { texto = e.target.value; pintarResultados(); });
    document.getElementById("orden").addEventListener("change", (e) => { orden = e.target.value; pintarResultados(); });
    pintarResultados();
  }

  function pintarResultados() {
    const t = normal(texto).trim();
    const lista = recetas
      .filter((r) => categoria === "Todas" || (r.categoria || "Sin categoría") === categoria)
      .filter((r) => !t || normal([r.titulo, r.categoria, r.elaboracion, ...(r.grupos || []).flatMap((g) => [g.nombre, ...g.ingredientes])].join(" ")).includes(t))
      .sort((a, b) => (orden === "recientes" ? String(b.creado || "").localeCompare(String(a.creado || "")) : comparar(a.titulo, b.titulo)));
    document.getElementById("contador").textContent = plural(lista.length, "receta", "recetas");
    const caja = document.getElementById("resultados");
    if (!recetas.length) {
      caja.innerHTML = `<div class="vacio" style="grid-column:1/-1"><p>Todavía no tienes recetas.</p>
        <p class="acciones" style="justify-content:center"><a class="boton boton-principal" href="#/nueva">+ Añadir receta</a><a class="boton" href="#/importar">Importar desde Word</a></p></div>`;
      return;
    }
    caja.innerHTML = lista.length ? lista.map((r) => `
      <a class="receta-tarjeta" href="#/receta/${encodeURIComponent(r.id)}">
        <img class="foto" src="${esc(fotoDe(r))}" alt="" loading="lazy">
        <div class="cuerpo">
          <span class="etiqueta">${esc(r.categoria || "Sin categoría")}</span>
          <h3>${esc(r.titulo)}</h3>
          <p>${plural(nIngredientes(r), "ingrediente", "ingredientes")}${r.enlace ? " · con enlace" : ""}</p>
        </div>
      </a>`).join("") : `<p class="vacio" style="grid-column:1/-1">No hay recetas que coincidan con la búsqueda.</p>`;
  }

  function vistaFicha(id) {
    const r = buscar(id);
    if (!r) { app.innerHTML = `<p class="error">No se encontró la receta.</p><p><a href="#/">← Volver</a></p>`; return; }
    let host = "";
    if (urlSegura(r.enlace)) { try { host = new URL(r.enlace).hostname.replace(/^www\./, ""); } catch (e) { host = ""; } }
    app.innerHTML = `
      <a href="#/" class="volver">← Todas las recetas</a>
      <article class="ficha">
        <div class="cab">
          <div class="meta">
            <span class="etiqueta">${esc(r.categoria || "Sin categoría")}</span>
            ${host ? `<a class="origen" href="${esc(r.enlace)}" target="_blank" rel="noopener noreferrer">Receta original en ${esc(host)} ↗</a>` : ""}
          </div>
          <h1>${esc(r.titulo)}</h1>
        </div>
        <div>${(r.grupos || []).map((g) => `<h2>${esc(g.nombre)}:</h2><ul>${g.ingredientes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("") || `<p class="suave">Sin ingredientes apuntados.</p>`}</div>
        <img class="foto-grande" src="${esc(fotoDe(r))}" alt="${esc(r.titulo)}">
        <div class="elaboracion">
          <h2>Elaboración:</h2>
          ${parrafos(r.elaboracion) || `<p class="suave">Sin elaboración apuntada.</p>`}
          <div class="acciones">
            <a class="boton boton-azul" href="#/editar/${encodeURIComponent(r.id)}">✎ Editar</a>
            <button type="button" id="btn-borrar" class="boton boton-peligro">Borrar</button>
          </div>
        </div>
      </article>`;
    document.getElementById("btn-borrar").addEventListener("click", () => confirmar(
      `¿Borrar «${r.titulo}»?`, "No se puede deshacer. Si quieres guardarla por si acaso, cancela y pulsa antes «Copia de seguridad».", "Sí, borrar",
      async () => {
        await datos.borrar(r.id);
        if (r.foto) await datos.borrarFoto(r.foto).catch(() => {});
        await recargar();
        avisar("Receta borrada.");
        location.hash = "#/";
      }));
  }

  function confirmar(titulo, textoAviso, boton, accion) {
    const fondo = document.createElement("div");
    fondo.className = "dialogo-fondo";
    fondo.innerHTML = `<div class="tarjeta dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
      <h2 id="dlg-t">${esc(titulo)}</h2><p>${esc(textoAviso)}</p>
      <div class="acciones"><button type="button" class="boton boton-peligro-lleno" id="dlg-si">${esc(boton)}</button><button type="button" class="boton" id="dlg-no">Cancelar</button></div></div>`;
    document.body.appendChild(fondo);
    const cerrar = () => fondo.remove();
    fondo.querySelector("#dlg-no").addEventListener("click", cerrar);
    fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrar(); });
    fondo.querySelector("#dlg-si").addEventListener("click", async (e) => {
      e.target.disabled = true; e.target.textContent = "Un momento…";
      try { await accion(); cerrar(); } catch (err) { cerrar(); avisar("No se pudo: " + (err.message || err), "error"); }
    });
    fondo.querySelector("#dlg-no").focus();
  }

  const filaGrupo = (g = { nombre: "", ingredientes: [] }) => `
    <div class="grupo">
      <div class="grupo-cabeza">
        <input type="text" class="g-nombre" value="${esc(g.nombre)}" placeholder="Nombre del grupo, por ejemplo «Para la salsa»" aria-label="Nombre del grupo">
        <button type="button" class="boton boton-peligro g-quitar" title="Quitar este grupo" aria-label="Quitar este grupo">✕</button>
      </div>
      <textarea class="g-lista" rows="5" placeholder="Un ingrediente por línea" aria-label="Ingredientes">${esc((g.ingredientes || []).join("\n"))}</textarea>
    </div>`;

  function vistaFormulario(id) {
    const r = id ? buscar(id) : null;
    if (id && !r) { app.innerHTML = `<p class="error">No se encontró la receta.</p>`; return; }
    const grupos = r && r.grupos && r.grupos.length ? r.grupos : [{ nombre: "Ingredientes", ingredientes: [] }];
    let fotoNueva = null;   // Blob elegido
    let quitarFoto = false;
    app.innerHTML = `
      <a href="${r ? `#/receta/${encodeURIComponent(r.id)}` : "#/"}" class="volver">← Volver</a>
      <h1>${r ? "Editar receta" : "Nueva receta"}</h1>
      <form id="form-receta" class="formulario">
        <label class="entero">Título <input name="titulo" required value="${esc(r?.titulo)}"></label>
        <label>Categoría <input name="categoria" list="lista-cat" required value="${esc(r?.categoria)}" placeholder="Elige una o escribe una nueva">
          <datalist id="lista-cat">${categorias().map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
        <label>Enlace <small>(la web de donde sacaste la receta, opcional)</small><input name="enlace" type="url" placeholder="https://" value="${esc(r?.enlace)}"></label>
        <div class="entero">
          <label for="f-foto">Foto</label>
          <div class="foto-previa">
            <img id="previa" src="${esc(r ? fotoDe(r) : plato(""))}" alt="">
            <div class="acciones" style="margin:0">
              <label class="boton" for="f-foto">Elegir foto…</label>
              <input type="file" id="f-foto" accept="image/*" hidden>
              ${r?.foto ? `<button type="button" id="f-quitar-foto" class="boton boton-peligro">Quitar foto</button>` : ""}
            </div>
          </div>
        </div>
        <div class="entero">
          <label>Ingredientes <small>Puedes separarlos en grupos, como en tus Word: «Ingredientes», «Para la salsa»…</small></label>
          <div id="grupos">${grupos.map(filaGrupo).join("")}</div>
          <button type="button" id="f-grupo" class="boton boton-suave">+ Añadir grupo</button>
        </div>
        <label class="entero">Elaboración <small>Deja una línea en blanco entre paso y paso.</small>
          <textarea name="elaboracion" rows="10">${esc(r?.elaboracion)}</textarea></label>
        <div class="entero acciones"><button type="submit" class="boton boton-principal">Guardar receta</button><a class="boton" href="#/">Cancelar</a></div>
      </form>`;

    const cajaGrupos = document.getElementById("grupos");
    document.getElementById("f-grupo").addEventListener("click", () => {
      cajaGrupos.insertAdjacentHTML("beforeend", filaGrupo());
      cajaGrupos.lastElementChild.querySelector(".g-nombre").focus();
    });
    cajaGrupos.addEventListener("click", (e) => { if (e.target.closest(".g-quitar")) e.target.closest(".grupo").remove(); });
    document.getElementById("f-foto").addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return;
      fotoNueva = f; quitarFoto = false;
      document.getElementById("previa").src = URL.createObjectURL(f);
    });
    document.getElementById("f-quitar-foto")?.addEventListener("click", () => {
      quitarFoto = true; fotoNueva = null;
      document.getElementById("previa").src = plato(r.categoria || r.titulo);
    });

    document.getElementById("form-receta").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const btn = e.target.querySelector("button[type=submit]");
      if (f.get("enlace") && !urlSegura(f.get("enlace"))) { avisar("El enlace debe empezar por http:// o https://", "error"); return; }
      btn.disabled = true; btn.textContent = "Guardando…";
      try {
        const receta = limpiarReceta({
          titulo: f.get("titulo"), categoria: f.get("categoria"), enlace: f.get("enlace"), elaboracion: f.get("elaboracion"),
          foto: r?.foto,
          grupos: [...cajaGrupos.querySelectorAll(".grupo")].map((g) => ({
            nombre: g.querySelector(".g-nombre").value,
            ingredientes: g.querySelector(".g-lista").value.split("\n"),
          })),
        });
        const fotoVieja = r?.foto || null;
        if (fotoNueva) receta.foto = await datos.subirFoto(fotoNueva);
        else if (quitarFoto) receta.foto = null;
        const guardada = await datos.guardar(receta, r?.id);
        if (fotoVieja && fotoVieja !== receta.foto) datos.borrarFoto(fotoVieja).catch(() => {});
        await recargar();
        avisar("Receta guardada.");
        location.hash = "#/receta/" + encodeURIComponent(guardada.id);
      } catch (err) {
        btn.disabled = false; btn.textContent = "Guardar receta";
        avisar("No se pudo guardar: " + (err.message || err), "error", 6000);
      }
    });
  }

  // ---------- Importar desde Word ----------
  function vistaImportar() {
    app.innerHTML = `
      <a href="#/" class="volver">← Volver a las recetas</a>
      <section class="tarjeta">
        <h1>Importar recetas de Word</h1>
        <p>Elige uno o varios archivos de Word (<strong>.docx</strong>), o una carpeta entera (también lee las subcarpetas).
          Los archivos <strong>no se suben</strong> a ningún sitio: la web lee en tu ordenador el título, la foto, los ingredientes y la
          elaboración, y te enseña la lista para que la revises antes de guardarla.</p>
        <p class="suave">Si tienes las recetas en subcarpetas (por ejemplo «Postres», «Carnes»), el nombre de la subcarpeta se usa como categoría.</p>
        <div class="formulario">
          <label>Categoría para las que no tengan <input id="imp-cat" list="imp-lista-cat" placeholder="Por ejemplo: Sin clasificar">
            <datalist id="imp-lista-cat">${categorias().map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
          <div></div>
          <div class="entero acciones" style="margin:0">
            <label class="boton boton-principal" for="imp-archivos">📄 Elegir archivos…</label>
            <input type="file" id="imp-archivos" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple hidden>
            <label class="boton boton-azul" for="imp-carpeta">📁 Elegir carpeta…</label>
            <input type="file" id="imp-carpeta" webkitdirectory directory multiple hidden>
          </div>
        </div>
        <div id="imp-progreso" class="progreso" hidden><div class="barra"><div id="imp-barra"></div></div><p id="imp-texto" class="suave"></p></div>
        <div id="imp-resultado"></div>
      </section>`;

    const leer = async (entrada) => {
      const archivos = [...entrada.files];
      entrada.value = "";
      if (!archivos.length) return;
      if (!window.JSZip || !window.LeerWord) { avisar("No se pudo cargar el lector de Word. Recarga la página.", "error"); return; }
      const prog = document.getElementById("imp-progreso");
      prog.hidden = false;
      const res = await window.LeerWord.analizar(archivos, (h, t) => {
        document.getElementById("imp-barra").style.width = Math.round((h / t) * 100) + "%";
        document.getElementById("imp-texto").textContent = `Leyendo recetas… ${h} de ${t}`;
      });
      prog.hidden = true;
      const porDefecto = document.getElementById("imp-cat").value.trim();
      const existentes = new Set(recetas.map((r) => normal(r.titulo).trim()));
      const vistas = new Set();
      res.recetas.forEach((r) => {
        if (!r.categoria) r.categoria = porDefecto;
        const k = normal(r.titulo).trim();
        r._repetida = existentes.has(k) ? "Ya la tienes" : vistas.has(k) ? "Repetida en lo elegido" : null;
        vistas.add(k);
        r._previa = r._foto ? URL.createObjectURL(r._foto) : "";
      });
      pintarRevision(res);
    };
    document.getElementById("imp-archivos").addEventListener("change", (e) => leer(e.target));
    document.getElementById("imp-carpeta").addEventListener("change", (e) => leer(e.target));
  }

  function pintarRevision({ recetas: lista, errores, antiguos, ignorados }) {
    const caja = document.getElementById("imp-resultado");
    const avisos = `
      ${antiguos.length ? `<p class="error">${plural(antiguos.length, "archivo está", "archivos están")} en el formato antiguo de Word (.doc) y no se pueden leer: ${esc(antiguos.slice(0, 5).join(", "))}${antiguos.length > 5 ? "…" : ""}. Ábrelos en Word y usa «Guardar como» → «Documento de Word (.docx)».</p>` : ""}
      ${errores.length ? `<details><summary>${plural(errores.length, "archivo no se pudo leer", "archivos no se pudieron leer")}</summary><ul>${errores.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></details>` : ""}
      ${ignorados ? `<p class="suave">Se han ignorado ${plural(ignorados, "archivo que no es", "archivos que no son")} de Word.</p>` : ""}`;
    if (!lista.length) { caja.innerHTML = `<p class="error">No se encontró ninguna receta en formato .docx.</p>${avisos}`; return; }
    const cats = categorias();
    caja.innerHTML = `
      <h2>Revisa la lista</h2>
      <p>Se han encontrado <strong>${plural(lista.length, "receta", "recetas")}</strong>. Puedes cambiar aquí el título y la categoría.
        Las que ya tenías salen desmarcadas para no duplicarlas. Después podrás corregir cualquier cosa desde la receta con «Editar».</p>
      ${avisos}
      <div class="acciones">
        <button type="button" id="imp-guardar" class="boton boton-principal">Importar las marcadas (<span id="imp-n">0</span>)</button>
        <button type="button" id="imp-todas" class="boton">Marcar todas</button>
        <button type="button" id="imp-ninguna" class="boton">Desmarcar todas</button>
      </div>
      <datalist id="imp-cats">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <div class="tabla-contenedor"><table class="tabla">
        <thead><tr><th></th><th>Foto</th><th>Título</th><th>Categoría</th><th>Ingredientes</th><th>Elaboración</th><th>Enlace</th></tr></thead>
        <tbody>${lista.map((r, i) => `
          <tr class="${r._repetida ? "repetido" : ""}" title="${esc(r._archivo)}">
            <td><input type="checkbox" class="imp-sel" data-i="${i}"${r._repetida ? "" : " checked"} aria-label="Importar"></td>
            <td>${r._previa ? `<img src="${esc(r._previa)}" alt="">` : `<span class="suave">Sin foto</span>`}</td>
            <td><input type="text" class="imp-titulo" data-i="${i}" value="${esc(r.titulo)}" aria-label="Título">${r._repetida ? `<br><small class="suave">${esc(r._repetida)}</small>` : ""}</td>
            <td><input type="text" class="imp-categoria" data-i="${i}" list="imp-cats" value="${esc(r.categoria)}" placeholder="Sin categoría" aria-label="Categoría"></td>
            <td>${nIngredientes(r)}${r.grupos.length > 1 ? ` <small class="suave">en ${r.grupos.length} grupos</small>` : ""}</td>
            <td>${r.elaboracion ? "Sí" : `<span class="error">No</span>`}</td>
            <td>${r.enlace ? "Sí" : `<span class="suave">No</span>`}</td>
          </tr>`).join("")}</tbody>
      </table></div>`;

    const contar = () => {
      const n = caja.querySelectorAll(".imp-sel:checked").length;
      document.getElementById("imp-n").textContent = n;
      document.getElementById("imp-guardar").disabled = n === 0;
    };
    caja.addEventListener("change", (e) => { if (e.target.classList.contains("imp-sel")) contar(); });
    caja.addEventListener("input", (e) => {
      const i = Number(e.target.dataset.i);
      if (e.target.classList.contains("imp-titulo")) lista[i].titulo = e.target.value;
      if (e.target.classList.contains("imp-categoria")) lista[i].categoria = e.target.value;
    });
    document.getElementById("imp-todas").addEventListener("click", () => { caja.querySelectorAll(".imp-sel").forEach((c) => { c.checked = true; }); contar(); });
    document.getElementById("imp-ninguna").addEventListener("click", () => { caja.querySelectorAll(".imp-sel").forEach((c) => { c.checked = false; }); contar(); });
    contar();

    document.getElementById("imp-guardar").addEventListener("click", async (e) => {
      const elegidas = [...caja.querySelectorAll(".imp-sel:checked")].map((c) => lista[Number(c.dataset.i)]);
      const btn = e.target.closest("button");
      btn.disabled = true;
      let hechas = 0;
      try {
        for (const r of elegidas) {
          btn.textContent = `Guardando ${hechas + 1} de ${elegidas.length}…`;
          const receta = limpiarReceta(r);
          receta.foto = r._foto ? await datos.subirFoto(r._foto).catch(() => null) : null;
          await datos.guardar(receta);
          hechas++;
        }
        await recargar();
        avisar(`Importadas: ${plural(hechas, "receta", "recetas")}.`);
        location.hash = "#/";
      } catch (err) {
        await recargar().catch(() => {});
        btn.disabled = false; btn.textContent = "Reintentar";
        avisar(`Se guardaron ${hechas} y luego falló: ${err.message || err}`, "error", 8000);
      }
    });
  }

  // ---------- Copia de seguridad (incluye las fotos) ----------
  document.getElementById("btn-exportar").addEventListener("click", async (e) => {
    const btn = e.target;
    const nombre = `mis-recetas-${new Date().toISOString().slice(0, 10)}.json`;
    // En Chrome y Edge del ordenador se pregunta primero dónde guardarla
    // (y recuerda la última carpeta). En otros navegadores se descarga.
    let destino = null;
    if (window.showSaveFilePicker) {
      try {
        destino = await window.showSaveFilePicker({
          id: "copias-recetas", startIn: "documents", suggestedName: nombre,
          types: [{ description: "Copia de Mis recetas", accept: { "application/json": [".json"] } }],
        });
      } catch (err) {
        if (err.name === "AbortError") { avisar("Copia cancelada."); return; }
        destino = null;
      }
    }
    btn.disabled = true;
    try {
      const copia = [];
      for (let i = 0; i < recetas.length; i++) {
        avisar(`Preparando la copia… ${i + 1} de ${recetas.length}`, "ok", 0);
        const { id, ...resto } = recetas[i];
        copia.push({ ...resto, foto: await datos.descargarFoto(recetas[i]) });
      }
      const blob = new Blob([JSON.stringify(copia, null, 1)], { type: "application/json" });
      if (destino) {
        const w = await destino.createWritable();
        await w.write(blob);
        await w.close();
        avisar(`Copia guardada en «${destino.name}» (${plural(copia.length, "receta", "recetas")}, con sus fotos).`, "ok", 6000);
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nombre;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      avisar(`Copia descargada en la carpeta de Descargas (${plural(copia.length, "receta", "recetas")}, con sus fotos).`, "ok", 6000);
    } catch (err) {
      avisar("No se pudo hacer la copia: " + (err.message || err), "error");
    } finally { btn.disabled = false; }
  });

  document.getElementById("input-restaurar").addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const contenido = JSON.parse(await archivo.text());
      if (!Array.isArray(contenido)) throw new Error("El archivo no es una copia de Mis recetas.");
      const existentes = new Set(recetas.map((r) => normal(r.titulo).trim()));
      let n = 0, saltadas = 0;
      for (const r of contenido) {
        if (existentes.has(normal(r.titulo).trim())) { saltadas++; continue; }
        avisar(`Restaurando… ${n + saltadas + 1} de ${contenido.length}`, "ok", 0);
        const receta = limpiarReceta(r);
        receta.foto = String(r.foto || "").startsWith("data:image/") ? await datos.subirFoto(await dataUrlABlob(r.foto)).catch(() => null) : null;
        await datos.guardar(receta);
        existentes.add(normal(r.titulo).trim());
        n++;
      }
      await recargar();
      avisar(`Restauradas: ${plural(n, "receta", "recetas")}${saltadas ? ` (${saltadas} ya las tenías y se han saltado)` : ""}.`, "ok", 6000);
      mostrar();
    } catch (err) {
      await recargar().catch(() => {});
      avisar("No se pudo restaurar: " + (err.message || err), "error", 6000);
    }
  });

  document.getElementById("btn-salir").addEventListener("click", async () => {
    if (MODO_DEMO) { avisar("En modo demostración no hay que salir."); return; }
    await datos.salir();
    recetas = []; conectado = false;
    location.hash = "#/";
    vistaEntrar();
  });

  // ---------- Navegación ----------
  function mostrar() {
    if (!conectado) return;
    const ruta = location.hash.replace(/^#\/?/, "").split("/");
    window.scrollTo(0, 0);
    if (ruta[0] === "receta" && ruta[1]) return vistaFicha(decodeURIComponent(ruta[1]));
    if (ruta[0] === "editar" && ruta[1]) return vistaFormulario(decodeURIComponent(ruta[1]));
    if (ruta[0] === "nueva") return vistaFormulario(null);
    if (ruta[0] === "importar") return vistaImportar();
    return vistaLista();
  }
  window.addEventListener("hashchange", mostrar);

  async function iniciar() {
    if (MODO_DEMO) document.getElementById("aviso-demo").hidden = false;
    if (!MODO_DEMO && !sb) { app.innerHTML = `<p class="error">No se pudo cargar Supabase. Revisa tu conexión a internet y recarga la página.</p>`; return; }
    if (sb) sb.auth.onAuthStateChange((evento) => { if (evento === "SIGNED_OUT") { conectado = false; menu.hidden = true; vistaEntrar(); } });
    try {
      const sesion = await datos.sesion();
      if (!sesion) return vistaEntrar();
      await recargar();
      conectado = true; menu.hidden = false;
      mostrar();
    } catch (err) {
      app.innerHTML = `<p class="error">Error al cargar las recetas: ${esc(err.message || err)}</p>
        <p class="suave">Si acabas de instalar la web, comprueba que ejecutaste el archivo esquema.sql en Supabase (paso 1 de la guía).
        Si llevas tiempo sin usarla, puede que Supabase haya pausado el proyecto: entra en supabase.com y pulsa «Restore».</p>`;
    }
  }

  iniciar();
})();
