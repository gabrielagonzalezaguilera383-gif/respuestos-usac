/**
 * REPUESTOS USAC — API de la web + panel de control
 * ---------------------------------------------------
 * GET  (sin parámetros)        → catálogo público: categoría, título, OEM, marca, origen, estado y precio.
 *                                 NUNCA entrega COSTO, SKU ni links de Mercado Libre.
 * POST {accion:'eventos'}      → guarda visitas, búsquedas, carritos, etc. en la pestaña WEB_EVENTOS.
 * POST {accion:'pedido'}       → guarda el pedido enviado por WhatsApp en WEB_PEDIDOS (estado Pendiente).
 * POST {accion:'panel', clave} → KPIs del panel de control (requiere clave).
 * POST {accion:'estado', clave}→ marca un pedido como Vendido / Perdido / Pendiente (requiere clave).
 *
 * La clave del panel se guarda en: Configuración del proyecto → Propiedades de la secuencia de
 * comandos → propiedad PANEL_CLAVE. Nunca se escribe en este código.
 */

// ===== CONFIGURACIÓN =====

// Pestañas que NO se muestran en la web (escribe el nombre exacto). Vacío = se muestran todas.
var PESTANAS_OCULTAS = [];

// Nombre bonito para mostrar cada categoría (opcional). Si no está aquí, se usa el nombre de la pestaña.
var NOMBRES_CATEGORIA = {
  'ENVIO full': 'Motor y varios',
  'radiadores': 'Radiadores',
  'RODAMIENTO EMBREAGUE': 'Rodamientos de embrague',
  'prensa embriague': 'Prensas de embrague',
  'piston set': 'Pistones',
  'polea ciguenal': 'Poleas de cigüeñal',
  'polea alternador': 'Poleas de alternador',
  'PERNOS CULATA': 'Pernos de culata',
  'OPTICOS': 'Ópticos',
  'METAL BANCADA': 'Metales de bancada',
  'MAZA': 'Mazas de rueda',
  'disco freno toyota': 'Discos de freno',
  'kit distribución': 'Kits de distribución',
  'KIT EMPAQUETADURA MOTOR': 'Kits de empaquetadura',
  'KIT EMBRAGUE': 'Kits de embrague',
  'MASCARA': 'Máscaras'
};

// Minutos que se guardan los productos en caché (para que la web cargue rápido).
var MINUTOS_CACHE = 5;

// Zona horaria para agrupar los KPIs por día.
var ZONA = 'America/Santiago';

// Pestañas que crea el script para el panel (no son productos).
var HOJA_EVENTOS = 'WEB_EVENTOS';
var HOJA_PEDIDOS = 'WEB_PEDIDOS';

var COLS_EVENTOS = ['fecha', 'visitante', 'sesion', 'tipo', 'categoria', 'termino', 'marca', 'modelo', 'anio',
  'producto_id', 'producto', 'valor', 'cantidad', 'resultados', 'dispositivo', 'origen'];
var COLS_PEDIDOS = ['numero', 'fecha', 'visitante', 'sesion', 'estado', 'items', 'unidades', 'total_cotizado',
  'total_final', 'nombre', 'comuna', 'nota', 'actualizado', 'detalle_json'];

var TIPOS_EVENTO = ['visita', 'busqueda', 'agregar', 'quitar', 'abrir_carro', 'consulta_wa', 'ver_mas'];
var ESTADOS = ['Pendiente', 'Vendido', 'Perdido'];

// ===== FIN CONFIGURACIÓN =====


// =====================================================================
//  CATÁLOGO PÚBLICO (GET)
// =====================================================================

