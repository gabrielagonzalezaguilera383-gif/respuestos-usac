// Página de un repuesto (/repuesto/.../): vehículo, ícono, carrito y WhatsApp.
// El carrito es el mismo de la tienda (localStorage 'usac_carro').
(function () {
  'use strict';
  var T = window.TIENDA, $ = function (id) { return document.getElementById(id); };
  var p = JSON.parse($('datosProducto').textContent);

  function waUrl(texto) { return 'https://wa.me/' + T.whatsapp + '?text=' + encodeURIComponent(texto); }
  function seguir(tipo, datos) { if (window.Seguimiento) window.Seguimiento.evento(tipo, datos); }
  function leerCarro() { try { return JSON.parse(localStorage.getItem('usac_carro')) || []; } catch (e) { return []; } }
  function contar() {
    var n = leerCarro().reduce(function (s, x) { return s + x.cant; }, 0);
    Array.prototype.forEach.call(document.querySelectorAll('.js-carro-n'), function (el) {
      el.textContent = n; el.classList.toggle('btn-carro__n--ver', n > 0);
    });
  }
  function toast(msg) {
    var t = $('toast'); t.innerHTML = msg; t.classList.add('toast--ver');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('toast--ver'); }, 3500);
  }

  // Vehículo (marca, modelo, años) leído del título, igual que en la tienda
  var v = window.Vehiculos.detectar(p.titulo);
  var auto = [v.marca, v.modelos.join(' / ')].filter(Boolean).join(' ');
  var anios = v.desde ? (v.desde === v.hasta ? v.desde : v.desde + '–' + v.hasta) : '';
  if (auto || anios) $('fichaAuto').innerHTML = auto + (anios ? ' <b>' + anios + '</b>' : '');
  else $('fichaAuto').remove();

  $('fichaMedia').insertAdjacentHTML('afterbegin', window.Iconos.categoria(p.categoria));

  $('fichaWa').href = waUrl('Hola ' + T.nombre + ', me interesa: ' + p.nombre + (p.oem ? ' (OEM ' + p.oem + ')' : '') + '\n' + location.href);
  $('fichaWa').addEventListener('click', function () { seguir('consulta_wa', { producto: p.nombre, categoria: p.categoria }); });

  var boton = $('fichaAgregar');
  if (boton) boton.addEventListener('click', function () {
    var carro = leerCarro();
    var item = carro.filter(function (x) { return x.id === p.id; })[0];
    if (item) item.cant++;
    else carro.push({ id: p.id, nombre: p.nombre, oem: p.oem, marca: p.marca, precio: p.precio, categoria: p.categoria, cant: 1 });
    try { localStorage.setItem('usac_carro', JSON.stringify(carro)); } catch (e) { /* nada */ }
    contar();
    seguir('agregar', { producto_id: p.id, producto: p.nombre, categoria: p.categoria, valor: p.precio, cantidad: 1 });
    toast('Agregado al carrito · <a href="/#carro">Ver carrito</a>');
  });

  contar();
  window.addEventListener('storage', contar); // si agrega desde otra pestaña
})();
