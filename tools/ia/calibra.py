#!/usr/bin/env python3
"""Mide la IA con fotos reales de Wikimedia Commons: la misma sala hecha por fotógrafos distintos (debe coincidir)
frente a salas distintas, también del mismo palacio (no debe). Escribe calibracion.md y calibracion.json en la carpeta de salida.
Uso: python3 calibra.py <carpeta de salida>"""
import json, random, sys, time, pathlib, itertools, urllib.request, urllib.parse
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from comun import Motor

SAL = pathlib.Path(sys.argv[1]); FOT = SAL / 'fotos'; FOT.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'UrbexRadarCalibracion/1.0 (https://github.com/rafaelrr1981/urbex-radar; uso personal)'}
# Grupos de búsqueda: cada término es un edificio; sus categorías de Commons (salas o partes) son «la misma casa».
# Mezcla palacios portugueses y franceses con sitios abandonados que han fotografiado muchas personas distintas.
BUSQUEDAS = ['Palácio Nacional de Sintra', 'Palácio Nacional de Queluz', 'Palácio Nacional de Mafra', 'Biblioteca Joanina', 'Livraria Lello',
             'Real Gabinete Português de Leitura', 'Palácio da Bolsa', 'Galerie des Glaces', 'Palais Garnier interior', 'Château de Chantilly interior',
             'Azure swimming pool Pripyat', 'Buzludzha', 'Beelitz-Heilstätten', 'Château de Noisy', 'Hotel Belvedere Furka', 'Grabowsee sanatorium']
POR_SALA = 6

def api(params):
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'})
    for n in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40))
        except Exception as e: time.sleep(2 + 3 * n); err = e
    raise err

def categorias(termino):
    d = api({'action': 'query', 'list': 'search', 'srsearch': termino, 'srnamespace': 14, 'srlimit': 12})
    return [x['title'].split(':', 1)[1] for x in (d.get('query') or {}).get('search', [])]

fotos, usadas = [], set()
for grupo, termino in enumerate(BUSQUEDAS):
    salas_g = 0
    for sala in categorias(termino):
        if sala in usadas or salas_g >= 3: continue
        d = api({'action': 'query', 'generator': 'categorymembers', 'gcmtitle': 'Category:' + sala, 'gcmtype': 'file', 'gcmlimit': 60,
                 'prop': 'imageinfo', 'iiprop': 'url|user|mime', 'iiurlwidth': 1024})
        pages = [p for p in (d.get('query') or {}).get('pages', {}).values() if p.get('imageinfo') and p['imageinfo'][0].get('mime') == 'image/jpeg']
        por_autor = {}
        for p in pages: por_autor.setdefault(p['imageinfo'][0]['user'], []).append(p)
        if len(pages) < 6 or len(por_autor) < 3: continue
        usadas.add(sala); salas_g += 1
        elegidas = []   # repartidas entre autores
        for r in itertools.count():
            for a in list(por_autor):
                if len(elegidas) < POR_SALA and r < len(por_autor[a]): elegidas.append(por_autor[a][r])
            if len(elegidas) >= POR_SALA or r > 20: break
        for p in elegidas:
            f = FOT / f"{len(fotos):03d}.jpg"
            try: f.write_bytes(urllib.request.urlopen(urllib.request.Request(p['imageinfo'][0]['thumburl'], headers=UA), timeout=60).read())
            except Exception as e: print('no bajó', p['title'], e); continue
            fotos.append({'ruta': str(f), 'sala': sala, 'grupo': grupo, 'autor': p['imageinfo'][0]['user'], 'titulo': p['title']}); time.sleep(.3)
        print('sala', sala, '·', len(elegidas), 'fotos de', len({p['imageinfo'][0]['user'] for p in elegidas}), 'autores')
    if not salas_g: print('nada útil para', termino)

salas = sorted({f['sala'] for f in fotos})
print(len(fotos), 'fotos de', len(salas), 'salas'); t0 = time.time()
m = Motor(etiquetas=False, puntos=True)
H = np.stack([m.huella(__import__('comun').abre(f['ruta'])) for f in fotos]); print('huellas', round(time.time() - t0), 's')
S = H @ H.T

