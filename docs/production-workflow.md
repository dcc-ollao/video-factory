# Flujo de producción

| Etapa                    | Entregable verificable                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| Brief                    | Objetivo, público, mensaje, plataforma, duración, restricciones y responsable en `brief.md` |
| Dirección creativa       | Concepto, tono, ritmo, lecturas y referencias aprobadas en el brief o en `decisions.md`     |
| Storyboard               | Escenas ordenadas con intención, encuadre, texto, transición y acento sonoro                |
| Plan de recursos         | Lista de recursos propios, recibidos o generados, derechos, origen y costo autorizado       |
| Adquisición o generación | Archivos locales, IDs de manifest y procedencia verificable                                 |
| Implementación           | Manifest consistente, presets, composición y escenas reproducibles                          |
| Previsualización         | URL de Studio y fotogramas o secuencia de revisión en `output/previews/`                    |
| Revisión                 | Observaciones visuales y de audio, con escena, fotograma y acción propuesta                 |
| Correcciones             | Decisiones y versión revisada, con evidencia de los puntos corregidos                       |
| Render final             | MP4 en `output/`, comando y configuración registrados                                       |
| Calidad                  | Informe técnico, hojas de contacto revisadas y observaciones en `quality.md`                |
| Entrega                  | Ruta del MP4 y estado de aceptación, con pendientes explícitos                              |

En un reel, completa primero la revisión de estilo que sigue. Crea la producción con `npm run production:new -- ID --brand MARCA`. Empieza por los entregables de la primera fila y avanza cuando exista evidencia de cada etapa. Usa los [seis roles](../agents/README.md) para clarificar quién recibe y entrega cada artefacto.

## Revisión obligatoria de estilo

Antes de crear un reel, el responsable de producción lee la guía completa de la marca y registra una decisión para esa pieza. Para [Nemi](../brands/nemi/reels.md) toma como referencia el humor y la locución de los dos primeros reels. Para [Satoru Tech](../brands/satoru-tech/reels.md) aplica su paleta, tipografía y tono. Cada marca necesita su propia guía. La [demo](../brands/video-factory/reels.md) tiene una independiente.

Ejemplo para un ID nuevo en macOS, Linux o PowerShell. Ejecuta la primera línea, lee la guía y sustituye CLAVE por el valor de esa lectura. Adapta la cita y la decisión al encargo.

```sh
npm run production:style -- read nemi-cafe --brand nemi
npm run production:style -- confirm nemi-cafe --brand nemi --key CLAVE --by "Codex" --reference "Abrir con una pregunta que se pueda dibujar." --apply "Mostrar a la kinesióloga con ocho brazos contestando mensajes y dejar una pausa antes del remate sobre el café."
npm run production:new -- nemi-cafe --brand nemi --template instagram-reel
npm run production:style -- check nemi-cafe
```

- La lectura crea una clave de un solo uso en `.video-factory/style/` que queda fuera de Git. La confirmación exige una cita literal de al menos 12 caracteres y una explicación propia de al menos 30. Guarda la revisión en `productions/<id>/reel-review.json`. Incluye ese archivo en Git con la producción. Usa solo información que se pueda guardar en el repositorio.
- Para un montaje existente, usa `read` y `confirm` con su ID, sin volver a crearlo. La marca se toma del manifest. Repite la lectura si cambias de guía o de marca. Actualiza el brief cuando cambie la dirección. Cada reel nuevo tiene su propio ID.
- El control cubre la plantilla `instagram-reel`, cualquier pieza marcada `instagram` y los verticales `multi`, `tiktok` o `youtube`. Funciona con o sin plantilla. Frena la creación, las vistas previas, el storyboard, la cola, el montaje, la preparación de voz, las solicitudes creativas de Higgsfield y la exportación. La validación de archivos y el análisis de material existente siguen disponibles.
- La huella vincula el ID, la marca, el contenido de la guía y la decisión. Se toleran los saltos de línea de Windows y de macOS. Cambiar la guía o el registro obliga a renovar la revisión y afecta la vigencia del storyboard y de las aprobaciones. Studio comprueba la guía de su compilación. Recarga el proyecto tras cambiar los archivos.
- El control verifica constancia y vigencia de la revisión. El responsable evalúa si la decisión se refleja en el montaje. Para servicios externos y variantes ajenas al flujo de Video Factory, ejecuta `check` antes de cualquier envío. Mantén por separado los permisos de gasto y de publicación.

Para una variante con exportador propio, reserva un ID distinto y conserva su `reel-review.json` en `productions/<id>/` aunque el material se guarde en privado. Haz que el exportador ejecute `npm run production:style -- check ID --brand MARCA` y se detenga ante cualquier error. En una entrada de Remotion personalizada añade `calculateMetadata={() => verifyBundledStyle({id, brandId})}` con la función de `src/rendering/reel-style.ts`. Devuelve también sus metadatos habituales si ya usaba esa función.

`npm run production:style -- check-all` comprueba los registros desde un clon limpio sin acceder a las fotos, voces ni archivos privados. También forma parte de `npm run check` y `npm run regression`.

## Recursos locales, generativos e híbridos

