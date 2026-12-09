// Detecta marca, modelo y años del vehículo a partir del título del producto.
// Ej: "PRENSA EMBRAGUE TOYOTA HILUX 2.5 3.0 2002-2011" → Toyota / Hilux / 2002–2011
// Para agregar un modelo nuevo, súmalo a MODELOS: 'TEXTO EN EL TÍTULO': ['Marca', 'Modelo'].
(function () {
  var MODELOS = {
    // Toyota
    'HILUX': ['Toyota', 'Hilux'], 'HAILUX': ['Toyota', 'Hilux'],
    'YARIS SPORT': ['Toyota', 'Yaris Sport'], 'YARIS': ['Toyota', 'Yaris'],
    'COROLLA': ['Toyota', 'Corolla'], 'TERCEL': ['Toyota', 'Tercel'],
    'RAV4': ['Toyota', 'RAV4'], 'RAV 4': ['Toyota', 'RAV4'], 'RAV': ['Toyota', 'RAV4'],
    'AYGO': ['Toyota', 'Aygo'], 'HIACE': ['Toyota', 'Hiace'], 'AURIS': ['Toyota', 'Auris'],
    'TUNDRA': ['Toyota', 'Tundra'], '4RUNNER': ['Toyota', '4Runner'], 'RUNNER': ['Toyota', '4Runner'],
    'LAND CRUISER': ['Toyota', 'Land Cruiser'], 'PRADO': ['Toyota', 'Land Cruiser Prado'],
    'RAIZE': ['Toyota', 'Raize'], 'DYNA': ['Toyota', 'Dyna'], 'FORTUNER': ['Toyota', 'Fortuner'],
    'RUSH': ['Toyota', 'Rush'], 'AVENSIS': ['Toyota', 'Avensis'], 'CAMRY': ['Toyota', 'Camry'],
    'PRIUS': ['Toyota', 'Prius'], 'ETIOS': ['Toyota', 'Etios'], 'TACOMA': ['Toyota', 'Tacoma'],
    'COASTER': ['Toyota', 'Coaster'], 'STARLET': ['Toyota', 'Starlet'], 'YARIS CROSS': ['Toyota', 'Yaris Cross'],
    'C-HR': ['Toyota', 'C-HR'], 'CHR': ['Toyota', 'C-HR'],
    // Daihatsu
    'TERIOS': ['Daihatsu', 'Terios'],
    // Dodge / Jeep / Chrysler
    'DAKOTA': ['Dodge', 'Dakota'], 'DURANGO': ['Dodge', 'Durango'], 'RAM': ['Dodge', 'Ram'],
    'NITRO': ['Dodge', 'Nitro'],
    'GRAN CHEROKEE': ['Jeep', 'Grand Cherokee'], 'GRAND CHEROKEE': ['Jeep', 'Grand Cherokee'],
    'CHEROKEE': ['Jeep', 'Cherokee'], 'LIBERTY': ['Jeep', 'Liberty'],
    'COMANDER': ['Jeep', 'Commander'], 'COMMANDER': ['Jeep', 'Commander'],
    'WRANGLER': ['Jeep', 'Wrangler'], 'GLADIATOR': ['Jeep', 'Gladiator'],
    'AVENGER': ['Dodge', 'Avenger'], 'CHARGER': ['Dodge', 'Charger'], 'CHALLENGER': ['Dodge', 'Challenger'],
    'JOURNEY': ['Dodge', 'Journey'],
    'PACIFICA': ['Chrysler', 'Pacifica'], 'GRAND CARAVAN': ['Chrysler', 'Grand Caravan'],
    'CHRYSLER 200': ['Chrysler', '200'], 'CHRYSLER 300': ['Chrysler', '300'],
    // Toyota (otros)
    'URBAN CRUISER': ['Toyota', 'Urban Cruiser'], 'URBAN CRUSE': ['Toyota', 'Urban Cruiser'], 'URBAN': ['Toyota', 'Urban Cruiser'],
    // Ford
    'F150': ['Ford', 'F-150'], 'F-150': ['Ford', 'F-150'], 'EXPEDITION': ['Ford', 'Expedition'],
    'RANGER': ['Ford', 'Ranger'], 'TERRITORY': ['Ford', 'Territory'], 'EXPLORER': ['Ford', 'Explorer'],
    'EXPLORE': ['Ford', 'Explorer'], 'ESCAPE': ['Ford', 'Escape'], 'ECOSPORT': ['Ford', 'EcoSport'],
    // Chevrolet
    'S10': ['Chevrolet', 'S10'], 'S-10': ['Chevrolet', 'S10'],
    // Mazda
    'MAZDA 3': ['Mazda', 'Mazda 3'], 'MAZDA 5': ['Mazda', 'Mazda 5']
  };

  var MARCAS = ['TOYOTA', 'DAIHATSU', 'DODGE', 'JEEP', 'CHRYSLER', 'NISSAN', 'CHEVROLET', 'HYUNDAI',
    'KIA', 'SUZUKI', 'MITSUBISHI', 'MAZDA', 'FORD', 'HONDA', 'SUBARU', 'PEUGEOT', 'RENAULT', 'VOLKSWAGEN'];

  // Modelos más largos primero, para que "YARIS SPORT" gane sobre "YARIS".
  var claves = Object.keys(MODELOS).sort(function (a, b) { return b.length - a.length; });

  function normalizar(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ');
  }
  function capital(s) { return s.charAt(0) + s.slice(1).toLowerCase(); }

  function anio(txt) {
    var n = parseInt(txt, 10);
    if (txt.length === 5 && /^20/.test(txt)) n = parseInt('20' + txt.slice(-2), 10); // "20012" → 2012
    if (txt.length <= 2) n = n > 40 ? 1900 + n : 2000 + n;                          // "98" → 1998, "05" → 2005
    return n >= 1950 && n <= 2035 ? n : null;
  }

  function detectar(titulo) {
    // "YARIS1.3" → "YARIS 1.3" (modelo pegado a la cilindrada)
    var limpio = normalizar(titulo).replace(/([A-Z])(\d[.,]\d)/g, '$1 $2');
    var t = ' ' + limpio.replace(/[^A-Z0-9\- ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    var marca = '', modelos = [];

    // Busca todos los modelos del título (ej. "Tercel Corolla"), los más largos primero.
    for (var i = 0; i < claves.length; i++) {
      var pos = t.indexOf(' ' + claves[i] + ' ');
      if (pos === -1) continue;
      var mod = MODELOS[claves[i]];
      if (!marca) marca = mod[0];
      if (mod[0] === marca && modelos.indexOf(mod[1]) === -1) modelos.push(mod[1]);
      // borra el texto encontrado para que "YARIS SPORT" no cuente también como "YARIS"
      t = t.slice(0, pos) + ' ' + t.slice(pos + claves[i].length + 1);
    }
    if (!marca) {
      for (var j = 0; j < MARCAS.length; j++) {
        if (t.indexOf(' ' + MARCAS[j] + ' ') !== -1) { marca = capital(MARCAS[j]); break; }
      }
    }

    var desde = null, hasta = null;
    // Rangos: "2005-2016", "05-15", "13/15", "2016 2024"; o un solo año: "1993"
    var m = limpio.match(/(?:^|[^\d.,\/])(\d{2}|\d{4,5})\s*[-\/]\s*(\d{2}|\d{4,5})(?![\d.,\/])/) ||
            limpio.match(/(?:^|[^\d.,])((?:19|20)\d{2})\s+((?:19|20)\d{2})(?![\d.,])/);
    if (m) { desde = anio(m[1]); hasta = anio(m[2]); }
    if (!desde) {
      var u = limpio.match(/(?:^|[^\d.,])((?:19|20)\d{2})(?![\d.,])/);
      if (u) desde = anio(u[1]);
    }
    if (desde && !hasta) hasta = desde;
    if (desde && hasta && desde > hasta) { var x = desde; desde = hasta; hasta = x; }

    return { marca: marca, modelos: modelos, desde: desde, hasta: hasta };
  }

  window.Vehiculos = { detectar: detectar, normalizar: normalizar };
})();
