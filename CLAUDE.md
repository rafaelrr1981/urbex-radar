# Cómo trabajamos

El usuario pidió integrar diez métodos (23-dic-2026). Se aplican solos: no hace falta que los nombre, no se le cuentan paso a paso y no añaden preguntas. En encargos pequeños (un fallo, un ajuste) se va directo.

**Antes de una pieza grande (app, familia o motor nuevos):**
1. *Problema de verdad:* qué quiere conseguir y dónde lo va a usar (aquí, su móvil Android). Las dudas se resuelven con el código, sus vídeos y lo que ya dijo. Solo se pregunta lo que saldría caro adivinar mal, todo junto y como mucho tres preguntas.
2. *Del resultado hacia atrás:* cómo tiene que verse y funcionar al final, y de ahí las piezas, las herramientas y las entregas. Primero la parte que más puede fallar.
3. *Crítica:* las debilidades reales del plan, lo que se da por supuesto y lo que podría hacerlo fracasar. Lo grave se arregla en el plan o se le dice claro, aunque la idea sea suya. Sin rellenar para llegar a un número.
4. *Nivel profesional:* qué hacen distinto los mejores de ese campo y en qué cae un principiante. Aquí, los mejores exploradores urbex y los investigadores de geolocalización (OSINT).

**Durante:**
5. *Decisiones:* entre dos caminos, comparar prioridades, riesgo, lo que se deja de hacer y las consecuencias a largo plazo. Decide Claude y lo cuenta en una línea; solo se consulta si no tiene vuelta atrás o es cuestión de gusto suyo.
6. *Sistemas:* lo que se repite dos veces se convierte en guion, prueba o regla escrita aquí.

**Cuando manda material (vídeos, documentos, webs):**
7. *Extraer, no resumir:* ideas valiosas, supuestos ocultos, lo que va contra la intuición y qué se aplica ya. Lo medido se apunta en este archivo o en `FORMATO.md`.

**Al entregar:**
8. *Estrategia:* qué se ha probado de verdad y qué no, qué conviene dejar de hacer y los siguientes pasos de más efecto, tres como mucho.

**Solo si lo pide:** *oportunidades* (huecos con pruebas de que existen, quién pagaría y cómo aprovecharlos) y *aprender algo* (práctica, recordar sin mirar, repaso espaciado y un proyecto real).

# Urbex radar

App web privada de Rafa para encontrar **palacios, mansiones y monasterios prácticamente intactos** (muchos objetos dentro) **en Francia y Portugal**. Fuera: vandalismo y grafitis. Rafa escribe desde un móvil Android: respuestas en español, sin tecnicismos, con el menor número de pasos y clics para él.

- App publicada: https://rafaelrr1981.github.io/urbex-radar/ (este repositorio, público: GitHub Pages gratis solo publica repositorios públicos). Se publica sola al subir a `main` (`.github/workflows/pages.yml`).
- Antes de tocar el código, lee `FORMATO.md`: piezas de la app y formato de los datos.
- Sube `urbex-radar-vN` en `sw.js` en cada cambio. Archivo nuevo de la app: añádelo a `FILES` en `sw.js`.
- Prueba completa antes de subir: `NODE_PATH=$(npm root -g) node tools/pruebas/prueba.cjs [carpeta de capturas]`.
- Hasta el 24-dic-2026 la app vivía en `urbex/` de `visuales-fiesta`. Las técnicas acumuladas en sus otras apps están en el `CLAUDE.md` de ese repositorio.

## Reglas fijas

- **Coste cero.** Nada de servidores, API de IA ni servicios de pago; no proponerlos ni como opción. El análisis lo hace Claude con el plan de Rafa.
- **Este repositorio es público: nunca lleva lugares, fotos, coordenadas, notas de investigación ni claves.** Todo eso va en el repositorio privado `urbex-radar-datos` (la app se niega a conectar si fuera público).
- Nunca pedir contraseñas ni claves por el chat.
- No guardar formas de entrar ni puntos débiles de un edificio. Sí el propietario o contacto público para pedir permiso.
- Cada afirmación sobre un lugar enlaza a su prueba; lo que no se sabe queda como duda. «Confirmado» exige dos pruebas independientes.
- Nada de cuentas falsas, ni de saltarse bloqueos o CAPTCHA.

## Instagram (lo más importante para Rafa; probado el 24-dic-2026)

- **Sin sesión, solo en el navegador de la nube.** La terminal no llega a instagram.com, WebFetch lo rechaza y la web normal pide iniciar sesión. Sí funcionan las versiones públicas para incrustar:
  - Perfil: `https://www.instagram.com/<usuario>/embed/` da nombre, seguidores, número de publicaciones y las **6 últimas** con su texto. Al pulsar cada una se abre una pestaña con su dirección `/p/<código>/`.
  - Publicación: `https://www.instagram.com/p/<código>/embed/captioned/` da autor, música, portada, texto, me gusta y número de comentarios. Sirve igual para `/reel/<código>/`.
  - No dan la etiqueta de lugar, los comentarios, las publicaciones antiguas ni el vídeo (Play no responde).
