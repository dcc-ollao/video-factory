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