function doGet(e) {
  var forzar = e && e.parameter && e.parameter.refrescar === '1';
  var json = forzar ? null : leerCache_();
  if (!json) {
    json = JSON.stringify({ actualizado: new Date().toISOString(), productos: leerProductos_() });
    guardarCache_(json);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function leerProductos_() {
  var productos = [];
  var hojas = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  var ocultas = PESTANAS_OCULTAS.map(function (p) { return p.trim(); });

  hojas.forEach(function (hoja) {
    var nombre = hoja.getName().trim();
    if (nombre.indexOf('WEB_') === 0) return;          // pestañas del panel
    if (ocultas.indexOf(nombre) !== -1) return;
    if (hoja.isSheetHidden()) return;

    var datos = hoja.getDataRange().getDisplayValues();
    if (datos.length < 2) return;

    var col = detectarColumnas_(datos[0]);
    if (col.titulo === -1) return; // pestaña sin títulos de producto (ej. lista de SKU)

    var categoria = NOMBRES_CATEGORIA[nombre] || nombre;

    for (var f = 1; f < datos.length; f++) {
      var fila = datos[f];
      var titulo = limpiar_(fila[col.titulo]);
      if (!titulo) continue;

      productos.push({
        id: hoja.getSheetId() + '-' + (f + 1),
        categoria: categoria,
        titulo: titulo,
        oem: col.oem > -1 ? limpiar_(fila[col.oem]) : '',
        marca: col.marca > -1 ? limpiar_(fila[col.marca]) : '',
        origen: col.origen > -1 ? limpiar_(fila[col.origen]) : '',
        estado: col.estado > -1 ? limpiar_(fila[col.estado]) : '',
        precio: col.precio > -1 ? aNumero_(fila[col.precio]) : 0,
        imagen: col.imagen > -1 ? urlImagen_(fila[col.imagen]) : ''
      });
    }
  });

  return productos;
}

/** Busca cada columna por el nombre del encabezado (sin importar mayúsculas, tildes ni espacios). */
function detectarColumnas_(encabezados) {
  var h = encabezados.map(normalizar_);
  var buscar = function (prueba) {
    for (var i = 0; i < h.length; i++) if (prueba(h[i])) return i;
    return -1;
  };

  var col = {
    titulo: buscar(function (x) { return x.indexOf('TITULO') === 0; }),
    oem: buscar(function (x) { return x === 'OEM'; }),
    marca: buscar(function (x) { return x === 'MARCAS' || x === 'MARCA'; }),
    origen: buscar(function (x) { return x.indexOf('PAIS') === 0; }),
    estado: buscar(function (x) { return x === 'ESTADO'; }), // el primero (NUEVO/USADO)
    precio: buscar(function (x) { return x.indexOf('PRECIO VENTA') === 0; }),
    imagen: buscar(function (x) { return x.indexOf('IMAGEN') === 0; })
  };

  // En algunas pestañas el encabezado del título está mal escrito
  // (ej. "PRENSA EMBRAGUE HILUX"): en ese caso el título es la columna después de OEM.
  if (col.titulo === -1 && col.oem > -1 && h[col.oem + 1] && !esColumnaConocida_(h[col.oem + 1])) {
    col.titulo = col.oem + 1;
  }
  return col;
}

function esColumnaConocida_(x) {
  return /^(SKU|COSTO|OEM|MARCA|MARCAS|PAIS|PRECIO|ESTADO|LINK|COLUMNA|IMAGEN)/.test(x);
}


// =====================================================================
//  REGISTRO DE EVENTOS Y PEDIDOS + PANEL (POST)
// =====================================================================

function doPost(e) {
  var r;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.accion) {
      case 'eventos': r = guardarEventos_(body.eventos || []); break;
      case 'pedido': r = guardarPedido_(body.pedido || {}); break;
      case 'panel': verificarClave_(body.clave); r = calcularPanel_(body.desde, body.hasta); break;
      case 'estado': verificarClave_(body.clave); r = cambiarEstado_(body); break;
      default: r = { ok: false, error: 'Acción desconocida' };
    }
  } catch (err) {
    r = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function guardarEventos_(eventos) {
  if (!eventos.length) return { ok: true, guardados: 0 };
  var ahora = new Date();
  var filas = eventos.slice(0, 50).filter(function (ev) {
    return ev && TIPOS_EVENTO.indexOf(ev.tipo) !== -1;
  }).map(function (ev) {
    return [ahora, txt_(ev.visitante, 40), txt_(ev.sesion, 40), ev.tipo, txt_(ev.categoria), txt_(ev.termino),
      txt_(ev.marca, 40), txt_(ev.modelo, 40), txt_(ev.anio, 8), txt_(ev.producto_id, 40), txt_(ev.producto),
      num_(ev.valor), num_(ev.cantidad), ev.resultados === undefined || ev.resultados === '' ? '' : num_(ev.resultados),
      txt_(ev.dispositivo, 20), txt_(ev.origen, 80)];
  });
  agregarFilas_(hoja_(HOJA_EVENTOS, COLS_EVENTOS), filas);
  return { ok: true, guardados: filas.length };
}

function guardarPedido_(p) {
  var items = (p.items || []).slice(0, 60).map(function (x) {
    return { id: txt_(x.id, 40), nombre: txt_(x.nombre), categoria: txt_(x.categoria), oem: txt_(x.oem, 60),
      precio: num_(x.precio), cant: Math.max(1, Math.min(999, num_(x.cant))) };
  });
  if (!items.length) return { ok: false, error: 'Pedido vacío' };

  var total = 0, unidades = 0;
  items.forEach(function (x) { total += x.precio * x.cant; unidades += x.cant; });
  var resumen = items.map(function (x) { return x.cant + ' x ' + x.nombre; }).join(' | ');
  var numero = txt_(p.numero, 20) || ('P' + Utilities.formatDate(new Date(), ZONA, 'yyMMddHHmmss'));

  agregarFilas_(hoja_(HOJA_PEDIDOS, COLS_PEDIDOS), [[numero, new Date(), txt_(p.visitante, 40), txt_(p.sesion, 40),
    'Pendiente', resumen, unidades, total, '', txt_(p.nombre, 80), txt_(p.comuna, 80), '', new Date(),
    JSON.stringify(items)]]);
  return { ok: true, numero: numero };
}

function cambiarEstado_(b) {
  if (ESTADOS.indexOf(b.estado) === -1) throw new Error('Estado no válido');
  var hoja = hoja_(HOJA_PEDIDOS, COLS_PEDIDOS);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var n = hoja.getLastRow();
    if (n < 2) throw new Error('No hay pedidos');
    var numeros = hoja.getRange(2, 1, n - 1, 1).getValues();
    for (var i = 0; i < numeros.length; i++) {
      if (String(numeros[i][0]) === String(b.numero)) {
        var fila = i + 2;
        hoja.getRange(fila, COLS_PEDIDOS.indexOf('estado') + 1).setValue(b.estado);
        hoja.getRange(fila, COLS_PEDIDOS.indexOf('total_final') + 1).setValue(b.total_final === '' || b.total_final == null ? '' : num_(b.total_final));
        if (b.nota !== undefined) hoja.getRange(fila, COLS_PEDIDOS.indexOf('nota') + 1).setValue(txt_(b.nota, 300));
        hoja.getRange(fila, COLS_PEDIDOS.indexOf('actualizado') + 1).setValue(new Date());
        return { ok: true };
      }
    }
    throw new Error('Pedido no encontrado: ' + b.numero);
  } finally {
    lock.releaseLock();
  }
}


// =====================================================================
//  KPIs DEL PANEL
// =====================================================================

function calcularPanel_(desde, hasta) {
  var hoy = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
  hasta = /^\d{4}-\d{2}-\d{2}$/.test(hasta || '') ? hasta : hoy;
  desde = /^\d{4}-\d{2}-\d{2}$/.test(desde || '') ? desde : hasta;

  var eventos = leerTabla_(HOJA_EVENTOS, COLS_EVENTOS).filter(function (r) { return enRango_(r.fecha, desde, hasta); });
  var pedidos = leerTabla_(HOJA_PEDIDOS, COLS_PEDIDOS).filter(function (r) { return enRango_(r.fecha, desde, hasta); });

  // ---- Conjuntos de sesiones para el funnel ----
  var sVisita = {}, sExplora = {}, sCarro = {}, sPedido = {}, sVenta = {}, visitantes = {};
  var cuenta = { busquedas: 0, agregados: 0, consultas_wa: 0 };
  var dias = {};
  var dia = function (f) {
    var d = Utilities.formatDate(f, ZONA, 'yyyy-MM-dd');
    return dias[d] || (dias[d] = { dia: d, visitas: 0, pedidos: 0, ventas: 0, monto_vendido: 0, monto_cotizado: 0 });
  };

  var agregados = {}, catAgregadas = {}, busquedas = {}, sinResultado = {}, marcas = {}, modelos = {},
    origenes = {}, dispositivos = {}, consultas = {};

  eventos.forEach(function (ev) {
    var s = ev.sesion || ('anon-' + ev.visitante);
    if (ev.visitante) visitantes[ev.visitante] = 1;
    switch (ev.tipo) {
      case 'visita':
        sVisita[s] = 1; dia(ev.fecha).visitas++;
        sumar_(origenes, ev.origen || 'Directo'); sumar_(dispositivos, ev.dispositivo || 'Otro');
        break;
      case 'busqueda':
        sExplora[s] = 1; cuenta.busquedas++;
        var desc = describirBusqueda_(ev);
        if (ev.termino) sumar_(busquedas, ev.termino.toLowerCase());
        if (ev.marca) sumar_(marcas, ev.marca);
        if (ev.modelo) sumar_(modelos, [ev.marca, ev.modelo].filter(String).join(' '));
        if (ev.resultados === 0 && desc) sumar_(sinResultado, desc);
        break;
      case 'agregar':
        sCarro[s] = 1; sExplora[s] = 1; cuenta.agregados++;
        sumar_(agregados, ev.producto || ev.producto_id);
        if (ev.categoria) sumar_(catAgregadas, ev.categoria);
        break;
      case 'ver_mas': case 'abrir_carro':
        sExplora[s] = 1;
        break;
      case 'consulta_wa':
        cuenta.consultas_wa++; sumar_(consultas, ev.producto || ev.termino || 'Consulta general');
        break;
    }
  });

  // ---- Pedidos y ventas ----
  var res = { pedidos: 0, vendidos: 0, perdidos: 0, pendientes: 0, monto_cotizado: 0, monto_vendido: 0, unidades_vendidas: 0 };
  var prodPedidos = {}, prodVendidos = {}, catVendidas = {};
  var lista = [];

  pedidos.forEach(function (p) {
    var s = p.sesion || ('anon-' + p.numero);
    sPedido[s] = 1;
    var d = dia(p.fecha);
    var cot = num_(p.total_cotizado);
    var fin = p.total_final === '' || p.total_final == null ? cot : num_(p.total_final);
    res.pedidos++; res.monto_cotizado += cot; d.pedidos++; d.monto_cotizado += cot;

    var items = [];
    try { items = JSON.parse(p.detalle_json || '[]'); } catch (e) { items = []; }
    items.forEach(function (x) { sumar_(prodPedidos, x.nombre, x.cant); });

    if (p.estado === 'Vendido') {
      sVenta[s] = 1; res.vendidos++; res.monto_vendido += fin; res.unidades_vendidas += num_(p.unidades);
      d.ventas++; d.monto_vendido += fin;
      items.forEach(function (x) { sumar_(prodVendidos, x.nombre, x.cant); if (x.categoria) sumar_(catVendidas, x.categoria, x.precio * x.cant); });
    } else if (p.estado === 'Perdido') res.perdidos++;
    else res.pendientes++;

    lista.push({
      numero: p.numero, fecha: Utilities.formatDate(p.fecha, ZONA, 'yyyy-MM-dd HH:mm'), estado: p.estado || 'Pendiente',
      items: items, unidades: num_(p.unidades), total_cotizado: cot,
      total_final: p.total_final === '' || p.total_final == null ? '' : num_(p.total_final),
      nombre: p.nombre, comuna: p.comuna, nota: p.nota
    });
  });

  // Funnel anidado: cada paso incluye a los siguientes (una venta implica pedido, carrito, exploración y visita).
  union_(sPedido, sVenta); union_(sCarro, sPedido); union_(sExplora, sCarro); union_(sVisita, sExplora);
  var n = function (o) { return Object.keys(o).length; };

  // Serie diaria completa (incluye días sin actividad)
  var serie = [], f = fechaDe_(desde), fin = fechaDe_(hasta), guard = 0;
  while (f <= fin && guard++ < 400) {
    var k = Utilities.formatDate(f, 'UTC', 'yyyy-MM-dd');
    serie.push(dias[k] || { dia: k, visitas: 0, pedidos: 0, ventas: 0, monto_vendido: 0, monto_cotizado: 0 });
    f = new Date(f.getTime() + 86400000);
  }

  lista.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });

  return {
    ok: true, desde: desde, hasta: hasta, generado: new Date().toISOString(),
    resumen: {
      visitas: n(sVisita), visitantes: n(visitantes), busquedas: cuenta.busquedas, agregados: cuenta.agregados,
      consultas_wa: cuenta.consultas_wa, pedidos: res.pedidos, vendidos: res.vendidos, perdidos: res.perdidos,
      pendientes: res.pendientes, monto_cotizado: res.monto_cotizado, monto_vendido: res.monto_vendido,
      unidades_vendidas: res.unidades_vendidas,
      ticket_promedio: res.vendidos ? Math.round(res.monto_vendido / res.vendidos) : 0,
      conversion: n(sVisita) ? res.vendidos / n(sVisita) : 0,
      cierre: (res.vendidos + res.perdidos) ? res.vendidos / (res.vendidos + res.perdidos) : 0
    },
    funnel: [
      { paso: 'Visitas', sesiones: n(sVisita) },
      { paso: 'Exploraron el catálogo', sesiones: n(sExplora) },
      { paso: 'Agregaron al carrito', sesiones: n(sCarro) },
      { paso: 'Enviaron pedido', sesiones: n(sPedido) },
      { paso: 'Compraron', sesiones: n(sVenta) }
    ],
    serie: serie,
    top: {
      agregados: top_(agregados), pedidos: top_(prodPedidos), vendidos: top_(prodVendidos),
      categorias_carrito: top_(catAgregadas), categorias_ventas: top_(catVendidas),
      busquedas: top_(busquedas), sin_resultado: top_(sinResultado), marcas: top_(marcas), modelos: top_(modelos),
      origenes: top_(origenes), dispositivos: top_(dispositivos), consultas_wa: top_(consultas)
    },
    pedidos: lista.slice(0, 300)
  };
}

