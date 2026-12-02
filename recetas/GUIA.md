# Guía: poner en marcha «Mis recetas»

Esta web funciona igual que tu web de libros: **GitHub Pages** la muestra y **Supabase** guarda las recetas y las fotos. Todo queda en tus cuentas, gratis, y solo tú puedes entrar.

Como ya tienes las dos cuentas, son unos **15 minutos**. Usa el **mismo proyecto de Supabase** que los libros, así entras con el mismo correo y contraseña, y las dos webs mantienen el proyecto despierto.

**Archivos que tienes:**

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página principal |
| `css/estilos.css` | El aspecto (colores, tamaños) |
| `js/app.js` | El funcionamiento. No hace falta tocarlo |
| `js/importar-word.js` y `js/jszip.min.js` | Leen tus recetas de Word para importarlas |
| `js/config.js` | La conexión con Supabase. **Ya lleva los datos de tu web de libros**, no hay que tocarlo |
| `supabase/esquema.sql` | Crea la tabla de recetas y el almacén de fotos (paso 1) |
| `GUIA.md` | Esta guía |

---

## Paso 1. Crea la tabla de recetas en Supabase

1. Entra en <https://supabase.com/dashboard> y abre tu proyecto `libros`.
2. En el menú de la izquierda, entra en **SQL Editor** (el icono `>_`) y pulsa **New query**.
3. Abre `supabase/esquema.sql` con el Bloc de notas, **selecciona todo y cópialo**.
4. Pégalo en Supabase y pulsa **Run**. Debe salir **«Success. No rows returned»**.

Tus libros no se tocan: esto solo añade una tabla `recetas` y un almacén privado `fotos-recetas` para las fotos.
Si aparece un aviso de «operaciones destructivas», es por las líneas que borran reglas antiguas con estos mismos nombres antes de crearlas. Puedes confirmar. Si el texto aparece traducido al español, desactiva el traductor de Chrome antes de pulsar Run.

---

## Paso 2. Sube la web a GitHub

1. Entra en <https://github.com/new>.
2. **Repository name:** `recetas`. Elige **Public** (como en libros: lo que se ve es el código, no tus recetas, que están protegidas en Supabase).
3. Pulsa **Create repository** y luego el enlace **uploading an existing file**.
4. Abre la carpeta `recetas` en tu ordenador, **selecciona todo lo que hay dentro** (`index.html`, `css`, `js`, `supabase`, `GUIA.md`) y **arrástralo** a la ventana de GitHub. Arrastra el contenido, no la carpeta, para que `index.html` quede en la raíz.
5. Cuando se suban todos, pulsa **Commit changes**.

---

## Paso 3. Publícala con GitHub Pages

1. En el repositorio `recetas`, entra en **Settings** → **Pages**.
2. En **Source** elige **Deploy from a branch**; en **Branch**, **main** y **/ (root)**. Pulsa **Save**.
3. En uno o dos minutos tu web estará en:

```
https://antonioruiz1954.github.io/recetas/
```

Entra con el mismo correo y contraseña que en tu web de libros. ¡Listo! 🎉

**En el móvil y la tablet:** abre esa dirección, entra una vez, y usa *Añadir a pantalla de inicio* (en Chrome, menú ⋮; en el iPhone o iPad, el botón Compartir). Quedará como una app.

---

## Uso diario

- **Añadir receta:** botón **+ Añadir receta**. Título y categoría son obligatorios; el enlace (la web de donde la sacaste) y la foto son opcionales.
- **Grupos de ingredientes:** igual que en tus Word. El primero se llama «Ingredientes»; con **+ Añadir grupo** creas otros como «Para la salsa». Un ingrediente por línea.
- **Categorías:** al escribir la categoría te sugiere las que ya tienes, para no escribir la misma de dos formas. Arriba de la lista salen como pestañas.
- **Buscar:** mira en el título, los ingredientes, la categoría y la elaboración, sin importar tildes ni mayúsculas. Por ejemplo, «pollo» encuentra todas las recetas que lo llevan.
- **Editar o borrar:** abre la receta y usa los botones del final.

### Importar recetas de Word

1. Pulsa **Importar recetas**.
2. Si quieres, escribe una categoría para las recetas que no traigan ninguna.
3. Pulsa **Elegir archivos…** para elegir una o varias recetas, o **Elegir carpeta…** para importar una carpeta entera con sus subcarpetas. Si la web pregunta si quieres «subir» los archivos, acepta: en realidad solo se leen en tu ordenador.
4. Revisa la lista. Puedes cambiar ahí el título y la categoría. Las recetas que ya tenías salen desmarcadas.
5. Pulsa **Importar las marcadas**.

**Qué se rellena solo:**

- **Título:** la primera línea del documento.
- **Ingredientes:** las líneas con viñetas. Una línea que acaba en dos puntos, como «Para la salsa:», empieza un grupo nuevo.
- **Elaboración:** todo lo que va desde «Elaboración:» hasta el final.
- **Foto:** la primera imagen del documento.
- **Enlace:** un hipervínculo del documento, o una línea que empiece por «Enlace: https://…».
- **Categoría:** una línea «Categoría: Postres» o, si no la hay, el nombre de la subcarpeta. Por eso conviene tener las recetas en carpetas como `Recetas/Carnes`, `Recetas/Postres`… y elegir la carpeta `Recetas`.

Solo lee archivos **.docx**. Si alguna receta está en el formato antiguo **.doc**, la web te lo dirá: ábrela en Word y usa **Guardar como → Documento de Word (.docx)**.

---

## Mantenimiento

### Copias de seguridad
Pulsa **Copia de seguridad** de vez en cuando. Se descarga `mis-recetas-FECHA.json` con todas tus recetas **y sus fotos**. Guárdalo en tu ordenador o en tu nube.
Con **Restaurar copia** cargas uno de esos archivos. Las recetas que ya tienes (mismo título) se saltan, así que no se duplican.

### Si llevas más de una semana sin usarla
Supabase pausa el proyecto si ni los libros ni las recetas se usan en 7 días. No se pierde nada: entra en <https://supabase.com/dashboard>, abre el proyecto y pulsa **Restore project**.

### Límites del plan gratuito
1 GB para fotos. Cada foto se reduce al guardarla a unos 150 KB, así que caben unas 6.000 recetas con foto.

### Cambiar algo de la web
En GitHub, abre el archivo, pulsa el lápiz ✏️, cambia y pulsa **Commit changes**. Para añadir funciones, dale estos archivos a Claude.

---

## Si algo falla

| Lo que ves | Qué hacer |
|---|---|
| «Error al cargar las recetas… relation "recetas" does not exist» | No se ejecutó `esquema.sql`. Repite el paso 1. |
| «No se pudo subir la foto» | Repite el paso 1: es el que crea el almacén de fotos. |
| «No se pudo entrar» | Usa el correo y la contraseña de tu web de libros. |
| La web de GitHub muestra «404» | Espera unos minutos. Comprueba que `index.html` está en la raíz del repositorio. |
| La web se ve sin estilos | Las carpetas `css` y `js` no se subieron bien. Súbelas de nuevo. |
