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

Crea el directorio con `npm run production:new -- ID`. Empieza por los entregables de la primera fila y avanza cuando exista evidencia de cada etapa. Usa los [seis roles](../agents/README.md) para clarificar quién recibe y entrega cada artefacto.

## Recursos locales, generativos e híbridos

Dirección creativa decide por escena qué debe seguir siendo una captura o gráfico del montaje y qué puede adquirirse con Higgsfield. Especifica referencias, continuidad y restricciones. Asset Generator valida el permiso del prompt y de cada referencia, revisa el modelo y documenta la cotización. El responsable aprueba el máximo explícito para el plan y workspace antes de enviar un trabajo. [Plan y comandos de Higgsfield](provider-integration.md#dirección-y-plan-por-escena)

Descarga el resultado a revisión privada, comprueba el archivo y registra la decisión con su SHA-256. Agrega los recursos admitidos al manifest y compón con archivos en `public/productions/`. Conserva la procedencia privada con la producción y revisa las transiciones y regiones afectadas. Registra cualquier costo pendiente de conciliación al entregar.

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