function describirBusqueda_(ev) {
  return [ev.termino ? '"' + ev.termino + '"' : '', ev.categoria, ev.marca, ev.modelo, ev.anio]
    .filter(function (x) { return x !== '' && x != null; }).join(' · ');
}


// =====================================================================
//  CLAVE DEL PANEL
// =====================================================================

function verificarClave_(clave) {
  var cache = CacheService.getScriptCache();
  var fallos = parseInt(cache.get('panel_fallos') || '0', 10);
  if (fallos >= 10) throw new Error('Demasiados intentos. Espera 15 minutos.');

  var real = PropertiesService.getScriptProperties().getProperty('PANEL_CLAVE');
  if (!real) throw new Error('Falta configurar PANEL_CLAVE en las propiedades del script.');
  if (!clave || String(clave) !== real) {
    cache.put('panel_fallos', String(fallos + 1), 15 * 60);
    Utilities.sleep(800);
    throw new Error('Clave incorrecta');
  }
}


// =====================================================================
//  UTILIDADES
// =====================================================================

function hoja_(nombre, columnas) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var h = ss.getSheetByName(nombre);
  if (!h) {
    h = ss.insertSheet(nombre, ss.getSheets().length);
    h.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold');
    h.setFrozenRows(1);
    if (nombre === HOJA_PEDIDOS) {
      var regla = SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).build();
      h.getRange(2, columnas.indexOf('estado') + 1, 1000, 1).setDataValidation(regla);
    }
  }
  return h;
}

