#!/usr/bin/env python3
"""Coincidencias entre casas: ¿estas fotos de personas distintas son la misma casa?
Lee las fotos de lugares/<id>/, entrada/<código>/ (lo que trae el escaneo) y material/<envío>/ (lo que manda Rafa),
y escribe en ia/: huellas.npz (caché), etiquetas.json (qué se ve en cada foto), pares.json (comparaciones hechas)
y coincidencias.json (parejas de grupos que parecen la misma casa). Umbrales en ia/umbrales.json (salen de calibra.py).
Uso: python3 huellas.py <carpeta de urbex-radar-datos>"""
import json, sys, time, pathlib, datetime
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from comun import Motor, abre, sha

R = pathlib.Path(sys.argv[1]); IA = R / 'ia'; IA.mkdir(exist_ok=True)
U = {'sim_min': 0.10, 'sim_alta': 0.70, 'firmes': 25, 'firmes_revisar': 15, 'por_foto': 8}   # medidos con calibra.py el 24-dic-2026
if (IA / 'umbrales.json').exists(): U.update(json.loads((IA / 'umbrales.json').read_text()))
carga = lambda n, d: json.loads((IA / n).read_text()) if (IA / n).exists() else d

def grupo(p):
    a = p.relative_to(R).parts
    return {'lugares': 'lugar', 'entrada': 'entrada', 'material': 'envio'}[a[0]] + ':' + a[1]
fotos = sorted(p for d in ['lugares', 'entrada', 'material'] for p in (R / d).glob('*/*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'))
print(len(fotos), 'fotos'); t0 = time.time()

viejo = dict(np.load(IA / 'huellas.npz', allow_pickle=True)) if (IA / 'huellas.npz').exists() else {}
cache = {s: e for s, e in zip(viejo.get('shas', []), viejo.get('emb', []))}
etiq = carga('etiquetas.json', {}); pares = carga('pares.json', {})
shas = {str(p.relative_to(R)): sha(p) for p in fotos}
nuevas = [p for p in fotos if shas[str(p.relative_to(R))] not in cache]
m = Motor(etiquetas=True, puntos=True)
for p in nuevas:
    im = abre(p); r = str(p.relative_to(R)); cache[shas[r]] = m.huella(im); etiq[r] = {'sha': shas[r], **m.etiquetas(im)}
etiq = {k: v for k, v in etiq.items() if k in shas}
print(len(nuevas), 'huellas nuevas en', round(time.time() - t0), 's')

rutas = [str(p.relative_to(R)) for p in fotos]; G = [grupo(p) for p in fotos]
H = np.stack([cache[shas[r]] for r in rutas]) if rutas else np.zeros((0, 1536), np.float32); S = H @ H.T
hechos = 0
for i, r in enumerate(rutas):
    otros = [j for j in np.argsort(-S[i]) if G[j] != G[i] and S[i, j] >= U['sim_min']][:U['por_foto']]
    for j in otros:
        k = '|'.join(sorted([shas[r], shas[rutas[j]]]))
        if k in pares: continue
        pares[k] = {'sim': round(float(S[i, j]), 4), **m.puntos(R / r, R / rutas[j])}; hechos += 1
print(hechos, 'comparaciones punto por punto nuevas;', round(time.time() - t0), 's')

# De parejas de fotos a parejas de casas
mejor = {}
for i, j in ((i, j) for i in range(len(rutas)) for j in range(i + 1, len(rutas)) if G[i] != G[j]):
    k = '|'.join(sorted([shas[rutas[i]], shas[rutas[j]]])); s = float(S[i, j]); f = pares.get(k, {}).get('firmes', 0)
    if f < U['firmes_revisar'] and s < U['sim_alta']: continue
    g = tuple(sorted([G[i], G[j]])); b = mejor.setdefault(g, {'firmes': 0, 'sim': 0, 'fotos_firmes': 0, 'foto_a': '', 'foto_b': ''})
    if f >= U['firmes']: b['fotos_firmes'] += 1
    if (f, s) > (b['firmes'], b['sim']): b.update(firmes=f, sim=round(s, 4), foto_a=rutas[i] if G[i] == g[0] else rutas[j], foto_b=rutas[j] if G[i] == g[0] else rutas[i])
hoy = datetime.date.today().isoformat(); antes = {(c['grupo_a'], c['grupo_b']): c.get('desde', hoy) for c in carga('coincidencias.json', [])}
coin = [{'grupo_a': a, 'grupo_b': b, 'veredicto': 'misma_habitacion' if v['firmes'] >= U['firmes'] else 'muy_parecida', **v, 'desde': antes.get((a, b), hoy)}
        for (a, b), v in mejor.items()]
coin.sort(key=lambda c: (c['veredicto'] != 'misma_habitacion', -c['firmes'], -c['sim']))
np.savez_compressed(IA / 'huellas.npz', shas=np.array(list(cache)), emb=np.stack(list(cache.values())) if cache else np.zeros((0, 1536), np.float32))
for n, d in [('etiquetas.json', etiq), ('pares.json', pares), ('coincidencias.json', coin)]: (IA / n).write_text(json.dumps(d, ensure_ascii=False, indent=1))
print(len(coin), 'parejas de grupos que parecen la misma casa'); [print(' ', c['veredicto'], c['grupo_a'], '↔', c['grupo_b'], c['firmes'], c['sim']) for c in coin[:20]]
