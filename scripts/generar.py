"""Genera la web publicable en dist/:
  - copia la tienda (index.html, admin.html, css, js, data)
  - crea una página por repuesto en /repuesto/<nombre-del-repuesto>/
  - crea sitemap.xml y robots.txt para Google
  - crea data/paginas.json para que el catálogo enlace cada tarjeta a su página

Netlify lo ejecuta en cada publicación (ver netlify.toml). Para probarlo en el computador:
    python scripts/generar.py
Solo usa la biblioteca estándar de Python. Lee el catálogo público del Apps Script
(el mismo que ve la tienda: sin costos, SKU ni links de Mercado Libre).
"""
import html
import json
import os
import re
import shutil
import sys
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(RAIZ, 'dist')
SITIO = (os.environ.get('URL') or 'https://repuestos-usac.netlify.app').rstrip('/')
COPIAR = ['index.html', 'admin.html', 'css', 'js', 'data']
VERSION_CSS = '9'  # súbelo junto con el ?v= de index.html cuando cambies estilos.css


def leer_config():
    txt = open(os.path.join(RAIZ, 'js', 'config.js'), encoding='utf-8').read()
    def valor(clave):
        m = re.search(clave + r"\s*:\s*'([^']*)'", txt)
        return m.group(1) if m else ''
    return {'url': valor('urlDatos'), 'nombre': valor('nombre') or 'REPUESTOS USAC', 'whatsapp': valor('whatsapp')}


def descargar(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'repuestos-usac-build'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode('utf-8'))


# ---------- Textos ----------
def bonito(t):
    """'RADIADOR TOYOTA YARIS' → 'Radiador Toyota Yaris' (igual que en app.js)."""
    t = re.sub(r'(^|[\s\-/])([a-záéíóúñ])', lambda m: m.group(1) + m.group(2).upper(), t.lower())
    return re.sub(r'\bRav4\b', 'RAV4', t)