function agregarFilas_(hoja, filas) {
  if (!filas.length) return;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
  } finally {
    lock.releaseLock();
  }
}

function leerTabla_(nombre, columnas) {
  var h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!h || h.getLastRow() < 2) return [];
  var datos = h.getRange(2, 1, h.getLastRow() - 1, columnas.length).getValues();
  return datos.map(function (f) {
    var o = {};
    columnas.forEach(function (c, i) { o[c] = f[i]; });
    return o;
  }).filter(function (o) { return o.fecha instanceof Date; });
}

function enRango_(fecha, desde, hasta) {
  if (!(fecha instanceof Date)) return false;
  var d = Utilities.formatDate(fecha, ZONA, 'yyyy-MM-dd');
  return d >= desde && d <= hasta;
}

function fechaDe_(s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
function sumar_(obj, clave, n) { if (!clave) return; obj[clave] = (obj[clave] || 0) + (n || 1); }
function union_(destino, origen) { for (var k in origen) destino[k] = 1; }
function top_(obj, n) {
  return Object.keys(obj).map(function (k) { return { nombre: k, valor: obj[k] }; })
    .sort(function (a, b) { return b.valor - a.valor; }).slice(0, n || 15);
}
function txt_(s, max) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max || 200); }
function num_(s) { var n = Number(String(s == null ? '' : s).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }

function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
}