# Buscar: ¿sale la misma sala (de otro autor) entre las 5 más parecidas?
acierto = []
for i, f in enumerate(fotos):
    orden = [j for j in np.argsort(-S[i]) if j != i]
    buenos = [j for j in orden if fotos[j]['sala'] == f['sala'] and fotos[j]['autor'] != f['autor']]
    if buenos: acierto.append(any(j in buenos for j in orden[:5]))

# Pares: misma sala y distinto autor / misma casa y otra sala / otro sitio
random.seed(1); pos, mis, neg = [], [], []
for i, j in itertools.combinations(range(len(fotos)), 2):
    a, b = fotos[i], fotos[j]
    if a['sala'] == b['sala'] and a['autor'] != b['autor']: pos.append((i, j))
    elif a['sala'] != b['sala'] and a['grupo'] == b['grupo']: mis.append((i, j))
    elif a['sala'] != b['sala']: neg.append((i, j))
pos, mis, neg = random.sample(pos, min(90, len(pos))), random.sample(mis, min(40, len(mis))), random.sample(neg, min(110, len(neg)))
res = {'positivos': [], 'misma_casa_otra_sala': [], 'negativos': []}
for nombre, pares in [('positivos', pos), ('misma_casa_otra_sala', mis), ('negativos', neg)]:
    for i, j in pares:
        r = m.puntos(fotos[i]['ruta'], fotos[j]['ruta']); res[nombre].append({'a': i, 'b': j, 'sim': round(float(S[i, j]), 4), **r})
print('puntos', round(time.time() - t0), 's')

def est(v): v = np.array(v); return {'n': len(v), 'p10': round(float(np.percentile(v, 10)), 3), 'mediana': round(float(np.median(v)), 3), 'p90': round(float(np.percentile(v, 90)), 3), 'max': round(float(v.max()), 3)} if len(v) else {}
tab = {k: {'sim': est([x['sim'] for x in v]), 'firmes': est([x['firmes'] for x in v])} for k, v in res.items()}
# Umbral de «misma habitación»: el mínimo de puntos firmes que ningún par de sitios distintos alcanza
negmax = max([x['firmes'] for x in res['negativos']] + [0]); umbral = negmax + 1
recall = float(np.mean([x['firmes'] >= umbral for x in res['positivos']])) if res['positivos'] else 0
simp = sorted(x['sim'] for x in res['positivos']); s95 = simp[int(len(simp) * .05)] if simp else 0
out = {'fotos': fotos, 'pares': res, 'tabla': tab, 'top5': float(np.mean(acierto)) if acierto else None, 'umbral_firmes': umbral, 'aciertos_con_umbral': recall, 'sim_que_deja_pasar_95pc': round(s95, 3), 'segundos': round(time.time() - t0)}
(SAL / 'calibracion.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
md = ['# Calibración de la IA (misma casa en fotos de personas distintas)', '', f"{len(fotos)} fotos de Wikimedia Commons, {len(salas)} salas, {len({f['autor'] for f in fotos})} autores. {out['segundos']} s en GitHub.", '',
      f"- **Buscar**: la misma sala de otro autor sale entre las 5 más parecidas en el **{round(100 * out['top5'])} %** de las fotos." if acierto else '- Buscar: sin datos',
      f"- **Confirmar**: con **{umbral}** puntos firmes o más, ningún par de sitios distintos pasa, y la misma sala se confirma en el **{round(100 * recall)} %** de los pares.",
      f"- Para no perder candidatas, comparar punto por punto todo lo que tenga parecido ≥ **{out['sim_que_deja_pasar_95pc']}** (deja pasar el 95 % de los pares buenos).", '',
      '| Pares | Parecido (mediana, p10–p90) | Puntos firmes (mediana, p10–p90, máx.) |', '| --- | --- | --- |']
for k, v in tab.items():
    if v['sim']: md.append(f"| {k.replace('_', ' ')} ({v['sim']['n']}) | {v['sim']['mediana']} ({v['sim']['p10']}–{v['sim']['p90']}) | {v['firmes']['mediana']} ({v['firmes']['p10']}–{v['firmes']['p90']}, máx. {v['firmes']['max']}) |")
md += ['', 'Salas usadas: ' + '; '.join(salas)]
(SAL / 'calibracion.md').write_text('\n'.join(md) + '\n'); print('\n'.join(md))
