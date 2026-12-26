# Revisión visual, edición y herramientas locales

Ejecuta los ejemplos en la raíz con Node 22.13 o superior de la rama 22, las dependencias del proyecto, FFmpeg y FFprobe en PATH. Sustituye `ID` por una producción existente. Los comandos de esta página trabajan con archivos locales. Las funciones de Higgsfield y las autorizaciones de gasto se gestionan [por separado](provider-integration.md). Para comprobar el entorno usa `npm run production:tools -- doctor`.

## Revisar el storyboard

```sh
npm run production:board -- nemi-tu-tiempo
```

Abre [el tablero local](http://127.0.0.1:4317/). Usa `--port 4318` para otra producción o `--build-only` para preparar imágenes sin servidor. `--status` solo consulta. Detén el servidor con Ctrl+C.

1. El tablero extrae un fotograma de Remotion por escena, al 65 % de la parte libre de transiciones cuando existe. Muestra los textos y las indicaciones del manifest. Compara versiones con el selector.
2. Identifícate, comenta, pide cambios o una alternativa y aprueba únicamente las escenas que hayas revisado. Puedes retirar una aprobación. Dos revisores no pueden guardar sobre la misma revisión obsoleta.
3. Tras editar el montaje o el plan privado, ejecuta `npm run production:board -- ID --build-only` y recarga. Se comprueban tiempos, transiciones, pistas, subtítulos, archivos originales, código, marca y plan por escena. Los cambios globales pueden invalidar todas las escenas. Las versiones anteriores y los comentarios se conservan en `output/boards/ID/`. Respalda la carpeta si quieres trasladarlos.
4. La cotización de producción, la aprobación de gasto y el envío comprueban la aceptación creativa. Una aceptación del tablero por sí sola no concede presupuesto ni autoriza la entrega. Antes de entregar revisa en movimiento el render completo y sigue el [flujo de calidad](quality-standards.md).

El servicio solo escucha en el Mac. Los nombres identifican al revisor declarado y presuponen un equipo de confianza. No expongas el puerto a internet. Si una interrupción deja `.writing` en la carpeta del tablero, confirma que no queda ningún escritor antes de retirar ese archivo.

## Editar una captura

Usa únicamente material autorizado. La grabación puede proceder de la aplicación de captura habitual. Para este ejemplo, el ID de la grabación es `demo`.

```sh
npm run production:import -- ID --asset demo --kind video --file "./captura.mp4" --source "Grabación propia" --license "Permiso de la producción"
```

Copia la entrada que imprime el importador a `assets` en `productions/ID/manifest.json`. Repite la importación para los planos de apoyo y el audio. Conserva los originales.

```sh
npm run production:edit -- proxy ID demo
npm run production:edit -- transcribe ID demo --language es
npm run production:edit -- prepare ID demo --language es --silences
npm run production:edit -- inspect ID demo
```

`proxy` y `transcribe` son opcionales. `prepare` crea `output/edits/ID/demo/plan.json` y se detiene si el archivo ya existe. Con `--silences` propone cortes con margen y transcribe cada toma por separado. Sin esa opción conserva el plano entero. Usa `--skip-text` si no necesitas reconocimiento. Revisa las palabras, los nombres y las pausas de forma manual.

- `takes` ordena las tomas. `start` es el primer fotograma y `end` el primero que queda fuera, con origen cero en el original. Imagen y voz se recortan juntas.
- `words` describe el texto y los tiempos del original. Los subtítulos del montaje se recalculan usando las tomas conservadas.
- `broll` admite imágenes o videos. Por ejemplo, `[{"asset":"detalle","at":60,"duration":30,"trimBefore":0}]` reemplaza la imagen durante 30 fotogramas a partir del cuadro 60 del montaje y conserva la voz. Evita planos de apoyo solapados.
- `music` admite `null` o por ejemplo `{"asset":"pulso","volume":0.09}`. La voz atenúa la base musical. La mezcla usa un limitador y un fundido final de la música.

Repite `inspect` tras cualquier cambio. Si indica `needsApproval`, contrasta el plan con la grabación. Solo el responsable puede autorizar el corte semántico, el plano de apoyo o la música tras revisar el contenido. Registra la huella exacta, la persona y la evidencia reales.

```sh
npm run production:edit -- approve ID demo --key HUELLA --by RESPONSABLE --evidence REGISTRO
npm run production:edit -- render ID demo
```

La autorización depende del plan y de la versión con sus archivos. `output/runs/ID/UUID/` contiene `montaje.mp4`, SRT, WebVTT, `captions.json`, `edit.json`, `timeline.fcpxml` y el registro. FCPXML 1.10 incluye cortes y sonido de la pista principal. Al mover el proyecto, vuelve a enlazar el original. El plano de apoyo y la mezcla quedan en el MP4 y descritos en el JSON. Antes de entregar, importa el montaje como recurso de la producción final y completa el render y la revisión de entrega.

## Reutilizar recursos y medir cambios

```sh
npm run production:tools -- asset nemi-tu-tiempo --asset agenda-ui
npm run production:tools -- reuse DESTINO --from ORIGEN --asset RECURSO --license "Permiso para el nuevo uso"
npm run production:tools -- changes ID
npm run production:tools -- changes ID --render
```

`asset` genera una copia PNG de hasta 720 px de ancho. `reuse` copia un recurso registrado como local desde otra producción. Verifica el derecho de reutilización y añade la entrada impresa al manifest de destino. Los archivos privados de proveedores quedan fuera de este flujo. La caché de `output/cache/` valida los bytes antes de reutilizar imágenes, proxies y transcripciones. El modelo y el idioma también intervienen en la clave de transcripción.

`changes` compara con el último tablero si está obsoleto o con la versión anterior si se acaba de actualizar. Sin referencia incluye todas las escenas. `--render` ejecuta Remotion y el control técnico por intervalo, incluidos los solapamientos. El control de entrega requiere igualmente el render completo. Para registrar una composición propia añade su componente y los IDs de escena a `src/extensions.ts`.

`npm run production:benchmark` compara una animación de agenda de 60 cuadros a 640 × 360, 30 FPS y un proceso por motor. Guarda tiempos, archivos, huellas y SSIM en `output/benchmarks/`. El resultado depende de las cachés y de la carga del equipo. Remotion sigue siendo el motor de producción.

## Pilotos especializados

```sh
npm run production:tools -- screen ID --asset demo
npm run production:tools -- matte nemi-tu-tiempo --start 125 --frames 42
npm run production:tools -- score ID
```

- `screen` usa el compositor nativo de OpenScreen en Mac con Apple Silicon sobre un archivo ya grabado. No inicia una captura de escritorio. Para `screen` y `matte`, omitir `--asset` selecciona el MP4 actual de la producción.
- `matte` usa Vision y las herramientas de desarrollo de macOS. Produce un MOV con alfa, hasta 300 cuadros y 768 px en el lado mayor. Es preferible trabajar sobre una toma limpia y revisar los contornos antes de componer.
- `score` adapta el sintetizador original del proyecto a una duración entre 1 y 300 s. Escribe otra pista en una ejecución independiente. Para usarla, impórtala y revisa la mezcla.
- Para probar el cubo con perspectiva y seis caras usa una escena `kind` igual a `product`, `display` igual a `cube` y `assetIds` vacío.

### Repartir fotogramas entre trabajadores

Usa únicamente máquinas de confianza con fuentes, código y medios idénticos byte a byte. Evita conversiones automáticas de fin de línea. La ruta `VF_QUEUE_DIR` debe ser un directorio compartido que respete creación exclusiva de archivos y renombrado atómico. Por defecto usa `output/queue/`. No uses una carpeta de sincronización diferida.

```sh
npm run production:tools -- plan ID
# Ejecuta cada línea de trabajo en una terminal o equipo distinto.
npm run production:tools -- work ID --worker norte
npm run production:tools -- work ID --worker sur
# Espera a que ambos terminen.
npm run production:tools -- collect ID
npm run production:board -- ID --from-queue
```

El encargo se deriva del montaje local. La cola solo reparte fotogramas de Remotion. `collect` verifica versión, escena, fotograma, gasto cero y huella de cada imagen. `--from-queue` comprueba los mismos datos antes de incorporar los fotogramas al tablero. Si un equipo cae, comprueba que terminó, retira solo su bloqueo huérfano y repite `work`. Se probaron dos procesos en un único Mac. Falta validar el almacenamiento compartido entre equipos físicos.

### Dependencias opcionales del piloto

Los binarios, modelos, grabaciones, comentarios y resultados locales no se distribuyen con el parche. Instala solo los componentes que vayas a usar. Comprueba siempre la fuente, versión y firma de los binarios.

| Función                 | Versión usada en el Mac                                                                 | Configuración                                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Transcripción           | [whisper.cpp](https://github.com/ggml-org/whisper.cpp) v1.9.6 y modelo base multilingüe | `VF_WHISPER_BIN` y `VF_WHISPER_MODEL` o `.cache/vf-tools/whisper-cli` y `.cache/vf-tools/ggml-base.bin`                                       |
| Composición de capturas | [OpenScreen](https://github.com/getopenscreen/openscreen) 2.5.0                         | `VF_OPENSCREEN_APP` o `.cache/vf-tools/Openscreen.app`                                                                                        |
| Comparación             | [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.72                        | `VF_HYPERFRAMES_BIN` o `.cache/vf-tools/hyperframes/node_modules/.bin/hyperframes` y `HYPERFRAMES_BROWSER_PATH` o Chrome Headless de Remotion |

La verificación de entorno comprueba presencia y versiones básicas. La prueba funcional es ejecutar la operación con material local de muestra. Conserva `output/` y los medios privados en almacenamiento protegido.
