// Registra de forma ANÓNIMA lo que pasa en la web (visitas, búsquedas, carrito, pedidos)
// y lo envía a la Google Sheet (pestañas WEB_EVENTOS y WEB_PEDIDOS) para el panel de control.
// No guarda datos personales: solo un identificador al azar por navegador.
(function () {
  'use strict';

  var T = window.TIENDA || {};
  var API = T.urlDatos;
  var cola = [];
  var timer = null;

  function leer(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function escribir(store, k, v) { try { window[store].setItem(k, v); } catch (e) { /* nada */ } }
  function azar() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  // Las visitas de quien entra al panel no se cuentan.
  var esAdmin = leer('localStorage', 'usac_admin') === '1';
  var activo = !!API && !esAdmin && !/\/admin(\.html)?\/?$/.test(location.pathname);

  var visitante = leer('localStorage', 'usac_v');
  if (!visitante) { visitante = azar(); escribir('localStorage', 'usac_v', visitante); }

  // Sesión: se renueva tras 30 minutos sin actividad
  var ahora = Date.now();
  var sesion = leer('sessionStorage', 'usac_s');
  var ultima = parseInt(leer('localStorage', 'usac_s_t') || '0', 10);
  var nueva = !sesion || ahora - ultima > 30 * 60 * 1000;
  if (nueva) { sesion = azar(); escribir('sessionStorage', 'usac_s', sesion); }
  escribir('localStorage', 'usac_s_t', String(ahora));

  var dispositivo = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'Móvil'
    : /iPad|Tablet/i.test(navigator.userAgent) ? 'Tablet' : 'Escritorio';

  function origen() {
    var p = new URLSearchParams(location.search);
    if (p.get('utm_source')) return p.get('utm_source');
    var r = document.referrer;
    if (!r) return 'Directo';
    try {
      var h = new URL(r).hostname.replace(/^www\./, '');
      if (h === location.hostname.replace(/^www\./, '')) return 'Directo';
      if (/google\./.test(h)) return 'Google';
      if (/facebook|fb\./.test(h)) return 'Facebook';
      if (/instagram/.test(h)) return 'Instagram';
      if (/whatsapp|wa\.me/.test(h)) return 'WhatsApp';
      if (/mercadolibre/.test(h)) return 'Mercado Libre';
      return h;
    } catch (e) { return 'Otro'; }
  }

  function enviar(cuerpo, alSalir) {
    if (!activo) return;
    var data = JSON.stringify(cuerpo);
    // text/plain evita el "preflight" CORS de Google Apps Script
    if (alSalir && navigator.sendBeacon) {
      navigator.sendBeacon(API, new Blob([data], { type: 'text/plain;charset=utf-8' }));
      return;
    }
    fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: data })
      .catch(function () { /* sin conexión: se pierde el evento, no afecta al cliente */ });
  }

  function vaciar(alSalir) {
    clearTimeout(timer); timer = null;
    if (!cola.length) return;
    var lote = cola.splice(0, 50);
    enviar({ accion: 'eventos', eventos: lote }, alSalir);
    if (cola.length) vaciar(alSalir);
  }

  function evento(tipo, datos) {
    if (!activo) return;
    var ev = { tipo: tipo, visitante: visitante, sesion: sesion, dispositivo: dispositivo };
    for (var k in datos) if (datos[k] !== undefined && datos[k] !== null) ev[k] = datos[k];
    cola.push(ev);
    escribir('localStorage', 'usac_s_t', String(Date.now()));
    if (!timer) timer = setTimeout(vaciar, 4000);
  }

  function nuevoNumero() {
    var d = new Date();
    var dos = function (n) { return (n < 10 ? '0' : '') + n; };
    var letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 3; i++) s += letras.charAt(Math.floor(Math.random() * letras.length));
    return 'P' + String(d.getFullYear()).slice(2) + dos(d.getMonth() + 1) + dos(d.getDate()) + '-' + s;
  }

  function pedido(p) {
    vaciar();
    p.visitante = visitante; p.sesion = sesion;
    enviar({ accion: 'pedido', pedido: p });
  }

  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') vaciar(true); });
  window.addEventListener('pagehide', function () { vaciar(true); });

  if (nueva) evento('visita', { origen: origen() });

  window.Seguimiento = { evento: evento, pedido: pedido, nuevoNumero: nuevoNumero, activo: activo };
})();
