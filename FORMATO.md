# Urbex radar: cómo está hecha y qué guarda

App web privada del usuario para encontrar palacios, mansiones y monasterios casi intactos en Francia y Portugal. Condición suya: **coste cero** (sin servidores ni API de pago).
El código es público y **nunca lleva lugares, fotos ni claves**. Los datos van en el repositorio privado `urbex-radar-datos`; la app se niega a conectar si ese repositorio es público.

- `github.js`: API de GitHub desde el móvil (un commit por envío, repite si otro escribió antes). `medios.js`: reduce fotos (apunta antes fecha y GPS) y saca fotogramas del vídeo, que no se sube.
- `base.js`: IndexedDB `urbex-radar` (cola de envíos, copias por sha, clave). `sw.js`: sin conexión y «Compartir» de Android; sube `urbex-radar-vN` en cada cambio.
- Prueba: `NODE_PATH=$(npm root -g) node tools/pruebas/prueba.cjs [carpeta de capturas]` (GitHub de mentira y lugares inventados).

## Repositorio de datos
Cada archivo tiene un solo dueño, para que el móvil y Claude no se pisen.

**Escribe la app:** `envios/<id>.json` {id, creado, tipo: enlace|perfil|fotos|video, enlace, texto, nota, archivos: [{archivo, fecha?, gps?, segundo?}]} · `material/<id>/NN.jpg` · `decisiones/<lugar>.json` {lugar, decision: si|no|falta, motivo, nota, fecha} · `fuentes/<id>.json` {id, nombre, enlace, activa, creado}

**Escribe Claude:** `respuestas/<envio>.json` {envio, estado: analizando|falta|listo|repetido|descartado, texto, lugar?} · `lugares/<id>.json`:

```json
{"id":"", "nombre":"", "alias":[], "pais":"FR|PT", "tipo":"palacio|mansion|monasterio", "zona":"", "resumen":"",
 "grado":"intacto|casi|dudoso|vaciado|descartado", "interior":[{"estancia":"","objetos":[""]}],
 "danos":[{"tipo":"","nivel":"","prueba":"p1"}],
 "ubicacion":{"nivel":"confirmada|probable|zona|desconocida","lat":0,"lon":0,"radio_km":10,"pistas":[{"a_favor":true,"texto":"","prueba":"p1"}]},
 "vigencia":{"fecha":"AAAA-MM-DD","estado":""}, "historia":"", "propiedad":{"texto":"","contacto":""},
 "pruebas":[{"id":"p1","url":"","titulo":"","autor":"","fecha":""}], "fotos":[{"archivo":"material/…/01.jpg","pie":""}],
 "dudas":[""], "envios":[""], "fuentes":[""], "creado":"ISO", "actualizado":"ISO"}
```

Reglas: cada afirmación enlaza a una prueba; lo que no se sabe se deja como duda. `actualizado` cambia al añadir material: así vuelve a «Por revisar» lo que estaba en «Falta material». No se guardan formas de entrar ni puntos débiles; sí el propietario o contacto público para pedir permiso.
