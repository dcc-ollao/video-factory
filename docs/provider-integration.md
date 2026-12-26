# Integración de proveedores

`npm run production:providers` lista el estado local. El montaje y el render leen archivos con procedencia desde disco. El presupuesto externo del flujo local es cero.

| Proveedor                     | Estado    | Preparación                                                      |
| ----------------------------- | --------- | ---------------------------------------------------------------- |
| Local y grabaciones aportadas | Operativo | Archivo local, permiso y fuente anotados                         |
| Higgsfield                    | Opcional  | CLI oficial de suscripción, plan, saldo y aprobación en créditos |
| fal.ai                        | Pendiente | Cuenta, modelo, costo y credencial aprobados                     |
| ElevenLabs                    | Opcional  | Voz predeterminada por MCP y preparación local de estimaciones   |
| ComfyUI                       | Pendiente | Servidor, modelos, workflow y licencias autorizados              |

`production:import` incorpora un archivo local al namespace de la producción sin sobrescribir un homónimo. Imprime una entrada con origen y licencia. Completa su ID en `assets` y en escena, `audio` o `narration.track`. Revisa códec, encuadre y duración en la previsualización. Para una captura real, usa un entorno autorizado y evita datos de cliente innecesarios.

Para futuras cotizaciones en USD, el máximo vigente queda en el manifest. Higgsfield usa un límite acumulado en créditos de la suscripción por producción y workspace. Las credenciales se manejan fuera del repositorio.

## Regla de gasto

Rige para todos los reels y todas las marcas, también al retomar un proyecto, en pruebas de bajo costo y al trabajar por web, CLI, MCP, agentes, scripts o skills. **Presupuesto inicial de 0 créditos en cada proveedor.**

1. Reutiliza activos y capturas. Para generar, busca primero opciones Unlimited. Verifica en la cuenta y el canal concretos que la configuración final marca **0 créditos**. Registra fecha, modelo, parámetros y evidencia en privado. Si Unlimited sirve, úsalo. Si desaparece, se agota o exige un suplemento, detén el envío. Ante un precio desconocido, conserva el trabajo local. La web y la CLI pueden cotizar distinto.
2. Compara precios vigentes de al menos dos modelos aptos por tarea, incluyendo la opción elegida. Conserva permisos de texto y medios antes de cotizar. Compara la misma duración, formato, resolución, audio y referencias cuando corresponda. Para voz usa el mismo guion, voz y cantidad de lecturas. Muestra diferencias relevantes y justifica pagar más. Si faltan datos para comparar, no gastes.
3. Antes del gasto, presenta al usuario una tabla por proveedor con reel, fase, recursos, modelos, costo unitario, cantidad, total adicional, saldo disponible y porcentaje que consumiría. Incluye pruebas y suplementos. Separa créditos de Higgsfield, ElevenLabs y demás servicios. Conserva aparte cargos y reservas previas.
4. Espera a que **el usuario apruebe explícitamente el monto** de ese proveedor para esa fase. El permiso creativo, «créalo», un sí sin monto, el nombre de un servicio y la mera presentación de precios dejan el gasto bloqueado. Registra en privado la respuesta literal y su contexto. Nunca inventes una declaración, atribuyas tu decisión al usuario ni recortes una condición o una negativa. El registro verifica formato y monto. La identidad y el contexto de la respuesta se comprueban en la conversación.
5. Verifica de nuevo el costo justo antes de enviar. No amplíes el alcance, reutilices sobrantes, compres créditos, recargues saldo ni repitas automáticamente una generación. Una subida, otra fase, otro modelo o un reintento de pago requieren una nueva comparación y aprobación expresa. Ante una respuesta ambigua, concilia el envío antes de continuar.

**Canales externos.** La web Unlimited a costo cero requiere la misma autorización para transmitir material que cualquier otra generación. Conserva comprobante y procedencia, revisa los bytes y no inventes IDs ni cargos. Toda generación de pago de Higgsfield pasa por el adaptador de este repositorio. No lo sustituyas por una orden directa, un script, una skill o la web. El código de Video Factory no intercepta otras aplicaciones. Para voz por MCP y servicios externos, aplica estos pasos antes de invocar la herramienta de generación y conserva la evidencia fuera de Git y Studio.

## ElevenLabs MCP

