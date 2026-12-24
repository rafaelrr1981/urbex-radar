# Urbex radar: cómo está hecha y qué guarda

App web privada del usuario para encontrar palacios, mansiones y monasterios casi intactos en Francia y Portugal. Condición suya: **coste cero** (sin servidores ni API de pago).
El código es público y **nunca lleva lugares, fotos ni claves**. Los datos van en el repositorio privado `urbex-radar-datos`; la app se niega a conectar si ese repositorio es público.

- `github.js`: API de GitHub desde el móvil (un commit por envío, repite si otro escribió antes). `medios.js`: reduce fotos (apunta antes fecha y GPS) y saca fotogramas del vídeo, que no se sube.
- `base.js`: IndexedDB `urbex-radar` (cola de envíos, copias por sha, clave). `sw.js`: sin conexión y «Compartir» de Android; sube `urbex-radar-vN` en cada cambio.
- Prueba: `NODE_PATH=$(npm root -g) node tools/pruebas/prueba.cjs [carpeta de capturas]` (GitHub de mentira y lugares inventados).

## Repositorio de datos
Cada archivo tiene un solo dueño, para que el móvil y Claude no se pisen.

**Escribe la app:** `envios/<id>.json` {id, creado, tipo: enlace|perfil|fotos|video, enlace, texto, nota, archivos: [{archivo, fecha?, gps?, segundo?}]} · `material/<id>/NN.jpg` · `decisiones/<lugar>.json` {lugar, decision: si|no|falta, motivo, nota, fecha} · `fuentes/<id>.json` {id, tipo: perfil|publicacion|web, nombre, enlace (limpio, sin igsh ni utm), activa, creado, envio?}. Una **publicación** (una casa concreta) añadida en Fuentes crea también `envios/<id>.json` con `origen: "fuente"`, para que se analice como cualquier envío; su estado sale de `respuestas/<id>.json`

**Escribe Claude:** `respuestas/<envio>.json` {envio, estado: analizando|falta|listo|repetido|descartado, texto, lugar?} · **una carpeta por lugar sospechoso, `lugares/<id>/`**, con `ficha.json`, sus capturas `NN.jpg` y un `README.md` legible (lo crea `tools/indice.py`, que también escribe el índice `lugares/README.md`, ordenado por certeza). La app sigue leyendo las fichas antiguas `lugares/<id>.json`.

`lugares/<id>/ficha.json`:

```json
{"id":"", "nombre":"", "alias":[], "pais":"FR|PT", "tipo":"palacio|mansion|monasterio", "zona":"", "resumen":"",
 "grado":"intacto|casi|dudoso|vaciado|descartado", "interior":[{"estancia":"","objetos":[""]}],
 "danos":[{"tipo":"","nivel":"","prueba":"p1"}],
 "ubicacion":{"nivel":"confirmada|probable|zona|desconocida","certeza":1,"lat":0,"lon":0,"radio_km":10,
   "pistas":[{"a_favor":true,"texto":"","prueba":"p1"}],
   "posibles":[{"texto":"Quinta X, Ponte de Lima","certeza":40,"enlace":"","prueba":"p2"}]},
 "textos":[{"texto":"cita corta del pie, un comentario o un cartel","donde":"comentario del reel","prueba":"p1"}],
 "vigencia":{"fecha":"AAAA-MM-DD","estado":""}, "historia":"", "propiedad":{"texto":"","contacto":""},
 "pruebas":[{"id":"p1","url":"","titulo":"","autor":"","fecha":""}],
 "fotos":[{"archivo":"lugares/<id>/01.jpg","tipo":"exterior|interior|detalle|texto|mapa","pie":""}],
 "dudas":[""], "envios":[""], "fuentes":[""], "creado":"ISO", "actualizado":"ISO"}
```

**Escribe GitHub Actions (IA, `.github/workflows/ia.yml` de urbex-radar-datos, código en `tools/ia`):** `ia/huellas.npz` (caché de huellas DINOv2), `ia/etiquetas.json` {ruta: {sha, interior_lleno, interior_vacio, grafiti, …}} (SigLIP 2), `ia/pares.json` (comparaciones punto por punto hechas, LightGlue), `ia/coincidencias.json` [{grupo_a, grupo_b, veredicto: misma_habitacion|muy_parecida, firmes, sim, foto_a, foto_b, desde}] con grupos `lugar:<id>`, `entrada:<código>` o `envio:<id>`, `ia/umbrales.json` y `ia/calibracion.md`. La ficha de la app enseña las coincidencias de su lugar con las dos fotos.

**Certeza de la ubicación (1 a 100)**, lo que Rafa ve en el índice. Sube solo con pruebas, nunca por intuición:
- 1–15 «Solo pistas»: país o estilo, nada más.
- 16–35 «Región»: comentarios, idioma de papeles o paisaje apuntan a una región.
- 36–60 «Zona o pocos candidatos»: zona concreta o lista corta de edificios posibles.
- 61–85 «Edificio probable»: un edificio concreto con una prueba fuerte (nombre en un texto, coincidencia clara con fotos de otra fuente, ficha de patrimonio).
- 86–100 «Confirmada»: dos pruebas independientes (dos webs que se copian cuentan como una); 96 o más, además comprobado en vista aérea o fachada.
`nivel` se deduce de la certeza: desconocida ≤15, zona 16–60, probable 61–85, confirmada ≥86.

Reglas: cada afirmación enlaza a una prueba; lo que no se sabe se deja como duda. Las citas de `textos` son cortas (una frase). `actualizado` cambia al añadir material: así vuelve a «Por revisar» lo que estaba en «Falta material». No se guardan formas de entrar ni puntos débiles; sí el propietario o contacto público para pedir permiso.