- **Iniciar sesión desde el navegador de la nube no funciona** (24-dic-2026): tras enviar usuario y contraseña, Instagram pone un reCAPTCHA de imágenes que no termina nunca (Rafa resolvió más de 50). No reintentarlo: puede marcar la cuenta. Para leer con su sesión, usar su propio Chrome (Claude in Chrome en su portátil), que entra desde su conexión de casa.
- **Lo que sí funciona con sesión: el navegador de la app de Claude en el PC de Rafa** (`mcp__remote-devices__Claude_Browser__*`), con su sesión ya iniciada desde el 24-dic-2026 y su conexión de casa. Solo cuando el PC está encendido con la app abierta. Allí los scripts de Instagram están desactivados: leer con `find` y `get_page_text`. Para ver los comentarios, ventana a 1280×900 con `resize_window` y volver a `desktop` al acabar. Con el panel oculto el vídeo sale negro. Lo leído y el método detallado: `notas/instagram-explomo.md` en `urbex-radar-datos`.
- **Con sesión** (cuenta de Rafa; la escribe él en la ficha de `browser_form_request`, nunca Claude): perfil entero, etiqueta de lugar, comentarios y carruseles. Solo lectura y a ritmo de persona: unas decenas de publicaciones por vez. Un CAPTCHA solo con su permiso en la ficha. Si Instagram bloquea o pide verificar, parar y avisar.
- **Desde el móvil, la vía completa es la grabación de pantalla** (Rafa no tiene ordenador a mano y Chrome de Android no admite extensiones): graba en la app de Instagram el perfil, el reel o la publicación con su lugar y comentarios, y la comparte con Urbex radar. `medios.js` reconoce la grabación (muy alta y estrecha) y saca un fotograma por segundo, hasta 60, a resolución completa.
- Los enlaces de Instagram llevan `?igsh=`, `?utm_source=` u otros restos: quitarlos y quedarse con el código.
- Vía oficial pendiente para perfiles enteros: Business Discovery con cuenta profesional (no da la etiqueta de lugar).

## Estado (24-dic-2026)

- Hecho: primera versión con cinco pantallas (Por revisar, Buzón, Catálogo, Mapa, Fuentes), «Compartir» de Android y fotogramas de vídeo sin sonido. Probada con un GitHub de mentira; falta el móvil real. Sin lugares todavía.
- `urbex-radar-datos` creado (privado) el 24-dic-2026 y Claude ya tiene acceso de escritura. **Una carpeta por lugar** (`lugares/<id>/`) con capturas, textos, posibles ubicaciones y **certeza 1–100**; índice en `lugares/README.md` y pantalla «Índice» de la app (v3). Rafa ya no quiere más Explomo: el foco es la app y el agente.
- **Scan manual** (decidido por Rafa el 24-dic-2026: no hay escaneo programado; el PC solo está encendido cuando él lo usa). Rafa escribe **scan** en la app de Claude del PC (habilidad `urbex-scan` propuesta) y se sigue `notas/AGENTE.md` de `urbex-radar-datos`: todas las cuentas que sigue `ur_leafar_bex` (se cambia desde rafar213 con «Cambiar»), publicaciones de Fuentes, página de la etiqueta de lugar (junta a otras personas del mismo sitio), todas las fotos de cada carrusel y capturas de vídeo cada 1,5 s con el panel visible, carpeta por casa y copia en `Documentos\Urbex Radar` del PC. La tarea programada de cada 8 horas está **apagada**. Lo revisado, en `notas/vistos.json`.
- **Versión pública desde la nube** (sin sesión): `…/p/<código>/embed/captioned/` da etiqueta de lugar con su id, texto entero y **todas las fotos del carrusel** (botón Next) a unos 585×780: mejor calidad que las capturas del PC.
- **IA de «misma casa»** (24-dic-2026): `tools/ia/` (DINOv2 para buscar, LightGlue para confirmar punto por punto, SigLIP 2 para etiquetas), ejecutada gratis por `.github/workflows/ia.yml` de `urbex-radar-datos` cada vez que llegan fotos. Medida con 246 fotos de Wikimedia (41 sitios, 165 autores): la misma sala de otro autor sale entre las 5 más parecidas en el 82 %; con 15 puntos firmes ningún par de sitios distintos pasó. Umbrales: 25 = misma habitación, 15–24 o parecido ≥0,70 = revisar. La ficha de la app enseña las coincidencias con sus dos fotos (v5). Fuentes admite publicaciones concretas (v4).
- Siguiente: (1) Rafa conecta la app en el móvil con una clave limitada a `urbex-radar-datos` (no la puede crear ni pegar Claude); probar un enlace, una foto y un vídeo. (2) Analizar `envios/` y `material/` y escribir `respuestas/` y `lugares/`. (3) Unos 30 candidatos partiendo de inventarios de patrimonio (Mérimée, Mémoire y Palissy en Francia; Wikidata `P1700` en Portugal) cruzados con prensa, blogs, vídeos y anuncios. (4) Medir la geolocalización con 30 lugares de respuesta conocida. (5) Instagram por la API oficial Business Discovery con una cuenta profesional dedicada de Rafa (solo lee cuentas profesionales); primera prueba `@explomo_urbex`, y su canal de YouTube.
- Propuestas aún sin confirmar por Rafa: grafitis o saqueo claros descartan; grado en palabras (intacto, casi, dudoso, vaciado); empezar por los inventarios.