El [servidor oficial](https://elevenlabs.io/docs/eleven-api/resources/mcp-server) se autentica con OAuth en el cliente MCP. En este flujo, la voz es una preferencia privada de la copia local de Video Factory. El identificador, perfil y guiones de estimación quedan en `.video-factory/`, fuera de Git y de las composiciones de Studio. No guardes tokens en el proyecto.

Desde la raíz de la copia del proyecto puedes consultar la voz elegida y comprobar qué narración corresponde a una pieza. Estos comandos trabajan sin red.

```sh
node --import tsx scripts/narrator.ts status
node --import tsx scripts/narrator.ts plan ID
```

- Con `narration: null` se conserva el montaje sin voz. Con `narration.track` se usa esa grabación.
- En una pieza con `narration.script` y sin pista, `plan` selecciona la voz predeterminada, informa los caracteres y calcula una huella del guion, la voz y la producción. Si el perfil falta, se detiene sin sustituir la voz.
- Para configurar otra copia, conecta el espacio autorizado y consulta `voices_list_mine`. Identifica la voz propia por su ID, comprueba el consentimiento y que no requiera verificación. Pasa solo el objeto de esa voz como JSON por la entrada estándar de `node --import tsx scripts/narrator.ts select`. Comprueba el nombre con `status`.
- Para preparar una estimación, usa `node --import tsx scripts/narrator.ts prepare ID MODELO` con el ID del modelo elegido. Genera un archivo JSON privado para `creative_generate_speech` con `estimate_only` activado y una toma. No realiza ninguna llamada al proveedor.

Antes de transmitir texto verifica la voz por ID en el espacio correcto y el permiso para compartir el guion. Si el usuario autoriza cotizar, usa solo estimaciones del MCP para comparar modelos compatibles. Aplica la [regla de gasto](#regla-de-gasto) antes de cada generación. Vincula la aprobación al archivo de estimación, la cuenta, el monto en créditos de ElevenLabs y el número de tomas. La preferencia local y el acceso OAuth no conceden presupuesto. Tras aprobar el resultado, conserva el audio, el comprobante del costo y los derechos de uso, importa la pista y registra `narration.track`. Las siguientes ediciones reutilizan la grabación.

## Higgsfield CLI

En Windows y macOS instala `npm install -g @higgsfield/cli@1.2.2`. En Windows la integración localiza el ejecutable incluido con npm y lo inicia directamente. Para otra instalación, configura `VIDEO_FACTORY_HIGGSFIELD_BIN` con la ruta absoluta al binario nativo. Windows fue verificado. La ejecución en macOS queda pendiente. La CLI usa la sesión de la suscripción y los créditos del workspace. El acceso Unlimited de la web sigue su propia política. [Instalación oficial](https://higgsfield.ai/cli) · [Facturación y comandos](https://higgsfield.ai/blog/higgsfield-cli)

Usa `higgsfield auth login` si falta sesión o caducó. Elige un workspace autorizado con `higgsfield workspace list` y `higgsfield workspace set ID_DEL_WORKSPACE`. El comando del proyecto muestra la huella del workspace y el saldo sin devolver el ID original ni el correo. El adaptador fija el workspace de cada consulta, cotización y envío.

```sh
npm run production:higgsfield -- account
npm run production:higgsfield -- catalog --kind video
npm run production:higgsfield -- model seedance_2_5
npm run production:higgsfield -- live-check
```

En PowerShell usa `npm.cmd` en los ejemplos con argumentos después de `--`. El 25 de noviembre de 2026, `live-check` verificó CLI 1.2.2, sesión Plus, 124 modelos y cotizaciones públicas de 0,15 créditos para `z_image` y 35 para `seedance_2_5` a 5 s, 720p y 9:16. El saldo se mantuvo, con cero envíos y cargas. Los precios y el catálogo varían por fecha y cuenta. El adaptador aproxima el saldo del workspace hacia abajo a seis decimales para absorber el ruido de representación.

### Seguimiento mensual

El cupo compartido de Nemi y Satoru Tech es de 1.000 créditos. `npm run credits` consulta el historial local y genera `output/higgsfield/credits.md` con las últimas 14 lecturas. `npm run --silent credits -- --json` entrega los mismos datos para automatizaciones. Ambos comandos funcionan sin conectarse a Higgsfield.

La tarea diaria de Codex en el Mac se ejecuta a las 18:00 de Santiago. Para replicarla en otro equipo, programa una sola tarea con acceso al repositorio, Node y la sesión de Chrome. El horario y la sesión son locales. Clonar el repositorio copia el código del seguimiento. Mantén activo el equipo que hará la lectura.

1. Abre la [suscripción de Higgsfield](https://higgsfield.ai/es/me/settings/subscription) en modo de solo lectura. Comprueba el saldo y el total en «Créditos mensuales restantes». Consulta el aviso de información contiguo para obtener el próximo reinicio en UTC. Ignora las recargas y la renovación anual.
2. Si hay sesión y la lectura es inequívoca, ejecuta `npm run --silent credits -- observe --remaining N --total 1000 --reset YYYY-MM-DDTHH:mm:ssZ --json` desde la raíz. Sustituye N por el saldo real sin separador de miles y con punto decimal, y la fecha por el dato confirmado. Si la cuenta, el plan o el reinicio generan dudas, informa del problema y conserva la lectura anterior.
3. Verifica el resultado. Revisa cambios de ciclo y de saldo, reservas, avisos de consumo (80, 95 y 100 %), disponibilidad superior a un cuarto en la última semana y créditos por vencer en las últimas 72 horas. El promedio por día es orientativo. La consulta no permite generar trabajos, cotizar, comprar ni cambiar ajustes.

El historial completo reside en `.video-factory/higgsfield-monthly.json`, con escritura exclusiva y reemplazo atómico. El saldo mensual refleja todo el uso de esa suscripción, incluidos trabajos externos y devoluciones. Tras 36 horas sin lectura se marca como antiguo. Al llegar al reinicio queda pendiente la nueva lectura. El saldo sin usar vence y el sistema nunca simula una recarga.

`quote` y `ledger` incluyen el informe del ciclo. El desglose de Video Factory lee cada espacio de trabajo del equipo por separado. Cuenta los cargos liquidados por fecha de envío y conserva las reservas abiertas de ciclos anteriores. El primer inicio se estima un mes antes del reinicio. Los siguientes usan el cierre observado del ciclo anterior cuando existe. Cada intento nuevo conserva la marca de su producción. Los anteriores sin marca quedan como `sin-marca`. Un cambio de saldo global no identifica la marca ni el trabajo. Evita sumar los importes locales al consumo global porque pueden estar reflejados en la misma lectura. Siguen vigentes los límites de producción, el saldo del espacio de trabajo y los permisos de gasto.

### Dirección y plan por escena

Parte del storyboard y elige `local` para capturas, texto, métricas o animación propia, `generative` para una placa o clip generado, o `hybrid` si el recurso se combina con una capa local descrita en `localLayer`. Define intención, técnica, continuidad, cámara cuando aplique, encuadre, duración y revisión. Crea `productions/ID/higgsfield-plan.json` con una decisión por escena. El montaje admite un recurso visual por escena. Las variantes usan un intento explícito tras revisar la primera entrega.

| Intención                                 | Decisión de dirección y comprobación                                                                                                                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cine, cámara y B-roll                     | Compara Cinema Studio, Seedance, Kling y Veo en el catálogo vigente. Comprueba duración, encuadre, ritmo, resolución y sonido. Usa controles declarados de cámara o describe el movimiento en el prompt. |
| Fotografía publicitaria, producto y fondo | Explora GPT Image, Nano Banana o variantes fotográficas. Comprueba luz, proporción, continuidad de color y fidelidad del producto. Conserva texto de marca y capturas de interfaz en el montaje.         |
| Personaje recurrente                      | Elige una referencia autorizada o un Soul ID existente con permiso. Comprueba vestuario, ángulo, luz y continuidad de identidad.                                                                         |
| Imagen a video                            | Parte de un fotograma autorizado. Comprueba rol `start_image`, modo, duración y audio. Seedance 2.5 usa `omni_reference` para una imagen inicial.                                                        |

Elige el ID vigente con `catalog` y valida parámetros, valores, defaults y reglas con `model` y `quote`. Los parámetros fuera del flujo visual, la generación en lote, el entrenamiento de un Soul nuevo y las cotizaciones sin importe numérico quedan fuera de este adaptador. El registro guarda los parámetros efectivos calculados desde el esquema y la solicitud cotizada y enviada.

Crea una producción `demo-hibrida` con la plantilla `product-demo` y copia el [plan de ejemplo](examples/higgsfield-plan.json) a `productions/demo-hibrida/higgsfield-plan.json`. Antes de cotizar valida el permiso del prompt y registra el responsable y la autorización en `promptAuthorization`. Usa referencias de evidencia sin credenciales ni material privado innecesario.

Cada escena generativa o híbrida necesita `pricing` para cotizar. El ejemplo parte en `unverified` y bloquea la cotización hasta completar la revisión. El campo `unlimited` admite `available` si hay una opción gratuita apta, `unavailable` si no se ofrece o `unsuitable` si no cumple los requisitos. Documenta la comprobación real en `evidence`. Incluye en `alternatives` otro modelo distinto con sus propios `parameters`. La CLI valida y cotiza el modelo elegido y cada alternativa con el mismo prompt y referencias. Verifica el permiso para todos antes de cotizar. Solo el modelo elegido puede generarse. Si es más caro, completa `justification` con el motivo y muéstralo al usuario. Los ejemplos de la documentación no son comprobantes.

### Referencias y presupuesto

Para un medio ya alojado, anota el rol, UUID exacto y `authorization` con `workspace` (huella de `account`), `by` y `evidence`. Los roles posibles son `image_references`, `video_references`, `audio_references`, `start_image`, `end_image` y `custom_reference_id` para Soul. El esquema indica cuáles acepta el modelo. Para un archivo local, obtén permiso sobre los bytes, finalidad y workspace exactos antes de usar `higgsfield upload create RUTA` por separado. Registra el UUID que resulte y su autorización. El adaptador acepta UUIDs existentes porque la CLI oficial sube archivos automáticamente al usar rutas incluso durante una cotización. [Referencias en la CLI](https://github.com/higgsfield-ai/skills/blob/main/higgsfield-generate/references/media-inputs.md)

```sh
npm run production:higgsfield -- plan demo-hibrida
npm run production:board -- demo-hibrida
```

Revisa cada escena del [storyboard local](revision-y-edicion.md) con su responsable. Si cambia el plan privado o la producción, actualiza el tablero y resuelve las escenas pendientes. Para `quote`, `approve` y `submit` se exige aceptación creativa vigente. Si se retira o modifica, vuelve a revisar y cotizar. Las cotizaciones anteriores sin registro de revisión no sirven para autorizar envíos. La decisión creativa es independiente de los permisos sobre prompts, medios, gasto y entrega.

Solo si corresponde solicitar una cotización al proveedor, ejecuta en otra terminal el siguiente comando.

```sh
npm run production:higgsfield -- quote demo-hibrida
```

`plan` valida con archivos locales. `quote` presenta alternativas, total de la fase, saldo, porcentaje, compromisos previos y huella. La cifra que el usuario debe autorizar es el gasto **nuevo**. Para una prueba aislada, cotiza solo esa fase y deja las demás escenas en modo local. Usa `cumulativeIfApproved` para el máximo acumulado si se autoriza el total exacto. Si hay 15 créditos comprometidos y el usuario autoriza hasta 30 adicionales, el máximo acumulado es 45. El presupuesto aprobado cubre como máximo un intento por recurso de la cotización.

En `--by` registra a la persona que aprobó. En `--evidence` conserva la frase afirmativa literal del usuario que contiene el monto nuevo, por ejemplo la estructura «Autorizo hasta N créditos de Higgsfield». Se admiten también «Apruebo N créditos» o «Gasta N créditos» y decimales con coma o punto. Si la declaración es ambigua, pide precisión. En una fase de costo cero conserva el permiso de uso en `--evidence` y mantén el máximo acumulado anterior.

```sh
npm run production:higgsfield -- approve demo-hibrida --quote SHA256_COTIZACION --max-credits ACUMULADO --by USUARIO --evidence "DECLARACIÓN LITERAL"
npm run production:higgsfield -- submit demo-hibrida placa-luz --approval SHA256_APROBACION
npm run production:higgsfield -- ledger demo-hibrida
```

`submit` revalida esquema, aprobación, precio por recurso, límite acumulado y saldo. Se conserva como mínimo la reserva inicial de cada intento, o el costo documentado si es mayor. Los registros anteriores siguen disponibles para consulta y conciliación. Para nuevos envíos se exige la comparación y la aprobación vigente. Un fallo terminal confirmado con `status` o un rechazo registrado con `review` requiere cotización posterior, nueva autorización y `--retry ID_INTENTO`.

### Seguimiento y conciliación

```sh
npm run production:higgsfield -- status demo-hibrida ID_INTENTO
npm run production:higgsfield -- recover demo-hibrida ID_INTENTO --job UUID_TRABAJO --by OPERADOR --evidence REGISTRO
npm run production:higgsfield -- record-charge demo-hibrida ID_INTENTO --job UUID_TRABAJO --credits COSTO --transaction ID_RECIBO --by OPERADOR --evidence REGISTRO
```

Con una respuesta de creación perdida, conserva la reserva y detén los envíos. `recover` exige un trabajo cuyo modelo, parámetros y ventana temporal coincidan con el intento. Cuando el proveedor no devuelve parámetros comparables, la conciliación queda pendiente. La fecha, el modelo o una diferencia de saldo por sí solos no identifican un trabajo o un cargo.

Los movimientos ordinarios de la CLI no prueban la relación exacta con un trabajo. `record-charge` registra un recibo auditado por el operador con el ID del trabajo, ID del recibo, importe y referencia privada de evidencia. Si el trabajo está en estado terminal y el recibo certifica una liquidación ya reflejada en el saldo, el operador puede pasar `--settled` para liberar esa reserva del saldo actual. El límite de la producción sigue contando el compromiso histórico. La conciliación automática requiere una fuente fiable de cargos por trabajo.

El ledger vive en `~/.video-factory/higgsfield/HUELLA/ledger.json` y el bloqueo de proceso en `lock/`. Mantén el mismo perfil y equipo entre producciones. Tras un cierre abrupto, confirma que no quedaron procesos de Video Factory ni un subproceso de Higgsfield activo. El responsable puede retirar solo el directorio vacío del bloqueo, conservando el ledger, y conciliar los intentos reservados o desconocidos antes de continuar. El límite cubre procesos de Video Factory del mismo perfil y equipo. El proveedor puede cobrar actividad de otros clientes y cambiar el precio entre lectura y envío. La CLI no ofrece un tope atómico ni una clave de idempotencia verificada.

### Revisión, importación y render

```sh
npm run production:higgsfield -- stage demo-hibrida ID_INTENTO
npm run production:higgsfield -- review demo-hibrida ID_INTENTO --decision approved --sha256 SHA256_DESCARGA --by REVISOR --notes "Composición y derechos verificados"
npm run production:higgsfield -- import demo-hibrida ID_INTENTO --attach
npm run production:validate -- demo-hibrida
npm run production:preview -- demo-hibrida --scene demo
```

`stage` obtiene la URL vigente, descarga en el área privada de revisión y comprueba bytes, formato y códec con FFprobe y FFmpeg. Acepta PNG, JPEG, WebP y MP4 H.264 hasta 512 MiB desde CDN HTTPS admitidos. Abre el archivo local, revisa imagen, continuidad, movimiento y derechos. Registra `approved` o `rejected` con el SHA-256 de los bytes revisados. Si el enlace expiró y no hay descarga, consulta con el responsable del workspace y conserva el trabajo y la reserva.

`import` comprueba la huella, copia a `public/productions/ID/higgsfield/` y actualiza `assets` de forma atómica. `--attach` asocia una escena disponible y exige duración suficiente. Evita editar el manifest mientras corre la importación. El registro `productions/ID/higgsfield-private/<asset.file>.json` conserva prompt, referencias, parámetros, licencia, ID, revisión y costo documentado. El manifest guarda el ID de trabajo, checksum y metadatos de procedencia. El plan, la procedencia privada y las descargas quedan fuera de Git. Conserva un respaldo de la carpeta de medios junto al manifest y restaura sus mismas rutas relativas para reproducir la pieza en otro equipo. Remotion funciona con el recurso local sin sesión, clave ni URL de descarga.

Para cotizar un recurso nuevo usa un ID libre en el manifest. Si la producción ya tiene el resultado admitido, incorpora su reutilización como decisión local en el siguiente plan.

### Skills oficiales

Verificadas en Codex las nueve skills instaladas en versión 0.14.0. `npx skills add higgsfield-ai/skills` es la ruta oficial. Claude Code puede usar el plugin del mismo repositorio. Usa las guías para elegir técnicas y consultar modelos. El envío de una producción pasa por el plan y límite de Video Factory. [Instalación de skills](https://github.com/higgsfield-ai/skills/blob/main/INSTALL.md)

| Skill                                                                                                            | Ámbito                                          |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [higgsfield-generate](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-generate)                     | Catálogo, prompts y referencias para generar.   |
| [higgsfield-soul-id](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-soul-id)                       | Identidades y Soul IDs reutilizables.           |
| [higgsfield-product-photoshoot](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-product-photoshoot) | Fotografía comercial y modos de toma.           |
| [higgsfield-brandkit](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-brandkit)                     | Sistemas y materiales de identidad.             |
| [higgsfield-marketplace-cards](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-marketplace-cards)   | Visuales comerciales de catálogo.               |
| [higgsfield-faceless-video](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-faceless-video)         | Piezas narradas sin presentador.                |
| [higgsfield-video-explainer](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-video-explainer)       | Entrada de compatibilidad de video explicativo. |
| [higgsfield-youtube-thumbnail](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-youtube-thumbnail)   | Miniaturas y portadas.                          |
| [higgsfield-websites](https://github.com/higgsfield-ai/skills/tree/main/higgsfield-websites)                     | Sitios y aplicaciones.                          |

La validación inicial usa operaciones reales sin cargo y fixtures de envío, recuperación, recibos y video local. El primer envío real y su conciliación esperan presupuesto específico aprobado.