def sin_tildes(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')


def slug(t):
    s = re.sub(r'[^a-z0-9]+', '-', sin_tildes(t).lower()).strip('-')
    return s[:90].rstrip('-') or 'repuesto'


def clp(n):
    return '$' + f'{int(n):,}'.replace(',', '.')


def e(t):
    return html.escape(str(t or ''), quote=True)


def clave(p):
    """Une un producto del catálogo en vivo con su página (no depende del número de fila)."""
    return (p.get('titulo') or '').strip() + '|' + (p.get('oem') or '').strip()


# ---------- Página de un repuesto ----------
def pagina(p, url, relacionados, cfg, ahora):
    nombre = bonito(p['titulo'].strip())
    precio = p.get('precio') or 0
    oem, marca, origen, cat = (p.get(k) or '' for k in ('oem', 'marca', 'origen', 'categoria'))
    titulo_seo = f"{nombre}{' · OEM ' + oem if oem else ''} | {cfg['nombre']}"
    partes = [nombre + '.']
    if oem: partes.append(f'Código OEM {oem}.')
    if marca: partes.append(f'Marca {marca}.')
    partes.append(f'Precio {clp(precio)}, IVA incluido.' if precio else 'Consulta el precio por WhatsApp.')
    partes.append('Despacho a todo Chile.')
    descripcion = ' '.join(partes)[:160]

    datos = [('OEM', oem), ('Marca', marca), ('Origen', origen if origen != marca else ''), ('Categoría', cat)]
    filas = ''.join(f'<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>' for k, v in datos if v)

    ld_producto = {'@context': 'https://schema.org', '@type': 'Product', 'name': nombre, 'description': descripcion,
                   'category': cat, 'url': url}
    if oem: ld_producto['mpn'] = oem
    if marca: ld_producto['brand'] = {'@type': 'Brand', 'name': marca}
    if precio:
        ld_producto['offers'] = {'@type': 'Offer', 'price': str(int(precio)), 'priceCurrency': 'CLP', 'url': url,
                                 'itemCondition': 'https://schema.org/NewCondition',
                                 'seller': {'@type': 'Organization', 'name': cfg['nombre']}}
    ld_migas = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Inicio', 'item': SITIO + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': cat, 'item': SITIO + '/?cat=' + urllib.parse.quote(cat)},
        {'@type': 'ListItem', 'position': 3, 'name': nombre, 'item': url}]}
    # datos para js/ficha.js (agregar al carrito, WhatsApp, vehículo)
    datos_js = {'id': p['id'], 'titulo': p['titulo'], 'nombre': nombre, 'categoria': cat, 'oem': oem,
                'marca': marca, 'precio': precio}

    def js(o):  # JSON seguro dentro de <script>
        return json.dumps(o, ensure_ascii=False).replace('</', '<\\/')

    rel = ''.join(
        f'<a class="rel" href="{e(r["url"])}"><span class="rel__cat">{e(r["categoria"])}</span>'
        f'<strong>{e(r["nombre"])}</strong><b>{e(clp(r["precio"]) if r["precio"] else "Consultar precio")}</b></a>'
        for r in relacionados)

    boton = ('<button class="btn btn--rojo" id="fichaAgregar" type="button">+ Agregar al carrito</button>'
             if precio else '')
    precio_html = (f'<p class="ficha__precio">{e(clp(precio))}</p><p class="ficha__nota">IVA incluido · stock y despacho se confirman por WhatsApp</p>'
                   if precio else '<p class="ficha__precio ficha__precio--consultar">Consultar precio</p><p class="ficha__nota">Escríbenos y te cotizamos al tiro</p>')

    return f'''<!DOCTYPE html>
<html lang="es-CL">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{e(titulo_seo)}</title>
  <meta name="description" content="{e(descripcion)}">
  <link rel="canonical" href="{e(url)}">
  <meta property="og:type" content="product">
  <meta property="og:title" content="{e(nombre)}">
  <meta property="og:description" content="{e(descripcion)}">
  <meta property="og:url" content="{e(url)}">
  <meta property="og:site_name" content="{e(cfg['nombre'])}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/estilos.css?v={VERSION_CSS}">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23d71920'/%3E%3Ctext x='16' y='22' font-family='Arial' font-weight='900' font-size='15' fill='white' text-anchor='middle'%3EU%3C/text%3E%3C/svg%3E">
  <script type="application/ld+json">{js(ld_producto)}</script>
  <script type="application/ld+json">{js(ld_migas)}</script>
</head>
<body class="pag-ficha">
  <header class="header header--ficha">
    <div class="contenedor header__in">
      <a href="/" class="logo" aria-label="{e(cfg['nombre'])}, inicio"><span class="logo__marca">REPUESTOS</span><span class="logo__usac">USAC</span></a>
      <form class="buscador-top" role="search" action="/" method="get">
        <input type="search" name="q" placeholder="Buscar repuesto, modelo u OEM" aria-label="Buscar repuesto, modelo o código OEM" enterkeyhint="search">
        <button type="submit" aria-label="Buscar"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z"/></svg></button>
      </form>
      <a class="btn-carro btn-carro--ficha js-btn-carro" href="/#carro" aria-label="Ver carrito">
        <svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5.2 4l.6 3H21l-2 8H7.3L4.4 2H1v2h2.2z"/></svg>
        <span class="btn-carro__txt">Carrito</span><span class="btn-carro__n js-carro-n">0</span>
      </a>
    </div>
  </header>

  <main class="contenedor ficha">
    <nav class="migas" aria-label="Estás en">
      <a href="/">Inicio</a><span aria-hidden="true">›</span><a href="/?cat={e(urllib.parse.quote(cat))}">{e(cat)}</a><span aria-hidden="true">›</span><span aria-current="page">{e(nombre)}</span>
    </nav>

    <article class="ficha__grid">
      <div class="ficha__media" id="fichaMedia" data-categoria="{e(cat)}"><span class="card__cat">{e(cat)}</span></div>
      <div class="ficha__info">
        <p class="card__auto" id="fichaAuto"></p>
        <h1 class="ficha__titulo">{e(nombre)}</h1>
        <dl class="ficha__datos">{filas}</dl>
        {precio_html}
        <div class="ficha__acciones">
          {boton}
          <a class="btn btn--wa" id="fichaWa" href="#" target="_blank" rel="noopener">Consultar por WhatsApp</a>
        </div>
        <ul class="ficha__plus">
          <li>Despacho a todo Chile por courier</li>
          <li>Compara con el código OEM de tu repuesto original</li>
          <li>Te asesoramos por WhatsApp antes de comprar</li>
        </ul>
      </div>
    </article>

    {f'<section class="ficha__rel"><h2 class="titulo-seccion">También en {e(cat)}</h2><div class="rel-grid">{rel}</div></section>' if rel else ''}
  </main>

  <footer class="footer">
    <div class="footer__copy"><div class="contenedor">© {ahora.year} {e(cfg['nombre'])}. Precios en pesos chilenos, IVA incluido. Sujetos a confirmación de stock. <a href="/">Ver todo el catálogo</a></div></div>
  </footer>

  <div class="toast" id="toast" role="status"></div>
  <script type="application/json" id="datosProducto">{js(datos_js)}</script>
  <script src="/js/config.js?v=3"></script>
  <script src="/js/seguimiento.js?v=4"></script>
  <script src="/js/vehiculos.js?v=3"></script>
  <script src="/js/iconos.js?v=1"></script>
  <script src="/js/ficha.js?v=1"></script>
</body>
</html>
'''


