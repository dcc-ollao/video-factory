# Arquitectura

| Área            | Fuente de verdad                                                | Responsabilidad                                                             |
| --------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Contratos       | `src/contracts/`                                                | Modelos estrictos, presets y cronología común                               |
| Producciones    | `productions/<id>/`                                             | Brief, storyboard, manifest, decisiones y QA                                |
| Marcas          | `brands/<id>/kit.json`                                          | Identidad, tono, restricciones y tokens locales                             |
| Estilo de reels | `brands/<marca>/reels.md` y `productions/<id>/reel-review.json` | Revisión por marca y pieza antes de crear, generar y exportar               |
| Recursos        | `public/productions/<id>/` y `public/brands/<id>/`              | Archivos que Remotion resuelve con `staticFile()`                           |
| Plantillas      | `templates/catalog.ts`                                          | Seis recetas instanciables en formatos y FPS soportados                     |
| Composición     | `src/Root.tsx`, `src/compositions/`                             | Registro, escena aislada, transición y mezcla                               |
| Diseño          | `src/components/`, `src/animation/`                             | Layouts, tipografía, apertura, dispositivos, datos, subtítulos y movimiento |
| Herramientas    | `scripts/`, `src/rendering/`                                    | CLI local, selección, render y evidencias de QA                             |
| Proveedores     | `providers/`                                                    | Disponibilidad, presupuesto, importación y límites de integración           |
| Especialidades  | `agents/`                                                       | Contratos de colaboración operativa                                         |

## Registro y reloj

El entrypoint llama `registerRoot(RemotionRoot)` como en el scaffold Blank oficial de Remotion. El registro descubre los archivos JSON de primer nivel bajo `brands/` y `productions/` con un contexto resuelto por Rspack. Declara las dimensiones y duración desde el contrato y usa `calculateMetadata` para validar props. Las muestras usan IDs `example--template--<template>` con dos separadores. Las composiciones aisladas usan `<producción>--<escena>` con un separador. Los IDs declarados de producción y escena usan guiones simples. La cantidad de separadores distingue los tres espacios incluso cuando una escena comparte el nombre de una plantilla. La edición persistente ocurre en JSON o React. Los controles generados de Studio muestran props, pero Remotion no puede escribir esas props dinámicas de vuelta al manifest.

`productionSchema` valida contenido, IDs únicos, referencias, formatos, FPS, correspondencia del storyboard y suma de duraciones. La CLI valida además la pertenencia y presencia de archivos en disco. Por producción se declara un recurso visual opcional por escena. Para composiciones más complejas se pueden crear escenas de React con las capas adicionales que requiera el brief.

`TransitionSeries` usa el mismo solapamiento que `getTimeline()`. Un rango en el montaje incluye transiciones, audio y subtítulos. Una composición aislada corre desde cero con la pista de promoción y locución recortadas a la posición original y subtítulos con el mismo offset. El montaje y cada escena mantienen el mismo preset. Las pistas se mezclan por `Sequence`, con trim y volumen declarados. El audio de video de producto se silencia para que la mezcla se controle desde el manifest.

## Render reproducible

Los componentes derivan el movimiento del fotograma y los FPS. Los archivos de marca se resuelven por namespace. Las fuentes WOFF2 de marca se registran con un nombre único y bloquean el render hasta que cargan. El showreel usa paquetes de fuentes fijados y un score sintetizado de forma local desde una semilla fija. Un render usa la CLI oficial de Remotion con argumentos estructurados. El archivo temporal tiene nombre único y reemplaza el destino tras un render exitoso.

La reproducción visual depende de navegador, fuentes, códecs y plataforma. No se exige identidad binaria entre sistemas operativos. Windows fue verificado en ejecución. macOS conserva rutas y comandos compatibles, sujeto a comprobar el entorno en ese sistema.

## Evolución

Higgsfield es una ruta de adquisición, con esquema por modelo y cotización de la CLI oficial. El ledger vive fuera del montaje y serializa los envíos del mismo perfil y workspace. El manifest admite un registro de procedencia generativa con ID de trabajo, estado de revisión, checksum y costo auditado cuando exista. La CLI local verifica el checksum. Studio y Remotion resuelven la imagen o clip desde `public/productions/`. [ADR 0002 · Adquisición con Higgsfield](decisions/0002-adquisicion-higgsfield.md)

Registra una escena React adicional en `sceneComponents` cuando una receta requiera un comportamiento nuevo. Complementa el esquema y el catálogo con el mínimo de datos que necesita. Antes de ampliar la persistencia, considera si es suficiente un archivo de producción versionado. La conexión externa requiere adaptar el resultado a los contratos existentes y aplicar el límite de [proveedores](provider-integration.md).

[ADR 0001 · Montaje declarativo y render local](decisions/0001-montaje-local.md)