Aplica la [regla de gasto](provider-integration.md#regla-de-gasto) en todos los reels. Empieza con 0 créditos, reutiliza archivos y prioriza Unlimited con costo cero comprobado. Compara precios por modelo y muestra el total de cada proveedor al usuario. Solo su aprobación explícita del importe permite gastar, incluidas pruebas, voz y reintentos.

Dirección creativa decide por escena qué se resuelve con capturas, gráficos locales o generación. Especifica referencias, continuidad y restricciones. Asset Generator valida permisos del prompt y de cada referencia para los modelos comparados y documenta la cotización. [Plan y comandos de Higgsfield](provider-integration.md#dirección-y-plan-por-escena)

Descarga el resultado a revisión privada, comprueba el archivo y registra la decisión con su SHA-256. Agrega los recursos admitidos al manifest y compón con archivos en `public/productions/`. Conserva la procedencia privada con la producción y revisa las transiciones y regiones afectadas. Registra cualquier costo pendiente de conciliación al entregar.

## Narración

Cuando el brief requiera locución, registra el guion en `narration.script` y consulta `node --import tsx scripts/narrator.ts plan ID`. En ausencia de una pista o de otra voz solicitada, usa el [narrador predeterminado de ElevenLabs](provider-integration.md#elevenlabs-mcp). Mantén las piezas sin narración y las grabaciones existentes. Confirma los permisos del texto y el presupuesto antes de enviar solicitudes externas.

## Modificaciones parciales

Identifica el último manifest, el origen de los recursos y la evidencia que necesitas preservar. Edita la escena o el asset correspondiente y comprueba `production:validate`. Previsualiza la escena sola para revisar contenido, tipografía o recursos. Luego renderiza el intervalo en el montaje para incluir transiciones, ritmo y la sincronía real. Si cambia la duración, recalcula los rangos de escenas vecinas, subtítulos, narración y la duración total. Usa el render completo y su QA antes de la entrega final.

El manifest controla el montaje. El storyboard cuenta la intención y el registro de decisiones conserva cambios que expliquen el corte, la licencia o el mensaje. Separa la evidencia de verificación de la aceptación humana.

## Aceptación y entrega local

1. Genera cuantas vistas internas necesites en estado `draft` o `preview`. Revisa el brief y el contenido con las personas responsables. Registra la aprobación editorial en decisiones antes de marcar el manifest como `approved`. El kit debe ser `official` por decisión de la marca. Estos dos estados por sí solos no autorizan una entrega.
2. Con Studio en marcha ejecuta `npm run studio:qa -- --production ID`. Ejecuta `npm run production:render -- ID` y luego `npm run production:qa -- ID`. La evidencia debe cubrir el montaje completo y el MP4 predeterminado. Una prueba con `--scene`, `--frames` o `--file` queda disponible como diagnóstico independiente.
3. Consulta `npm run --silent production:status -- ID`. El campo `technical` contiene los problemas técnicos, `prerequisites` añade los requisitos editoriales y `blockers` incluye también las revisiones pendientes. Usa el valor completo de `candidate`. Se calcula a partir de los archivos de entrada y de las tres ejecuciones vigentes. Un cambio en esas entradas, una sustitución del MP4, una captura alterada o una nueva ejecución completa obliga a comprobar la versión de nuevo.
4. Revisa el MP4, las capturas y las restricciones. Registra cada decisión real con su responsable y una referencia verificable. Para revocar o rechazar usa el mismo comando con `--reject`. Conserva los permisos y actas originales por separado. Los nombres son declaraciones locales del operador y el sistema no autentica la identidad del firmante.

| Área       | Revisión que queda registrada                                                             |
| ---------- | ----------------------------------------------------------------------------------------- |
| `content`  | Mensajes, condiciones de la oferta, criterios de aceptación y restricciones del manifest  |
| `brand`    | Autorización del kit aplicado y la firma                                                  |
| `rights`   | Procedencia, licencias, permisos de imagen y datos de demostración                        |
| `visual`   | Reproducción, legibilidad, continuidad, fotos, cortes y cierre                            |
| `audio`    | Escucha, mezcla, sincronía y silencios previstos                                          |
| `delivery` | Autorización final de la versión y del conjunto exacto de las cinco revisiones anteriores |

Ejemplo de sintaxis para una decisión. Sustituye todos los campos en mayúsculas. La evidencia debe identificar el acta o la revisión y evitar secretos, direcciones firmadas y datos sensibles.

```sh
npm run production:approve -- ID --candidate HUELLA --area AREA --by "RESPONSABLE" --evidence "REFERENCIA Y ALCANCE"
```

La última decisión de cada área es la vigente. Cualquier cambio en las cinco primeras revisiones deja pendiente una nueva aprobación de `delivery`. La CLI guarda las decisiones en `output/approvals/ID/HUELLA/`. Los registros de aceptación y el permiso para gastar créditos son independientes.

Con todas las aprobaciones vigentes, comprueba y prepara la copia local.

```sh
npm run production:deliver -- ID --candidate HUELLA --dry-run
npm run production:deliver -- ID --candidate HUELLA
```

La simulación comprueba los bloqueos sin copiar. La entrega comprueba de nuevo los bytes y las decisiones, y crea `output/deliveries/ID/HUELLA/` con el MP4 y `receipt.json`. Conserva las entregas anteriores y rechaza duplicados. La CLI no publica, transfiere ni modifica el manifest. Archiva `output/` con acceso restringido si necesitas conservar la evidencia al mover el proyecto a otro equipo. Las decisiones, ejecuciones y materiales privados están fuera de Git.
