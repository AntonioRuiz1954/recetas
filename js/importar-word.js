/* ===============================================================
   Mis recetas: lectura de recetas en Word (.docx) para importarlas.
   Todo ocurre en tu navegador: los archivos no se suben a ningún
   sitio, solo se leen el título, la foto, los ingredientes y la
   elaboración.

   Cómo entiende la receta:
   - Título: el primer párrafo con texto.
   - Grupos: una línea que acaba en ":" (Ingredientes:, Para la salsa:).
   - Ingredientes: las líneas de lista (viñetas o números), o las
     líneas sueltas cortas debajo de un grupo.
   - Elaboración: todo lo que va desde "Elaboración:" hasta el final.
   - Foto: la primera imagen del documento.
   - Enlace: un hipervínculo del documento, o una línea "Enlace: …".
   - Categoría: una línea "Categoría: …" o, si no, el nombre de la
     subcarpeta en la que está el archivo.
   =============================================================== */
(function () {
  "use strict";

  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
  const TIPOS_IMAGEN = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };

  const xml = (txt) => new DOMParser().parseFromString(txt, "application/xml");
  const limpio = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

  function textoParrafo(p) {
    let t = "";
    const recorrer = (n) => {
      for (const h of n.childNodes) {
        if (h.nodeType !== 1) continue;
        if (h.namespaceURI === W && h.localName === "t") t += h.textContent;
        else if (h.namespaceURI === W && (h.localName === "tab")) t += " ";
        else if (h.namespaceURI === W && (h.localName === "br" || h.localName === "cr")) t += "\n";
        else if (h.namespaceURI === W && (h.localName === "delText" || h.localName === "instrText")) continue;
        else recorrer(h);
      }
    };
    recorrer(p);
    return t.split("\n").map(limpio).join("\n").trim();
  }

  function esLista(p) {
    const pPr = p.getElementsByTagNameNS(W, "pPr")[0];
    if (!pPr) return false;
    if (pPr.getElementsByTagNameNS(W, "numPr").length) return true;
    const estilo = pPr.getElementsByTagNameNS(W, "pStyle")[0];
    return !!estilo && /list|lista|vi[nñ]eta/i.test(estilo.getAttributeNS(W, "val") || "");
  }

  // Quita viñetas escritas a mano: "- ", "• ", "* ", "1. ", "1) "
  const VINETA = /^\s*(?:[-–•·*▪◦]|\d{1,2}[.)])\s+/;

  function categoriaDeCarpeta(archivo) {
    const partes = String(archivo.webkitRelativePath || "").split("/");
    // carpeta-elegida/Subcarpeta/receta.docx → "Subcarpeta"
    return partes.length >= 3 ? limpio(partes[partes.length - 2]) : "";
  }

  async function leerDocx(archivo) {
    const zip = await window.JSZip.loadAsync(archivo);
    const docTxt = await zip.file("word/document.xml")?.async("string");
    if (!docTxt) throw new Error("no parece un documento de Word");
    const doc = xml(docTxt);

    const rels = {};
    const relTxt = await zip.file("word/_rels/document.xml.rels")?.async("string");
    if (relTxt) {
      for (const r of xml(relTxt).getElementsByTagName("Relationship")) {
        rels[r.getAttribute("Id")] = { destino: r.getAttribute("Target"), externo: r.getAttribute("TargetMode") === "External" };
      }
    }

    // Foto: la primera imagen que se pueda mostrar
    let foto = null;
    for (const blip of doc.getElementsByTagNameNS(A, "blip")) {
      const rel = rels[blip.getAttributeNS(R, "embed")];
      if (!rel || rel.externo) continue;
      const ruta = ("word/" + rel.destino).replace(/word\/\.\.\//, "").replace(/^word\/\/?word\//, "word/");
      const ext = (ruta.split(".").pop() || "").toLowerCase();
      if (!TIPOS_IMAGEN[ext]) continue;
      const f = zip.file(ruta) || zip.file(rel.destino.replace(/^\//, ""));
      if (!f) continue;
      foto = new Blob([await f.async("arraybuffer")], { type: TIPOS_IMAGEN[ext] });
      break;
    }

    // Enlace: el primer hipervínculo a una web
    let enlace = "";
    for (const h of doc.getElementsByTagNameNS(W, "hyperlink")) {
      const rel = rels[h.getAttributeNS(R, "id")];
      if (rel && rel.externo && /^https?:\/\//i.test(rel.destino)) { enlace = rel.destino; break; }
    }

    const cuerpo = doc.getElementsByTagNameNS(W, "body")[0];
    const parrafos = [...cuerpo.getElementsByTagNameNS(W, "p")].map((p) => ({ texto: textoParrafo(p), lista: esLista(p) }));

    const receta = { titulo: "", categoria: "", enlace, grupos: [], elaboracion: "", _foto: foto };
    let grupo = null;
    let enElaboracion = false;
    const elab = [];
    const nuevoGrupo = (nombre) => { grupo = { nombre, ingredientes: [] }; receta.grupos.push(grupo); };

    for (const { texto, lista } of parrafos) {
      for (const linea of texto.split("\n")) {
        const t = limpio(linea);
        if (!t) continue;
        if (!receta.titulo) { receta.titulo = t.replace(/:$/, ""); continue; }

        const datoEnlace = t.match(/^(?:enlace|fuente|origen|link|web)\s*:\s*(https?:\/\/\S+)/i);
        if (datoEnlace) { receta.enlace = receta.enlace || datoEnlace[1]; continue; }
        const datoCat = t.match(/^categor[ií]a\s*:\s*(.+)$/i);
        if (datoCat) { receta.categoria = limpio(datoCat[1]); continue; }
        if (!receta.enlace) { const u = t.match(/https?:\/\/\S+/i); if (u && t.length < u[0].length + 20) { receta.enlace = u[0]; continue; } }

        const inicioElab = t.match(/^(?:elaboraci[oó]n|preparaci[oó]n|modo de hacerlo|pasos)\s*:?\s*(.*)$/i);
        if (inicioElab) { enElaboracion = true; if (inicioElab[1]) elab.push(inicioElab[1]); continue; }
        if (enElaboracion) { elab.push(lista ? "- " + t : t); continue; }

        // "Para la salsa:"  ·  "Ingredientes:"  ·  "Ingredientes: pollo, huevo"
        let cabecera = !lista && t.match(/^([^:]{2,60}):\s*(.*)$/);
        if (cabecera && cabecera[2] && !/^(ingredientes|para\b)/i.test(cabecera[1])) cabecera = null;
        if (cabecera) {
          const nombre = /^ingredientes$/i.test(limpio(cabecera[1])) ? "Ingredientes" : limpio(cabecera[1]);
          nuevoGrupo(nombre);
          if (cabecera[2]) cabecera[2].split(/\s*[,;]\s*/).filter(Boolean).forEach((i) => grupo.ingredientes.push(i));
          continue;
        }
        if (lista || t.length <= 80 || VINETA.test(t)) {
          if (!grupo) nuevoGrupo("Ingredientes");
          grupo.ingredientes.push(t.replace(VINETA, ""));
          continue;
        }
        // Un párrafo largo sin "Elaboración:" delante: lo tomamos como elaboración
        enElaboracion = true;
        elab.push(t);
      }
    }
    receta.grupos = receta.grupos.filter((g) => g.ingredientes.length);
    receta.elaboracion = elab.join("\n\n");
    if (!receta.categoria) receta.categoria = categoriaDeCarpeta(archivo);
    if (!receta.titulo) receta.titulo = archivo.name.replace(/\.docx$/i, "");
    return receta;
  }

  async function analizar(archivos, progreso) {
    const docx = archivos.filter((f) => /\.docx$/i.test(f.name) && !f.name.startsWith("~$"));
    const antiguos = archivos.filter((f) => /\.doc$/i.test(f.name)).map((f) => f.name);
    const recetas = [];
    const errores = [];
    for (let i = 0; i < docx.length; i++) {
      const f = docx[i];
      try {
        const r = await leerDocx(f);
        r._archivo = f.webkitRelativePath || f.name;
        recetas.push(r);
      } catch (e) {
        errores.push(`${f.name}: ${e.message || e}`);
      }
      if (progreso) progreso(i + 1, docx.length);
    }
    return { recetas, errores, antiguos, ignorados: archivos.length - docx.length - antiguos.length };
  }

  window.LeerWord = { analizar, leerDocx };
})();
