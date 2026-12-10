// Íconos por categoría (imagen genérica mientras el producto no tenga foto).
// Lo usan la tienda (app.js) y las páginas de cada repuesto.
(function () {
  'use strict';
  var V = window.Vehiculos;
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
  function categoria(cat) {
    var c = V.normalizar(cat);
    var k = /RADIADOR/.test(c) ? 'radiador' : /PISTON/.test(c) ? 'piston' : /POLEA/.test(c) ? 'polea'
      : /PERNO/.test(c) ? 'perno' : /OPTICO|FOCO/.test(c) ? 'optico' : /FRENO|DISCO/.test(c) ? 'freno'
      : /MAZA/.test(c) ? 'maza' : /DISTRIBUCION/.test(c) ? 'distribucion' : /EMPAQUETADURA/.test(c) ? 'empaquetadura'
      : /MASCARA/.test(c) ? 'mascara' : /BANCADA|METAL/.test(c) ? 'metal' : /RETEN/.test(c) ? 'reten'
      : /EMBRAGUE|PRENSA|RODAMIENTO/.test(c) ? 'embrague' : 'generico';
    return '<svg viewBox="0 0 80 72" class="icono" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + ICONOS[k] + '</g></svg>';
  }

  window.Iconos = { categoria: categoria };
})();
