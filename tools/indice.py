#!/usr/bin/env python3
"""Escribe el README.md de cada carpeta lugares/<id>/ y el índice lugares/README.md, ordenado por certeza.
Uso: python3 tools/indice.py <carpeta del repositorio urbex-radar-datos>"""
import json, sys, pathlib

GRADO = {'intacto': 'Intacto', 'casi': 'Casi intacto', 'dudoso': 'Dudoso', 'vaciado': 'Vaciado', 'descartado': 'Descartado'}
PAIS = {'FR': 'Francia', 'PT': 'Portugal'}
def etiqueta(c):
    if c is None: return 'Sin porcentaje'
    return 'Confirmada' if c >= 86 else 'Edificio probable' if c >= 61 else 'Zona o pocos candidatos' if c >= 36 else 'Región' if c >= 16 else 'Solo pistas'
def barra(c): return '' if c is None else '█' * round(c / 10) + '░' * (10 - round(c / 10))

raiz = pathlib.Path(sys.argv[1]); dl = raiz / 'lugares'; filas = []
for f in sorted(dl.glob('*/ficha.json')):
    l = json.loads(f.read_text()); u = l.get('ubicacion') or {}; c = u.get('certeza'); c = round(c) if isinstance(c, (int, float)) and 1 <= c <= 100 else None
    pr = {p['id']: p for p in l.get('pruebas', [])}
    ref = lambda i: f" ([prueba]({pr[i]['url']}))" if i in pr and pr[i].get('url') else ''
    md = [f"# {l['nombre']}", '', f"**Ubicación: {c if c is not None else '—'} %** · {etiqueta(c)} · {', '.join(x for x in [l.get('zona'), PAIS.get(l.get('pais'), '')] if x)}", '',
          f"Interior: {GRADO.get(l.get('grado'), 'sin valorar')} · Última prueba: {(l.get('vigencia') or {}).get('fecha', 'sin fecha')}", '', l.get('resumen', ''), '']
    if u.get('posibles'): md += ['## Posibles ubicaciones', ''] + [f"- **{round(p['certeza'])} %** {p['texto']}" + (f" ([ver]({p['enlace']}))" if p.get('enlace') else '') + ref(p.get('prueba')) if isinstance(p.get('certeza'), (int, float)) else f"- {p['texto']}" for p in u['posibles']] + ['']
    if u.get('pistas'): md += ['## Pistas', ''] + [f"- {'A favor' if p.get('a_favor', True) else 'En contra'}: {p['texto']}{ref(p.get('prueba'))}" for p in u['pistas']] + ['']
    if l.get('textos'): md += ['## Textos encontrados', ''] + [f"- «{t['texto']}»" + (f" — {t['donde']}" if t.get('donde') else '') + ref(t.get('prueba')) for t in l['textos']] + ['']
    if l.get('dudas'): md += ['## Dudas', ''] + [f"- {d}" for d in l['dudas']] + ['']
    if l.get('fotos'): md += [f"## Capturas ({len(l['fotos'])})", ''] + [f"![{x.get('pie', '')}]({pathlib.PurePosixPath(x['archivo']).name})  \n*{' · '.join(y for y in [x.get('tipo'), x.get('pie')] if y)}*" for x in l['fotos']] + ['']
    if pr: md += ['## Pruebas y enlaces', ''] + [f"- [{p.get('titulo') or p.get('url')}]({p['url']})" + (f" — {p.get('autor')}" if p.get('autor') else '') + (f", {p.get('fecha')}" if p.get('fecha') else '') for p in pr.values() if p.get('url')] + ['']
    (f.parent / 'README.md').write_text('\n'.join(md))
    filas.append((c if c is not None else -1, l, f.parent.name, c))
filas.sort(key=lambda x: (-x[0], x[1]['nombre']))
ind = ['# Índice de lugares sospechosos', '', 'Ordenados por lo seguro que está Claude de la ubicación (1–100 %). Toca un nombre para abrir su carpeta.', '',
       '| % | | Lugar | Zona | Interior | Capturas |', '| --: | --- | --- | --- | --- | --: |']
ind += [f"| {c if c is not None else '—'} | {barra(c)} | [{l['nombre']}]({d}/) | {', '.join(x for x in [l.get('zona'), PAIS.get(l.get('pais'), '')] if x)} | {GRADO.get(l.get('grado'), '')} | {len(l.get('fotos', []))} |" for _, l, d, c in filas]
(dl / 'README.md').write_text('\n'.join(ind) + '\n')
print(len(filas), 'lugares en el índice')
