# REPUESTOS USAC — Cómo poner la web en marcha

La web lee los productos directo desde la Google Sheet **MENNHEIM-MERCADERIA**.
Cuando cambias un precio o agregas una fila, la web se actualiza sola (en máx. 5 minutos).

**Lo que la web muestra:** categoría (nombre de la pestaña), título, OEM, marca del repuesto, país de origen y precio de venta.
**Lo que NUNCA se muestra:** COSTO, SKU y links de Mercado Libre.

---

## Paso 1 — Instalar el Apps Script en tu Sheet (5 min, una sola vez)

1. Abre la Sheet → menú **Extensiones → Apps Script**.
2. Borra lo que aparece en `Código.gs` y pega todo el contenido del archivo [`apps-script/Code.gs`](apps-script/Code.gs).
3. Guarda (ícono de disquete).
4. **Probar:** arriba elige la función `probar` → **Ejecutar**. La primera vez Google pide permisos: acepta con tu cuenta.
   Abajo, en "Registro de ejecución", verás cuántos productos encontró por categoría.
5. **Publicar:** botón azul **Implementar → Nueva implementación**
   - Tipo (ícono ⚙️): **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - **Implementar** → copia la **URL de la aplicación web** (termina en `/exec`).
6. Pega esa URL en el navegador: debes ver un texto con tus productos (sin costos ni SKU).

> Si cambias el código del script más adelante: **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva → Implementar** (la URL no cambia).

## Paso 2 — Configurar la web

Abre [`js/config.js`](js/config.js) y completa:

```js
urlDatos: 'https://script.google.com/macros/s/XXXX/exec',  // la URL del paso 1
whatsapp: '569XXXXXXXX',                                    // tu número, sin + ni espacios
email: '', direccion: '', horario: '...', instagram: '', facebook: ''
```

## Paso 3 — Ver la web en tu computador

Con Python instalado, en esta carpeta:

```powershell
python -m http.server 8080
```

y abre http://localhost:8080

## Paso 4 — Publicación (ya está hecha)

- **Web:** https://repuestos-usac.netlify.app — **Panel:** https://repuestos-usac.netlify.app/admin.html
- **Código:** GitHub `gabrielagonzalezaguilera383-gif/respuestos-usac` (rama `main`).
- **Netlify está conectado a GitHub:** cada cambio que se sube a `main` se publica solo en ~1 minuto.
  `netlify.toml` hace que solo se publiquen los archivos de la web (nunca `apps-script/`, estas instrucciones ni `CLAUDE.md`).
- Después puedes conectar un dominio propio (ej. `repuestosusac.cl`) en Netlify → Domain management.

---

## Panel de control (`admin.html`)

