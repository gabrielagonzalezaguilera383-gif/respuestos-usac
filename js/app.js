(function () {
  'use strict';

  var T = window.TIENDA;
  var V = window.Vehiculos;
  var $ = function (id) { return document.getElementById(id); };

  var productos = [];      // todos los productos
  var filtrados = [];      // resultado de los filtros
  var mostrados = 0;
  var carro = cargarCarro();

  var clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  var precio = function (n) { return n > 0 ? clp.format(n) : 'Consultar precio'; };

  // ---------- Íconos por categoría (imagen genérica mientras no haya foto) ----------
  var ICONOS = {
    radiador: '<rect x="14" y="16" width="52" height="40" rx="3"/><path d="M22 16v40M30 16v40M38 16v40M46 16v40M54 16v40M62 16v40"/><path d="M8 26h6M66 46h6"/>',
    embrague: '<circle cx="40" cy="36" r="24"/><circle cx="40" cy="36" r="9"/><path d="M40 12v6M40 54v6M16 36h6M58 36h6M23 19l4 4M53 49l4 4M23 53l4-4M53 23l4-4"/>',
    piston: '<rect x="22" y="10" width="36" height="22" rx="4"/><path d="M22 17h36M22 23h36"/><path d="M34 32l-4 30h20l-4-30"/><circle cx="40" cy="62" r="6"/>',
    polea: '<circle cx="40" cy="36" r="24"/><circle cx="40" cy="36" r="17"/><circle cx="40" cy="36" r="5"/>',
    perno: '<path d="M28 10h24l6 10-6 10H28l-6-10z"/><path d="M34 30v32h12V30M34 38h12M34 46h12M34 54h12"/>',
    optico: '<path d="M10 40c4-16 18-24 34-24h22v40H44C28 56 14 52 10 40z"/><circle cx="48" cy="36" r="10"/><path d="M66 24h6M66 36h8M66 48h6"/>',
    freno: '<circle cx="40" cy="36" r="26"/><circle cx="40" cy="36" r="9"/><circle cx="40" cy="20" r="2"/><circle cx="54" cy="40" r="2"/><circle cx="26" cy="40" r="2"/><path d="M58 18c6 6 8 12 8 18"/>',
    maza: '<circle cx="40" cy="36" r="20"/><circle cx="40" cy="36" r="7"/><circle cx="40" cy="22" r="2.5"/><circle cx="53" cy="32" r="2.5"/><circle cx="48" cy="48" r="2.5"/><circle cx="32" cy="48" r="2.5"/><circle cx="27" cy="32" r="2.5"/>',
    distribucion: '<circle cx="24" cy="24" r="12"/><circle cx="56" cy="24" r="12"/><circle cx="40" cy="54" r="10"/><path d="M12 24c0 14 18 30 28 30s28-16 28-30"/><path d="M24 12h32"/>',
    empaquetadura: '<rect x="8" y="18" width="64" height="36" rx="6"/><circle cx="24" cy="36" r="9"/><circle cx="44" cy="36" r="9"/><circle cx="64" cy="36" r="3"/><circle cx="12" cy="24" r="1.5"/><circle cx="12" cy="48" r="1.5"/>',
    mascara: '<path d="M8 22h64l-6 28H14z"/><path d="M14 30h52M16 38h48M18 46h44"/>',
    metal: '<path d="M14 44a26 26 0 0 1 52 0"/><path d="M22 44a18 18 0 0 1 36 0"/><path d="M14 44h8M58 44h8"/>',
    reten: '<circle cx="40" cy="36" r="20"/><circle cx="40" cy="36" r="12"/><path d="M40 4v20M36 4h8"/>',
    generico: '<circle cx="40" cy="36" r="14"/><path d="M40 10v8M40 54v8M14 36h8M58 36h8M22 18l6 6M52 48l6 6M22 54l6-6M52 24l6-6"/>'
  };
  function iconoCategoria(cat) {
    var c = V.normalizar(cat);
    var k = /RADIADOR/.test(c) ? 'radiador' : /PISTON/.test(c) ? 'piston' : /POLEA/.test(c) ? 'polea'
      : /PERNO/.test(c) ? 'perno' : /OPTICO|FOCO/.test(c) ? 'optico' : /FRENO|DISCO/.test(c) ? 'freno'
      : /MAZA/.test(c) ? 'maza' : /DISTRIBUCION/.test(c) ? 'distribucion' : /EMPAQUETADURA/.test(c) ? 'empaquetadura'
      : /MASCARA/.test(c) ? 'mascara' : /BANCADA|METAL/.test(c) ? 'metal' : /RETEN/.test(c) ? 'reten'
      : /EMBRAGUE|PRENSA|RODAMIENTO/.test(c) ? 'embrague' : 'generico';
    return '<svg viewBox="0 0 80 72" class="icono" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + ICONOS[k] + '</g></svg>';
  }

  // ---------- Utilidades ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function bonito(t) { // "RADIADOR TOYOTA YARIS" → "Radiador Toyota Yaris" (respeta códigos como 2.5 o RAV4)
    return t.toLowerCase().replace(/(^|[\s\-\/])([a-záéíóúñ])/g, function (_, a, b) { return a + b.toUpperCase(); })
      .replace(/\bRav4\b/g, 'RAV4').replace(/\bSet\b/g, 'Set');
  }
  function unicos(arr) { return arr.filter(function (x, i) { return x && arr.indexOf(x) === i; }); }
  function ordenarEs(a, b) { return a.localeCompare(b, 'es'); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('toast--ver');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('toast--ver'); }, 2200);
  }
  function waUrl(texto) {
    return 'https://wa.me/' + T.whatsapp + (texto ? '?text=' + encodeURIComponent(texto) : '');
  }

  // ---------- Carga de datos ----------
  // El catálogo se guarda en el teléfono: la próxima visita se muestra al instante
  // y se actualiza en segundo plano con lo último de la Sheet.
  var CLAVE_CATALOGO = 'usac_catalogo';
  function mostrarCatalogo(data, primeraVez) {
    productos = (data.productos || []).map(preparar);
    iniciarFiltros();
    if (primeraVez) leerUrl();
    aplicar();
  }
  function cargar() {
    var url = T.urlDatos || 'data/muestra.json';
    var guardado = null, texto = null;
    try { texto = localStorage.getItem(CLAVE_CATALOGO); guardado = texto && JSON.parse(texto); } catch (e) { guardado = null; }
    if (guardado && T.urlDatos) mostrarCatalogo(guardado, true);
    else $('gridProductos').innerHTML = Array(8).join('<div class="card card--cargando"></div>');

    fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (nuevo) {
        if (guardado && nuevo === texto) return; // sin cambios
        var data = JSON.parse(nuevo);
        if (T.urlDatos) { try { localStorage.setItem(CLAVE_CATALOGO, nuevo); } catch (e) { /* lleno: no importa */ } }
        else mostrarAviso('Estás viendo <b>datos de muestra</b>. Para conectar tu Google Sheet, pega la URL del Apps Script en <code>js/config.js</code>.');
        var y = window.scrollY, conMas = mostrados;
        mostrarCatalogo(data, !guardado);
        // si ya estaba mirando productos, no lo devolvemos al inicio de la lista
        while (guardado && mostrados < conMas && mostrados < filtrados.length) pintarMas();
        if (guardado) window.scrollTo({ top: y });
      })
      .catch(function (err) {
        console.error(err);
        if (guardado) return; // seguimos mostrando el catálogo guardado
        $('gridProductos').innerHTML = '';
        mostrarAviso('No pudimos cargar los productos. Escríbenos por <a href="' + waUrl() + '" target="_blank" rel="noopener">WhatsApp</a> y te ayudamos.');
      });
  }

  function preparar(p) {
    var v = V.detectar(p.titulo);
    p.vMarca = v.marca; p.vModelos = v.modelos; p.desde = v.desde; p.hasta = v.hasta;
    p.nombre = bonito(p.titulo);
    p.busqueda = V.normalizar([p.titulo, p.oem, p.marca, p.categoria, v.marca, v.modelos.join(' ')].join(' '));
    return p;
  }

  function mostrarAviso(html) { var a = $('aviso'); a.innerHTML = html; a.hidden = false; }

  // ---------- Filtros ----------
  function iniciarFiltros() {
    var cats = unicos(productos.map(function (p) { return p.categoria; })).sort(ordenarEs);
    llenar($('fCategoria'), cats, 'Todas');
    llenar($('fMarca'), unicos(productos.map(function (p) { return p.vMarca; })).sort(ordenarEs), 'Todas');
    actualizarModelos();
    actualizarAnios();

    // Menú, grilla de categorías y pie
    var conteo = {};
    productos.forEach(function (p) { conteo[p.categoria] = (conteo[p.categoria] || 0) + 1; });
    $('menuCategorias').innerHTML = '<a href="#productos" data-cat="">Todo</a>' + cats.map(function (c) {
      return '<a href="#productos" data-cat="' + esc(c) + '">' + esc(c) + '</a>';
    }).join('');
    // Marcas de auto (detectadas desde el título), de la que tiene más repuestos a la que tiene menos
    var porMarca = {};
    productos.forEach(function (p) { if (p.vMarca) porMarca[p.vMarca] = (porMarca[p.vMarca] || 0) + 1; });
    $('gridMarcas').innerHTML = Object.keys(porMarca).sort(function (a, b) {
      return porMarca[b] - porMarca[a] || ordenarEs(a, b);
    }).map(function (m) {
      return '<a href="#productos" class="marca" data-marca="' + esc(m) + '"><strong>' + esc(m) + '</strong>' +
        '<span>' + porMarca[m] + (porMarca[m] === 1 ? ' repuesto' : ' repuestos') + '</span></a>';
    }).join('');

    $('megaGrid').innerHTML =
      '<a href="#productos" class="mega__item mega__item--todo" data-cat="">' + iconoCategoria('') +
        '<div><strong>Ver todo</strong><span>' + productos.length + ' repuestos</span></div></a>' +
      cats.map(function (c) {
        return '<a href="#productos" class="mega__item" data-cat="' + esc(c) + '">' + iconoCategoria(c) +
          '<div><strong>' + esc(c) + '</strong><span>' + conteo[c] + (conteo[c] === 1 ? ' repuesto' : ' repuestos') + '</span></div></a>';
      }).join('');
    actualizarFlechas();
    $('gridCategorias').innerHTML = cats.map(function (c) {
      return '<a href="#productos" class="cat" data-cat="' + esc(c) + '">' + iconoCategoria(c) +
        '<strong>' + esc(c) + '</strong><span>' + conteo[c] + ' productos</span></a>';
    }).join('');
    $('footerCategorias').innerHTML = cats.slice(0, 8).map(function (c) {
      return '<li><a href="#productos" data-cat="' + esc(c) + '">' + esc(c) + '</a></li>';
    }).join('');
  }

  function llenar(select, valores, todos) {
    var actual = select.value;
    select.innerHTML = '<option value="">' + todos + '</option>' + valores.map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join('');
    if (valores.indexOf(actual) !== -1 || valores.map(String).indexOf(actual) !== -1) select.value = actual;
  }

  function actualizarModelos() {
    var marca = $('fMarca').value;
    var todos = [];
    productos.forEach(function (p) { if (!marca || p.vMarca === marca) todos = todos.concat(p.vModelos); });
    var modelos = unicos(todos).sort(ordenarEs);
    llenar($('fModelo'), modelos, 'Todos');
    $('fModelo').disabled = !marca;
  }

  function actualizarAnios() {
    var marca = $('fMarca').value, modelo = $('fModelo').value;
    var min = 9999, max = 0;
    productos.forEach(function (p) {
      if (!p.desde || (marca && p.vMarca !== marca) || (modelo && p.vModelos.indexOf(modelo) === -1)) return;
      min = Math.min(min, p.desde); max = Math.max(max, p.hasta);
    });
    var anios = [];
    for (var a = max; a >= min && max; a--) anios.push(String(a));
    llenar($('fAnio'), anios, 'Todos');
  }

  function estado() {
    return {
      q: $('q').value.trim(), marca: $('fMarca').value, modelo: $('fModelo').value,
      anio: $('fAnio').value, cat: $('fCategoria').value, orden: $('orden').value
    };
  }

  function aplicar(scroll) {
    var e = estado();
    var palabras = V.normalizar(e.q).split(' ').filter(Boolean);
    var anio = parseInt(e.anio, 10);

    filtrados = productos.filter(function (p) {
      if (e.cat && p.categoria !== e.cat) return false;
      if (e.marca && p.vMarca !== e.marca) return false;
      if (e.modelo && p.vModelos.indexOf(e.modelo) === -1) return false;
      if (anio && !(p.desde && anio >= p.desde && anio <= p.hasta)) return false;
      for (var i = 0; i < palabras.length; i++) if (p.busqueda.indexOf(palabras[i]) === -1) return false;
      return true;
    });

    if (e.orden === 'asc' || e.orden === 'desc') {
      var s = e.orden === 'asc' ? 1 : -1;
      filtrados.sort(function (a, b) { // "Consultar precio" siempre al final
        if (!a.precio) return 1; if (!b.precio) return -1; return s * (a.precio - b.precio);
      });
    } else if (e.orden === 'az') {
      filtrados.sort(function (a, b) { return ordenarEs(a.nombre, b.nombre); });
    }

    $('conteo').textContent = filtrados.length + (filtrados.length === 1 ? ' producto' : ' productos');
    $('tituloResultados').textContent = e.cat || 'Productos';
    pintarChips(e);
    marcarMenu(e.cat);
    escribirUrl(e);

    $('gridProductos').innerHTML = '';
    mostrados = 0;
    pintarMas();
    if (!filtrados.length) {
      $('gridProductos').innerHTML = '<div class="vacio"><strong>No encontramos repuestos con esos filtros.</strong>' +
        '<p>Puede que lo tengamos igual: pregúntanos por WhatsApp.</p>' +
        '<a class="btn btn--wa" target="_blank" rel="noopener" href="' + esc(waUrl('Hola ' + T.nombre + ', busco: ' + descripcionBusqueda(e))) + '">Consultar por WhatsApp</a></div>';
    }
    if (scroll) $('productos').scrollIntoView({ behavior: 'smooth' });
    registrarBusqueda(e, filtrados.length);
  }

  // Registra la búsqueda cuando el cliente deja de escribir/filtrar (1,5 s), sin repetir la misma.
  var ultimaBusqueda = '', timerBusqueda;
  function registrarBusqueda(e, resultados) {
    clearTimeout(timerBusqueda);
    if (!e.q && !e.cat && !e.marca && !e.modelo && !e.anio) return;
    timerBusqueda = setTimeout(function () {
      var clave = [e.q.toLowerCase(), e.cat, e.marca, e.modelo, e.anio].join('|');
      if (clave === ultimaBusqueda) return;
      ultimaBusqueda = clave;
      seguir('busqueda', { termino: e.q, categoria: e.cat, marca: e.marca, modelo: e.modelo, anio: e.anio, resultados: resultados });
    }, 1500);
  }

  function seguir(tipo, datos) { if (window.Seguimiento) window.Seguimiento.evento(tipo, datos || {}); }

  function descripcionBusqueda(e) {
    return [e.q, e.cat, e.marca, e.modelo, e.anio].filter(Boolean).join(' ') || 'un repuesto';
  }

  function pintarMas() {
    var html = filtrados.slice(mostrados, mostrados + T.porPagina).map(tarjeta).join('');
    $('gridProductos').insertAdjacentHTML('beforeend', html);
    mostrados += T.porPagina;
    $('verMas').hidden = mostrados >= filtrados.length;
  }

  function tarjeta(p) {
    var media = p.imagen
      ? '<img src="' + esc(p.imagen) + '" alt="' + esc(p.nombre) + '" loading="lazy">'
      : iconoCategoria(p.categoria);
    var vehiculo = [p.vMarca, p.vModelos.join(' / ')].filter(Boolean).join(' ');
    var anios = p.desde ? (p.desde === p.hasta ? p.desde : p.desde + '–' + p.hasta) : '';
    var meta = [];
    if (p.oem) meta.push('<li><span>OEM</span>' + esc(p.oem) + '</li>');
    if (p.marca) meta.push('<li><span>Marca</span>' + esc(p.marca) + (p.origen && p.origen !== p.marca ? ' · ' + esc(p.origen) : '') + '</li>');
    var boton = p.precio > 0
      ? '<button class="btn btn--rojo btn--sm" data-agregar="' + esc(p.id) + '" aria-label="Agregar al carrito: ' + esc(p.nombre) + '">+ Agregar</button>'
      : '<a class="btn btn--negro btn--sm" target="_blank" rel="noopener" href="' + esc(waUrl('Hola ' + T.nombre + ', quiero el precio de: ' + p.nombre + (p.oem ? ' (OEM ' + p.oem + ')' : ''))) + '">Consultar precio</a>';

    return '<article class="card">' +
      '<div class="card__media">' + media + '<span class="card__cat">' + esc(p.categoria) + '</span></div>' +
      '<div class="card__body">' +
        (vehiculo || anios ? '<p class="card__auto">' + esc(vehiculo) + (anios ? ' <b>' + anios + '</b>' : '') + '</p>' : '') +
        '<h3 class="card__titulo">' + esc(p.nombre) + '</h3>' +
        (meta.length ? '<ul class="card__meta">' + meta.join('') + '</ul>' : '') +
        '<div class="card__pie"><span class="card__precio' + (p.precio ? '' : ' card__precio--consultar') + '">' + precio(p.precio) + '</span>' + boton + '</div>' +
      '</div></article>';
  }

  function pintarChips(e) {
    var chips = [];
    if (e.q) chips.push(['q', '“' + e.q + '”']);
    if (e.cat) chips.push(['cat', e.cat]);
    if (e.marca) chips.push(['marca', e.marca]);
    if (e.modelo) chips.push(['modelo', e.modelo]);
    if (e.anio) chips.push(['anio', 'Año ' + e.anio]);
    $('chips').innerHTML = chips.map(function (c) {
      return '<button class="chip" data-quitar="' + c[0] + '">' + esc(c[1]) + ' <span aria-hidden="true">×</span></button>';
    }).join('');
  }

  function marcarMenu(cat) {
    Array.prototype.forEach.call(document.querySelectorAll('#menuCategorias a, #megaGrid a, #gridCategorias a'), function (a) {
      a.classList.toggle('activo', a.getAttribute('data-cat') === cat);
    });
    var marca = $('fMarca').value;
    Array.prototype.forEach.call(document.querySelectorAll('#gridMarcas a'), function (a) {
      a.classList.toggle('activo', a.getAttribute('data-marca') === marca);
    });
  }

  // ---------- Menú de categorías del encabezado ----------
  var esCelular = window.matchMedia('(max-width: 767px)');
  function abrirMega(abrir) {
    $('megaMenu').hidden = !abrir;
    todos('.js-abrir-categorias[aria-expanded]').forEach(function (b) { b.setAttribute('aria-expanded', abrir ? 'true' : 'false'); });
    document.body.classList.toggle('sin-scroll', abrir && esCelular.matches);
    if (abrir && esCelular.matches) $('cerrarMega').focus();
  }
  function todos(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  // Muestra las flechas ‹ › solo si la barra roja tiene categorías fuera de la vista.
  function actualizarFlechas() {
    var m = $('menuCategorias');
    $('menuIzq').hidden = m.scrollLeft <= 2;
    $('menuDer').hidden = m.scrollLeft + m.clientWidth >= m.scrollWidth - 2;
  }
  function iniciarMenu() {
    todos('.js-abrir-categorias').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        abrirMega($('megaMenu').hidden);
      });
    });
    $('cerrarMega').addEventListener('click', function () { abrirMega(false); });
    // Al elegir una categoría del panel, se cierra (el filtro lo aplica el manejador general de [data-cat]).
    $('megaMenu').addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cat]')) abrirMega(false);
    });
    document.addEventListener('click', function (ev) {
      if (!$('megaMenu').hidden && !ev.target.closest('#megaMenu .mega__head, #megaMenu .contenedor, .js-abrir-categorias')) abrirMega(false);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !$('megaMenu').hidden) abrirMega(false);
    });
    $('menuIzq').addEventListener('click', function () { $('menuCategorias').scrollBy({ left: -320 }); });
    $('menuDer').addEventListener('click', function () { $('menuCategorias').scrollBy({ left: 320 }); });
    $('menuCategorias').addEventListener('scroll', actualizarFlechas, { passive: true });
    window.addEventListener('resize', actualizarFlechas);
  }

  // Guarda los filtros en la URL (para compartir un link de búsqueda)
  function escribirUrl(e) {
    var p = new URLSearchParams();
    ['q', 'cat', 'marca', 'modelo', 'anio'].forEach(function (k) { if (e[k]) p.set(k, e[k]); });
    var s = p.toString();
    try { history.replaceState(null, '', s ? '?' + s : location.pathname); } catch (err) { /* nada */ }
  }
  function leerUrl() {
    var p = new URLSearchParams(location.search);
    if (p.get('q')) { $('q').value = p.get('q'); $('qTop').value = p.get('q'); }
    if (p.get('cat')) $('fCategoria').value = p.get('cat');
    if (p.get('marca')) { $('fMarca').value = p.get('marca'); actualizarModelos(); }
    if (p.get('modelo')) { $('fModelo').value = p.get('modelo'); }
    actualizarAnios();
    if (p.get('anio')) $('fAnio').value = p.get('anio');
  }

  // ---------- Carrito ----------
  function cargarCarro() {
    try { return JSON.parse(localStorage.getItem('usac_carro')) || []; } catch (e) { return []; }
  }
  function guardarCarro() {
    try { localStorage.setItem('usac_carro', JSON.stringify(carro)); } catch (e) { /* nada */ }
    pintarCarro();
  }
  function agregar(id) {
    var p = productos.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var item = carro.filter(function (x) { return x.id === id; })[0];
    if (item) item.cant++;
    else carro.push({ id: p.id, nombre: p.nombre, oem: p.oem, marca: p.marca, precio: p.precio, categoria: p.categoria, cant: 1 });
    guardarCarro();
    seguir('agregar', { producto_id: p.id, producto: p.nombre, categoria: p.categoria, valor: p.precio, cantidad: 1 });
    toast('Agregado al carrito');
    todos('.js-btn-carro').forEach(function (b) { b.classList.remove('rebote'); void b.offsetWidth; b.classList.add('rebote'); });
  }
  function total() { return carro.reduce(function (s, x) { return s + x.precio * x.cant; }, 0); }

  function pintarCarro() {
    var n = carro.reduce(function (s, x) { return s + x.cant; }, 0);
    todos('.js-carro-n').forEach(function (el) {
      el.textContent = n;
      el.classList.toggle('btn-carro__n--ver', n > 0);
    });
    $('carroTotal').textContent = clp.format(total());
    $('enviarWa').disabled = !carro.length;
    $('vaciarCarro').hidden = !carro.length;
    $('carroItems').innerHTML = carro.length ? carro.map(function (x) {
      return '<div class="item">' +
        '<div class="item__icono">' + iconoCategoria(x.categoria) + '</div>' +
        '<div class="item__info"><strong>' + esc(x.nombre) + '</strong>' +
          '<span>' + (x.oem ? 'OEM ' + esc(x.oem) : '') + (x.marca ? ' · ' + esc(x.marca) : '') + '</span>' +
          '<div class="item__fila"><div class="cant">' +
            '<button data-menos="' + esc(x.id) + '" aria-label="Quitar uno">−</button><span>' + x.cant + '</span>' +
            '<button data-mas="' + esc(x.id) + '" aria-label="Agregar uno">+</button></div>' +
            '<b>' + clp.format(x.precio * x.cant) + '</b></div>' +
        '</div>' +
        '<button class="item__quitar" data-quitar-item="' + esc(x.id) + '" aria-label="Eliminar">×</button>' +
      '</div>';
    }).join('') : '<div class="carro__vacio">Tu carrito está vacío.<br>Agrega repuestos para enviarnos tu pedido.</div>';
  }

  function cambiarCant(id, d) {
    carro = carro.map(function (x) { if (x.id === id) x.cant += d; return x; }).filter(function (x) { return x.cant > 0; });
    guardarCarro();
  }

  function mensajeWa(numero) {
    var lineas = ['Hola ' + T.nombre + ', quiero hacer este pedido (N° ' + numero + '):', ''];
    carro.forEach(function (x) {
      lineas.push('• ' + x.cant + ' x ' + x.nombre);
      var det = [x.oem ? 'OEM ' + x.oem : '', x.marca].filter(Boolean).join(' · ');
      if (det) lineas.push('   ' + det);
      lineas.push('   ' + clp.format(x.precio) + (x.cant > 1 ? ' c/u = ' + clp.format(x.precio * x.cant) : ''));
    });
    lineas.push('', 'Total: ' + clp.format(total()));
    var nom = $('cNombre').value.trim(), com = $('cComuna').value.trim();
    if (nom) lineas.push('Nombre: ' + nom);
    if (com) lineas.push('Comuna/ciudad: ' + com);
    lineas.push('', '¿Me confirman stock y costo de despacho?');
    return lineas.join('\n');
  }

  var focoAntes = null;
  function abrirCarro(abrir) {
    var estaba = $('carro').classList.contains('carro--abierto');
    if (abrir === estaba) return;
    if (abrir) { focoAntes = document.activeElement; abrirMega(false); }
    $('carro').classList.toggle('carro--abierto', abrir);
    $('carro').setAttribute('aria-hidden', abrir ? 'false' : 'true');
    $('velo').hidden = !abrir;
    document.body.classList.toggle('sin-scroll', abrir);
    if (abrir) setTimeout(function () { $('cerrarCarro').focus(); }, 50);
    else if (focoAntes && focoAntes.focus) focoAntes.focus();
  }

  // ---------- Eventos ----------
  function eventos() {
    $('formFiltros').addEventListener('submit', function (ev) { ev.preventDefault(); $('qTop').value = $('q').value; aplicar(true); });
    $('formTop').addEventListener('submit', function (ev) { ev.preventDefault(); $('q').value = $('qTop').value; $('qTop').blur(); aplicar(true); });
    var tTop; $('qTop').addEventListener('input', function () {
      clearTimeout(tTop);
      tTop = setTimeout(function () { $('q').value = $('qTop').value; aplicar(); }, 300);
    });
    $('fMarca').addEventListener('change', function () { $('fModelo').value = ''; actualizarModelos(); actualizarAnios(); aplicar(); });
    $('fModelo').addEventListener('change', function () { actualizarAnios(); aplicar(); });
    $('fAnio').addEventListener('change', function () { aplicar(); });
    $('fCategoria').addEventListener('change', function () { aplicar(); });
    $('orden').addEventListener('change', function () { aplicar(); });
    $('limpiar').addEventListener('click', limpiar);
    $('verMas').addEventListener('click', function () { pintarMas(); seguir('ver_mas'); });
    iniciarMenu();

    document.addEventListener('click', function (ev) {
      // Consultas por WhatsApp (botón flotante, "Consultar precio", sin resultados)
      var wa = ev.target.closest('a[href*="wa.me"]');
      if (wa) {
        var card = wa.closest('.card');
        seguir('consulta_wa', {
          producto: card ? (card.querySelector('.card__titulo') || {}).textContent : '',
          termino: card ? '' : (wa.closest('.vacio') ? descripcionBusqueda(estado()) : 'Consulta general')
        });
        return;
      }
      var el = ev.target.closest('[data-cat],[data-marca],[data-agregar],[data-quitar],[data-mas],[data-menos],[data-quitar-item]');
      if (!el) return;
      if (el.hasAttribute('data-marca')) {
        // Elegir la misma marca otra vez la quita (vuelve a todas)
        ev.preventDefault();
        var m = el.getAttribute('data-marca');
        $('fMarca').value = $('fMarca').value === m ? '' : m;
        $('fModelo').value = '';
        actualizarModelos(); actualizarAnios();
        aplicar(true);
      } else if (el.hasAttribute('data-cat')) {
        ev.preventDefault();
        $('fCategoria').value = el.getAttribute('data-cat');
        aplicar(true);
      } else if (el.hasAttribute('data-agregar')) agregar(el.getAttribute('data-agregar'));
      else if (el.hasAttribute('data-mas')) cambiarCant(el.getAttribute('data-mas'), 1);
      else if (el.hasAttribute('data-menos')) cambiarCant(el.getAttribute('data-menos'), -1);
      else if (el.hasAttribute('data-quitar-item')) cambiarCant(el.getAttribute('data-quitar-item'), -Infinity);
      else if (el.hasAttribute('data-quitar')) {
        var k = el.getAttribute('data-quitar');
        if (k === 'q') { $('q').value = ''; $('qTop').value = ''; }
        if (k === 'cat') $('fCategoria').value = '';
        if (k === 'marca') { $('fMarca').value = ''; $('fModelo').value = ''; actualizarModelos(); actualizarAnios(); }
        if (k === 'modelo') { $('fModelo').value = ''; actualizarAnios(); }
        if (k === 'anio') $('fAnio').value = '';
        aplicar();
      }
    });

    $('abrirCarro').addEventListener('click', function () { abrirCarro(true); seguir('abrir_carro'); });
    $('navCarro').addEventListener('click', function () { abrirCarro(true); seguir('abrir_carro'); });
    $('navInicio').addEventListener('click', function (ev) { ev.preventDefault(); abrirMega(false); window.scrollTo({ top: 0 }); });
    $('navBuscar').addEventListener('click', function () {
      abrirMega(false);
      window.scrollTo({ top: 0 });
      $('qTop').focus();
    });
    $('cerrarCarro').addEventListener('click', function () { abrirCarro(false); });
    $('velo').addEventListener('click', function () { abrirCarro(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && $('carro').classList.contains('carro--abierto')) abrirCarro(false); });
    $('vaciarCarro').addEventListener('click', function () { carro = []; guardarCarro(); });
    $('enviarWa').addEventListener('click', function () {
      if (!carro.length) return;
      var numero = window.Seguimiento ? window.Seguimiento.nuevoNumero() : 'P' + Date.now().toString(36).toUpperCase();
      window.open(waUrl(mensajeWa(numero)), '_blank', 'noopener');
      if (window.Seguimiento) window.Seguimiento.pedido({
        numero: numero, nombre: $('cNombre').value.trim(), comuna: $('cComuna').value.trim(),
        items: carro.map(function (x) { return { id: x.id, nombre: x.nombre, categoria: x.categoria, oem: x.oem, precio: x.precio, cant: x.cant }; })
      });
      toast('Pedido N° ' + numero + ' listo para enviar por WhatsApp');
    });
  }

  function limpiar() {
    ['q', 'qTop'].forEach(function (id) { $(id).value = ''; });
    ['fMarca', 'fModelo', 'fAnio', 'fCategoria', 'orden'].forEach(function (id) { $(id).value = ''; });
    actualizarModelos(); actualizarAnios(); aplicar();
  }

  // ---------- Textos de la tienda ----------
  function textos() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tienda]'), function (el) {
      el.textContent = T[el.getAttribute('data-tienda')] || '';
    });
    Array.prototype.forEach.call(document.querySelectorAll('.js-wa-link'), function (a) {
      a.href = waUrl('Hola ' + T.nombre + ', tengo una consulta.'); a.target = '_blank'; a.rel = 'noopener';
    });
    var c = [];
    c.push('<li><a class="js-wa-link" target="_blank" rel="noopener" href="' + esc(waUrl()) + '">WhatsApp +' + esc(T.whatsapp) + '</a></li>');
    if (T.email) c.push('<li><a href="mailto:' + esc(T.email) + '">' + esc(T.email) + '</a></li>');
    if (T.direccion) c.push('<li>' + esc(T.direccion) + '</li>');
    if (T.horario) c.push('<li>' + esc(T.horario) + '</li>');
    if (T.instagram) c.push('<li><a target="_blank" rel="noopener" href="' + esc(T.instagram) + '">Instagram</a></li>');
    if (T.facebook) c.push('<li><a target="_blank" rel="noopener" href="' + esc(T.facebook) + '">Facebook</a></li>');
    $('footerContacto').innerHTML = c.join('');
    $('anio').textContent = new Date().getFullYear();
  }

  textos();
  eventos();
  pintarCarro();
  cargar();
})();