function limpiar_(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function aNumero_(s) {
  var n = parseInt(String(s || '').replace(/[^\d]/g, ''), 10);
  return isNaN(n) ? 0 : n;
}

function urlImagen_(s) {
  s = limpiar_(s);
  return /^https?:\/\//i.test(s) ? s : '';
}

// ----- Caché del catálogo en trozos (Google limita cada entrada a 100 KB) -----
function leerCache_() {
  try {
    var cache = CacheService.getScriptCache();
    var n = parseInt(cache.get('prod_n'), 10);
    if (!n) return null;
    var claves = [];
    for (var i = 0; i < n; i++) claves.push('prod_' + i);
    var partes = cache.getAll(claves);
    var json = '';
    for (var j = 0; j < n; j++) {
      if (partes['prod_' + j] == null) return null;
      json += partes['prod_' + j];
    }
    return json;
  } catch (err) {
    return null;
  }
}

function guardarCache_(json) {
  try {
    var cache = CacheService.getScriptCache();
    var trozo = 90000, partes = {}, n = 0;
    for (var i = 0; i < json.length; i += trozo) partes['prod_' + n++] = json.substring(i, i + trozo);
    partes.prod_n = String(n);
    cache.putAll(partes, MINUTOS_CACHE * 60);
  } catch (err) { /* sin caché, no pasa nada */ }
}


// =====================================================================
//  PRUEBAS (ejecutar desde el editor)
// =====================================================================

/** Muestra cuántos productos encontró por categoría. */
function probar() {
  var productos = leerProductos_();
  var conteo = {};
  productos.forEach(function (p) { conteo[p.categoria] = (conteo[p.categoria] || 0) + 1; });
  Logger.log('Total productos: ' + productos.length);
  Logger.log(JSON.stringify(conteo, null, 2));
  Logger.log('Ejemplo: ' + JSON.stringify(productos[0]));
}

/** Crea las pestañas WEB_EVENTOS y WEB_PEDIDOS (si no existen) y muestra los KPIs de los últimos 30 días. */
function probarPanel() {
  hoja_(HOJA_EVENTOS, COLS_EVENTOS);
  hoja_(HOJA_PEDIDOS, COLS_PEDIDOS);
  var hasta = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
  var desde = Utilities.formatDate(new Date(Date.now() - 29 * 86400000), ZONA, 'yyyy-MM-dd');
  var r = calcularPanel_(desde, hasta);
  Logger.log(JSON.stringify({ resumen: r.resumen, funnel: r.funnel }, null, 2));
}

// =====================================================================
//  PÁGINAS DE CADA REPUESTO + SITEMAP: actualización diaria en Netlify
//  1) En Netlify crea un "Build hook" y copia su link.
//  2) Aquí: Configuración del proyecto (⚙) > Propiedades del script >
//     agrega NETLIFY_HOOK con ese link.
//  3) Ejecuta una vez instalarActualizacionDiaria (pide permiso para
//     conectarse a servicios externos: acéptalo).
// =====================================================================

/** Pide a Netlify que regenere las páginas de repuestos y el sitemap con la Sheet actual. */
function publicarPaginas() {
  var hook = PropertiesService.getScriptProperties().getProperty('NETLIFY_HOOK');
  if (!hook) throw new Error('Falta la propiedad NETLIFY_HOOK (link del Build hook de Netlify).');
  var r = UrlFetchApp.fetch(hook, { method: 'post', payload: '{}', contentType: 'application/json', muteHttpExceptions: true });
  Logger.log('Netlify respondió ' + r.getResponseCode() + (r.getResponseCode() === 200 ? ': publicación en camino (~1-2 min).' : ''));
}

/** Programa publicarPaginas todos los días entre 4 y 5 AM (hora de Chile). Ejecutar una sola vez. */
function instalarActualizacionDiaria() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'publicarPaginas') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('publicarPaginas').timeBased().everyDays(1).atHour(4).inTimezone(ZONA).create();
  publicarPaginas(); // y publica ahora mismo para probar
  Logger.log('Listo: se actualizará todos los días a las 4 AM.');
}
