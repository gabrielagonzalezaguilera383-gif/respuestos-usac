(function () {
  'use strict';

  var T = window.TIENDA;
  var API = T.urlDatos;
  var $ = function (id) { return document.getElementById(id); };
  var clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  var num = new Intl.NumberFormat('es-CL');
  var pct = function (x) { return (x * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + '%'; };
  var datos = null;
  var filtroEstado = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('toast--ver');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('toast--ver'); }, 2500);
  }

  // ---------- Clave ----------
  function getClave() {
    try { return sessionStorage.getItem('usac_clave') || localStorage.getItem('usac_clave') || ''; } catch (e) { return ''; }
  }
  function setClave(c, recordar) {
    try {
      sessionStorage.setItem('usac_clave', c);
      if (recordar) localStorage.setItem('usac_clave', c); else localStorage.removeItem('usac_clave');
      localStorage.setItem('usac_admin', '1'); // tus propias visitas a la tienda no se cuentan
    } catch (e) { /* nada */ }
  }
  function borrarClave() {
    try { sessionStorage.removeItem('usac_clave'); localStorage.removeItem('usac_clave'); } catch (e) { /* nada */ }
  }

  function llamar(cuerpo) {
    cuerpo.clave = getClave();
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(r.error || 'Error'); return r; });
  }

  // ---------- Fechas ----------
  function iso(d) {
    var dos = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }
  function rango(tipo) {
    var hoy = new Date(), desde = new Date();
    if (tipo === 'hoy') { /* mismo día */ }
    else if (tipo === 'mes') desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    else desde.setDate(hoy.getDate() - (parseInt(tipo, 10) - 1));
    $('desde').value = iso(desde); $('hasta').value = iso(hoy);
  }
  function fechaCorta(s) {
    var p = s.split('-'); return parseInt(p[2], 10) + '/' + parseInt(p[1], 10);
  }

  // ---------- Carga ----------
  function cargar() {
    document.body.classList.add('cargando');
    $('btnActualizar').disabled = true;
    return llamar({ accion: 'panel', desde: $('desde').value, hasta: $('hasta').value })
      .then(function (r) {
        datos = r;
        pintar();
        $('actualizado').textContent = 'Actualizado ' + new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
      })
      .catch(function (err) {
        if (/clave|PANEL_CLAVE|intentos/i.test(err.message)) { borrarClave(); mostrarLogin(err.message); }
        else aviso('No se pudieron cargar los datos: ' + err.message);
      })
      .then(function () { document.body.classList.remove('cargando'); $('btnActualizar').disabled = false; });
  }

  function aviso(html) { $('aviso').innerHTML = html; $('aviso').hidden = !html; }

  // ---------- Pintar ----------
  function pintar() {
    var r = datos.resumen;
    aviso(r.visitas === 0 && r.pedidos === 0
      ? 'Aún no hay datos en este período. Los KPIs se llenan a medida que llegan visitas y pedidos a la tienda.' : '');

    $('kpisVentas').innerHTML = [
      kpi('Monto vendido', clp.format(r.monto_vendido), r.vendidos + ' pedidos vendidos', true),
      kpi('Ticket promedio', r.ticket_promedio ? clp.format(r.ticket_promedio) : '—', 'por venta'),
      kpi('Tasa de cierre', (r.vendidos + r.perdidos) ? pct(r.cierre) : '—', 'vendidos / (vendidos + perdidos)'),
      kpi('Monto cotizado', clp.format(r.monto_cotizado), r.pedidos + ' pedidos enviados'),
      kpi('Pendientes', num.format(r.pendientes), 'pedidos por marcar', false, r.pendientes > 0 ? 'alerta' : ''),
      kpi('Unidades vendidas', num.format(r.unidades_vendidas), 'repuestos')
    ].join('');

    $('kpisTrafico').innerHTML = [
      kpi('Visitas', num.format(r.visitas), num.format(r.visitantes) + ' visitantes únicos'),
      kpi('Conversión', r.visitas ? pct(r.conversion) : '—', 'visitas que terminan en venta'),
      kpi('Búsquedas', num.format(r.busquedas), 'con texto o filtros'),
      kpi('Agregados al carrito', num.format(r.agregados), 'productos'),
      kpi('Pedidos enviados', num.format(r.pedidos), r.visitas ? pct(r.pedidos / r.visitas) + ' de las visitas' : ''),
      kpi('Consultas WhatsApp', num.format(r.consultas_wa), 'clics a WhatsApp')
    ].join('');

    pintarFunnel(datos.funnel);
    barras($('chVisitas'), datos.serie, 'visitas', function (v) { return num.format(v) + (v === 1 ? ' visita' : ' visitas'); });
    barras($('chVentas'), datos.serie, 'monto_vendido', function (v) { return clp.format(v); }, true);
    barras($('chPedidos'), datos.serie, 'pedidos', function (v) { return num.format(v) + (v === 1 ? ' pedido' : ' pedidos'); });
    barras($('chCotizado'), datos.serie, 'monto_cotizado', function (v) { return clp.format(v); }, true);

    var t = datos.top;
    $('rkProductos').innerHTML = [
      ranking('Más agregados al carrito', t.agregados, 'veces'),
      ranking('Más pedidos', t.pedidos, 'unid.'),
      ranking('Más vendidos', t.vendidos, 'unid.'),
      ranking('Categorías más agregadas', t.categorias_carrito, 'veces'),
      ranking('Categorías por monto vendido', t.categorias_ventas, '', true)
    ].join('');
    $('rkBusquedas').innerHTML = [
      ranking('Lo más buscado', t.busquedas, 'veces'),
      ranking('Búsquedas sin resultado', t.sin_resultado, 'veces', false, 'Repuestos que te piden y no aparecen en el catálogo'),
      ranking('Marcas de auto buscadas', t.marcas, 'veces'),
      ranking('Modelos buscados', t.modelos, 'veces'),
      ranking('Consultas por WhatsApp', t.consultas_wa, 'clics')
    ].join('');
    $('rkOrigen').innerHTML = [
      ranking('Origen de las visitas', t.origenes, 'visitas'),
      ranking('Dispositivos', t.dispositivos, 'visitas')
    ].join('');

    pintarPedidos();
  }

  function kpi(titulo, valor, sub, destacado, clase) {
    return '<div class="kpi' + (destacado ? ' kpi--destacado' : '') + (clase ? ' kpi--' + clase : '') + '">' +
      '<span class="kpi__t">' + esc(titulo) + '</span><strong class="kpi__v">' + esc(valor) + '</strong>' +
      '<span class="kpi__s">' + esc(sub || '') + '</span></div>';
  }

  function pintarFunnel(pasos) {
    var max = pasos[0].sesiones || 1;
    $('funnel').innerHTML = pasos.map(function (p, i) {
      var ancho = Math.max(p.sesiones / max * 100, p.sesiones ? 1.5 : 0);
      var prev = i ? pasos[i - 1].sesiones : 0;
      var paso = i ? (prev ? pct(p.sesiones / prev) + ' del paso anterior' : '—') : '100%';
      var total = i && pasos[0].sesiones ? pct(p.sesiones / pasos[0].sesiones) + ' del total' : '';
      return '<div class="fn">' +
        '<div class="fn__label"><span class="fn__n">' + (i + 1) + '</span>' + esc(p.paso) + '</div>' +
        '<div class="fn__barra"><div class="fn__fill" style="width:' + ancho + '%"></div></div>' +
        '<div class="fn__num"><strong>' + num.format(p.sesiones) + '</strong><span>' + paso + (total ? ' · ' + total : '') + '</span></div>' +
        '</div>';
    }).join('');
  }

  function ranking(titulo, items, unidad, dinero, nota) {
    items = items || [];
    var max = items.length ? items[0].valor : 1;
    var filas = items.length ? items.slice(0, 10).map(function (x) {
      return '<li><div class="rk__fila"><span class="rk__nombre" title="' + esc(x.nombre) + '">' + esc(x.nombre) + '</span>' +
        '<b>' + (dinero ? clp.format(x.valor) : num.format(x.valor)) + '</b></div>' +
        '<div class="rk__barra"><i style="width:' + Math.max(x.valor / max * 100, 2) + '%"></i></div></li>';
    }).join('') : '<li class="rk__vacio">Sin datos en este período</li>';
    return '<section class="p-card rk"><div class="p-card__head"><h3>' + esc(titulo) + '</h3>' +
      (nota ? '<p>' + esc(nota) + '</p>' : '') + '</div><ol>' + filas + '</ol>' +
      (unidad && items.length ? '<span class="rk__u">' + esc(unidad) + '</span>' : '') + '</section>';
  }

  // Gráfico de barras SVG, una serie, eje Y en la izquierda, tooltip al pasar el mouse.
  function barras(el, serie, campo, fmt, dinero) {
    var W = Math.max(el.clientWidth, 280), H = 220, m = { t: 12, r: 8, b: 26, l: dinero ? 64 : 34 };
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var max = Math.max.apply(null, serie.map(function (d) { return d[campo]; }).concat([dinero ? 1000 : 4]));
    var paso = escalaBonita(max);
    max = paso * 4;
    var n = serie.length, bw = iw / n, gap = Math.min(2, bw * 0.2), w = Math.max(bw - gap, 1);
    var y = function (v) { return m.t + ih - v / max * ih; };
    var corto = function (v) { return dinero ? (v >= 1e6 ? '$' + (v / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + 'M' : v >= 1000 ? '$' + Math.round(v / 1000) + 'k' : '$' + v) : num.format(v); };

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="' + esc(el.previousElementSibling ? el.previousElementSibling.textContent : '') + '">';
    for (var g = 0; g <= 4; g++) {
      var gy = y(paso * g);
      svg += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + gy + '" y2="' + gy + '" class="ch-grid' + (g === 0 ? ' ch-base' : '') + '"/>' +
        '<text x="' + (m.l - 6) + '" y="' + (gy + 4) + '" class="ch-eje" text-anchor="end">' + corto(paso * g) + '</text>';
    }
    var cadaX = Math.ceil(n / Math.max(1, Math.floor(iw / 46)));
    serie.forEach(function (d, i) {
      var x = m.l + i * bw + gap / 2, v = d[campo], top = y(v), alto = m.t + ih - top;
      if (v > 0) {
        var r = Math.min(4, w / 2, alto);
        svg += '<path class="ch-bar" d="M' + x + ',' + (m.t + ih) + 'V' + (top + r) + 'Q' + x + ',' + top + ' ' + (x + r) + ',' + top +
          'H' + (x + w - r) + 'Q' + (x + w) + ',' + top + ' ' + (x + w) + ',' + (top + r) + 'V' + (m.t + ih) + 'Z"/>';
      }
      if (i % cadaX === 0 || i === n - 1 && n <= 10) {
        svg += '<text x="' + (x + w / 2) + '" y="' + (H - 8) + '" class="ch-eje" text-anchor="middle">' + fechaCorta(d.dia) + '</text>';
      }
      svg += '<rect class="ch-hit" x="' + (m.l + i * bw) + '" y="' + m.t + '" width="' + bw + '" height="' + ih + '" data-i="' + i + '"/>';
    });
    svg += '</svg>';
    el.innerHTML = svg;

    var tip = $('tip');
    el.onmousemove = function (ev) {
      var hit = ev.target.closest && ev.target.closest('.ch-hit');
      el.querySelectorAll('.ch-hit.on').forEach(function (h) { h.classList.remove('on'); });
      if (!hit) { tip.hidden = true; return; }
      hit.classList.add('on');
      var d = serie[+hit.getAttribute('data-i')];
      tip.innerHTML = '<span>' + fechaLarga(d.dia) + '</span><strong>' + fmt(d[campo]) + '</strong>';
      tip.hidden = false;
      var tx = Math.min(ev.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
      tip.style.left = tx + 'px'; tip.style.top = (ev.clientY - tip.offsetHeight - 12) + 'px';
    };
    el.onmouseleave = function () { tip.hidden = true; el.querySelectorAll('.ch-hit.on').forEach(function (h) { h.classList.remove('on'); }); };
  }

  function escalaBonita(max) {
    var bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto)));
    var f = bruto / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  }
  function fechaLarga(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  // ---------- Pedidos ----------
  var ICONO = { Pendiente: '●', Vendido: '✓', Perdido: '✕' };

  function pintarPedidos() {
    var lista = datos.pedidos.filter(function (p) { return !filtroEstado || p.estado === filtroEstado; });
    if (!lista.length) {
      $('pedidos').innerHTML = '<p class="rk__vacio">No hay pedidos' + (filtroEstado ? ' ' + filtroEstado.toLowerCase() + 's' : '') + ' en este período.</p>';
      return;
    }
    $('pedidos').innerHTML = '<div class="ped-lista">' + lista.map(function (p) {
      var items = p.items.map(function (x) {
        return '<li>' + x.cant + ' × ' + esc(x.nombre) + (x.oem ? ' <small>OEM ' + esc(x.oem) + '</small>' : '') + '</li>';
      }).join('');
      var cliente = [p.nombre, p.comuna].filter(Boolean).join(' · ') || 'Sin nombre';
      return '<article class="ped" data-numero="' + esc(p.numero) + '">' +
        '<div class="ped__head"><strong>N° ' + esc(p.numero) + '</strong>' +
          '<span class="estado estado--' + p.estado.toLowerCase() + '"><i aria-hidden="true">' + ICONO[p.estado] + '</i>' + p.estado + '</span></div>' +
        '<div class="ped__meta">' + esc(p.fecha) + ' · ' + esc(cliente) + '</div>' +
        '<ul class="ped__items">' + items + '</ul>' +
        '<div class="ped__cot">Cotizado: <b>' + clp.format(p.total_cotizado) + '</b></div>' +
        '<div class="ped__form">' +
          '<label class="campo"><span>Estado</span><select class="js-estado">' + ['Pendiente', 'Vendido', 'Perdido'].map(function (e) {
            return '<option' + (e === p.estado ? ' selected' : '') + '>' + e + '</option>';
          }).join('') + '</select></label>' +
          '<label class="campo"><span>Monto final (opcional)</span><input class="js-final" inputmode="numeric" placeholder="' + num.format(p.total_cotizado) + '" value="' + (p.total_final === '' ? '' : p.total_final) + '"></label>' +
          '<label class="campo campo--nota"><span>Nota</span><input class="js-nota" maxlength="300" value="' + esc(p.nota || '') + '" placeholder="Ej: pagó transferencia, despacho Starken"></label>' +
          '<button class="btn btn--negro btn--sm js-guardar">Guardar</button>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  function guardarPedido(art) {
    var btn = art.querySelector('.js-guardar');
    var final = art.querySelector('.js-final').value.replace(/[^\d]/g, '');
    btn.disabled = true; btn.textContent = 'Guardando…';
    llamar({
      accion: 'estado', numero: art.getAttribute('data-numero'), estado: art.querySelector('.js-estado').value,
      total_final: final, nota: art.querySelector('.js-nota').value
    }).then(function () {
      toast('Pedido actualizado');
      return cargar();
    }).catch(function (err) {
      toast('Error: ' + err.message);
      btn.disabled = false; btn.textContent = 'Guardar';
    });
  }

  // ---------- Login / eventos ----------
  function mostrarLogin(error) {
    $('app').hidden = true; $('login').hidden = false;
    $('loginError').textContent = error || '';
    $('clave').focus();
  }
  function mostrarApp() { $('login').hidden = true; $('app').hidden = false; }

  function iniciar() {
    if (!API) { document.body.innerHTML = '<p style="padding:40px">Falta configurar <code>urlDatos</code> en js/config.js</p>'; return; }

    // "Mostrar contraseña": deja ver lo escrito para revisar que esté bien
    $('verClave').addEventListener('change', function () {
      $('clave').type = this.checked ? 'text' : 'password';
    });
    $('formLogin').addEventListener('submit', function (ev) {
      ev.preventDefault();
      setClave($('clave').value, $('recordar').checked);
      $('verClave').checked = false; $('clave').type = 'password'; // al entrar se vuelve a ocultar
      $('btnEntrar').disabled = true; $('btnEntrar').textContent = 'Entrando…';
      mostrarApp();
      cargar().then(function () { $('btnEntrar').disabled = false; $('btnEntrar').textContent = 'Entrar'; $('clave').value = ''; });
    });
    $('btnSalir').addEventListener('click', function () { borrarClave(); mostrarLogin(); });
    $('btnActualizar').addEventListener('click', cargar);

    $('rangos').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      [].forEach.call(this.children, function (x) { x.classList.toggle('activo', x === b); });
      rango(b.getAttribute('data-rango')); cargar();
    });
    ['desde', 'hasta'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        [].forEach.call($('rangos').children, function (x) { x.classList.remove('activo'); });
        if ($('desde').value && $('hasta').value) cargar();
      });
    });
    $('filtroEstado').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      [].forEach.call(this.children, function (x) { x.classList.toggle('activo', x === b); });
      filtroEstado = b.getAttribute('data-estado'); if (datos) pintarPedidos();
    });
    $('pedidos').addEventListener('click', function (ev) {
      var b = ev.target.closest('.js-guardar'); if (b) guardarPedido(b.closest('.ped'));
    });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (datos) pintar(); }, 200); });

    rango('30');
    if (getClave()) { mostrarApp(); cargar(); } else mostrarLogin();
  }

  iniciar();
})();