Abre `tusitio/admin.html` (en local: http://localhost:8080/admin.html) y entra con tu clave.

**Qué muestra (para el período que elijas: hoy, 7, 30, 90 días, este mes o fechas a medida):**
- **Ventas:** monto vendido, ticket promedio, tasa de cierre, monto cotizado, pedidos pendientes, unidades vendidas.
- **Tráfico:** visitas, visitantes únicos, conversión, búsquedas, agregados al carrito, consultas por WhatsApp.
- **Funnel:** Visitas → Exploraron el catálogo → Agregaron al carrito → Enviaron pedido → Compraron.
- **Gráficos por día:** visitas, monto vendido, pedidos y monto cotizado.
- **Rankings:** productos más agregados, pedidos y vendidos; categorías; lo más buscado; **búsquedas sin resultado**
  (repuestos que te piden y no tienes); marcas y modelos buscados; origen de las visitas; dispositivos.
- **Pedidos:** cada pedido enviado por WhatsApp llega con un número (ej. `P261209-VH3`, también va en el mensaje).
  Márcalo **Vendido** o **Perdido**, y si el monto final cambió, escríbelo. Así se calculan ventas y conversión.

**De dónde salen los datos:** la web registra de forma anónima cada visita, búsqueda, carrito y pedido en las pestañas
`WEB_EVENTOS` y `WEB_PEDIDOS` de tu Sheet (no las borres ni les cambies el nombre). Los KPIs empiezan a contar
desde que se instaló el panel. Tus propias visitas no se cuentan desde el navegador donde entraste al panel.

**Cambiar la clave:** Apps Script → ⚙️ Configuración del proyecto → Propiedades de la secuencia de comandos →
`PANEL_CLAVE`. No hace falta volver a implementar.

**Truco:** para saber de dónde vienen las visitas de una campaña, comparte el link con `?utm_source=nombre`,
por ejemplo `tusitio.cl/?utm_source=instagram`.

## Cómo mantener los productos

| Quiero… | Qué hago en la Sheet |
|---|---|
| Cambiar un precio | Edito la columna **PRECIO VENTA MERCADO** |
| Agregar un producto | Agrego una fila con Título, OEM y Precio en la pestaña que corresponda |
| Nueva categoría | Creo una pestaña nueva con encabezados **Titulo**, **OEM**, **PRECIO VENTA MERCADO** (y opcional **MARCAS**, **PAIS ORIGEN**) |
| Ocultar una pestaña | La oculto en Google Sheets, o agrego su nombre en `PESTANAS_OCULTAS` del script |
| Poner foto a un producto | Agrego una columna **IMAGEN** con la URL de la foto (si no hay, se usa el ícono de la categoría) |
| Producto sin precio | Si el precio está vacío o en $0, aparece "Consultar precio" con botón de WhatsApp |
| Cambiar el nombre visible de una categoría | Edito `NOMBRES_CATEGORIA` en el script |

**Marca / modelo / año del auto** se leen del título. Escribe los títulos así:
`PRENSA EMBRAGUE TOYOTA HILUX 2.5 3.0 2005-2016` → Toyota · Hilux · 2005–2016.
Si un modelo no aparece en los filtros, agrégalo en [`js/vehiculos.js`](js/vehiculos.js) (lista `MODELOS`).

## Archivos

```
index.html            Página principal
css/estilos.css       Diseño (colores rojo/negro en :root)
js/config.js          ← Configuración de la tienda (lo único que necesitas editar)
js/vehiculos.js       Detecta marca/modelo/año desde el título
js/app.js             Buscador, filtros, carrito y pedido por WhatsApp
data/muestra.json     Datos de ejemplo (se usan mientras urlDatos esté vacío)
apps-script/Code.gs   Script que va dentro de la Google Sheet
```

## Página de cada repuesto y sitemap (Google)

Cada repuesto tiene su propia página, por ejemplo `/repuesto/kit-embrague-completo-rav4-.../`, con título, precio, OEM y datos de producto para Google. La lista de todas está en https://repuestos-usac.netlify.app/sitemap.xml.

- Las genera `scripts/generar.py` cada vez que Netlify publica, leyendo la Sheet en ese momento.
- **Actualización diaria (una sola vez):**
  1. Netlify → proyecto *repuestos-usac* → **Project configuration → Build & deploy → Build hooks → Add build hook** (nombre: `Sheet diaria`, rama `main`) → copia el link.
  2. Apps Script → pega de nuevo todo `apps-script/Code.gs` → ⚙️ Configuración del proyecto → Propiedades de la secuencia de comandos → agrega `NETLIFY_HOOK` con ese link.
  3. Elige la función `instalarActualizacionDiaria` → **Ejecutar** → acepta los permisos. Desde ahí se regenera sola todos los días a las 4 AM.
  - Para publicar al tiro tras un cambio grande: ejecuta `publicarPaginas`.
- **Google Search Console:** agrega el sitio y envía `sitemap.xml` en *Sitemaps* para que Google lo lea antes.
- Probar en el computador: `python scripts/generar.py` (crea `dist/`).