def main():
    cfg = leer_config()
    if not cfg['url']:
        sys.exit('Falta urlDatos en js/config.js')
    data = descargar(cfg['url'])
    productos = [p for p in data.get('productos', []) if (p.get('titulo') or '').strip()]
    if len(productos) < 10:  # protección: si la Sheet viene vacía por error, no publica una web sin productos
        sys.exit(f'El catálogo trae solo {len(productos)} productos; se cancela para no borrar las páginas publicadas.')
    ahora = datetime.now(timezone.utc)

    # Copia la tienda
    shutil.rmtree(DIST, ignore_errors=True)
    os.makedirs(DIST)
    for item in COPIAR:
        origen = os.path.join(RAIZ, item)
        destino = os.path.join(DIST, item)
        (shutil.copytree if os.path.isdir(origen) else shutil.copy2)(origen, destino)

    # Direcciones únicas por repuesto: nombre + OEM (si no está ya en el nombre)
    usados, fichas = set(), []
    for p in productos:
        base = p['titulo'].strip()
        oem = (p.get('oem') or '').strip()
        if oem and slug(oem) not in slug(base):
            base += ' ' + oem
        s, n = slug(base), 2
        while s in usados:
            s = f'{slug(base)}-{n}'; n += 1
        usados.add(s)
        fichas.append({'p': p, 'slug': s, 'url': f'{SITIO}/repuesto/{s}/', 'ruta': f'/repuesto/{s}/',
                       'nombre': bonito(p['titulo'].strip()), 'categoria': p.get('categoria') or '',
                       'precio': p.get('precio') or 0})

    # Páginas
    por_cat = {}
    for f in fichas:
        por_cat.setdefault(f['categoria'], []).append(f)
    for f in fichas:
        hermanos = por_cat[f['categoria']]
        i = hermanos.index(f)
        rel = [h for h in hermanos[i + 1:] + hermanos[:i] if h is not f][:6]  # los que siguen en la misma categoría
        carpeta = os.path.join(DIST, 'repuesto', f['slug'])
        os.makedirs(carpeta, exist_ok=True)
        with open(os.path.join(carpeta, 'index.html'), 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(pagina(f['p'], f['url'], [{**h, 'url': h['ruta']} for h in rel], cfg, ahora))

    # Enlaces para el catálogo de la tienda
    with open(os.path.join(DIST, 'data', 'paginas.json'), 'w', encoding='utf-8') as fh:
        json.dump({clave(f['p']): f['ruta'] for f in fichas}, fh, ensure_ascii=False, separators=(',', ':'))

    # sitemap.xml
    fecha = (data.get('actualizado') or ahora.isoformat())[:10]
    urls = [f'  <url><loc>{SITIO}/</loc><lastmod>{fecha}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>']
    urls += [f'  <url><loc>{e(f["url"])}</loc><lastmod>{fecha}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'
             for f in fichas]
    with open(os.path.join(DIST, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                 + '\n'.join(urls) + '\n</urlset>\n')

    # robots.txt
    with open(os.path.join(DIST, 'robots.txt'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(f'User-agent: *\nDisallow: /admin.html\nDisallow: /admin\n\nSitemap: {SITIO}/sitemap.xml\n')

    print(f'Listo: {len(fichas)} páginas de repuestos, sitemap.xml y robots.txt en dist/ (sitio {SITIO})')


if __name__ == '__main__':
    main()
