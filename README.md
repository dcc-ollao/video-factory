# Video Factory

Estudio audiovisual local basado en Remotion. Un kit de marca y un manifest por producción definen las escenas, el montaje y los recursos. Codex o Claude Code pueden convertir un brief en una pieza que se previsualiza en Studio y se exporta como MP4.

![Remotion Studio con la escena Interfaz en acción en el fotograma 388 y las cinco escenas del montaje en la línea de tiempo](docs/readme/studio.png)

*La línea roja marca el fotograma 388 del [showreel](productions/video-factory-showreel/manifest.json). La escena `interfaz` comienza en el 265. Si la abres por separado, el mismo instante corresponde al fotograma 123.*

## Del guion a la entrega

```mermaid
flowchart TD
    A["Brief y guía de marca"] --> B["Revisión de estilo y storyboard"]
    B --> C["Manifest con escenas, tiempos y recursos"]
    D["Kit de marca"] --> E["Validar y registrar composiciones"]
    C --> E
    E --> F["Revisar en Remotion Studio"]
    F -->|Ajustar| C
    F -->|Exportar| G["Render MP4"]
    G --> H["Revisar fotogramas y comprobar el archivo"]
```

[Root.tsx](src/Root.tsx) registra tanto el montaje como sus escenas. [La línea de tiempo](src/contracts/timeline.ts) descuenta cada transición una vez. En la demo, las cinco escenas suman 800 fotogramas y las cuatro transiciones solapan 50. Quedan **750 fotogramas**, equivalentes a 25 segundos a 30 FPS.

## Empezar

Instala Node.js 22.13 o superior de la rama 22, npm y Git. Instala FFmpeg y FFprobe y verifica que estén en PATH. El control de Studio usa Microsoft Edge en Windows y Chrome en macOS. La primera compilación o el primer render pueden descargar el navegador y los binarios públicos que usa Remotion.

```sh
npm ci
npm run production:style -- check video-factory-showreel
npm run production:validate -- video-factory-showreel
npm run dev
```

Abre la dirección local que imprime Studio y selecciona `video-factory-showreel`. Con el puerto por defecto, abre [la composición del showreel](http://localhost:3000/video-factory-showreel). Hay seis muestras ejecutables en **Plantillas** y composiciones aisladas dentro de la carpeta de cada producción. Edita el manifest en el repositorio y observa el resultado en Studio. Reinicia Studio si una producción recién creada tarda en aparecer. En PowerShell usa `npm.cmd` en los ejemplos con argumentos después de `--`.

En el contador de la línea de tiempo, escribe `388` y pulsa Enter para reproducir la captura. La demo usa el formato vertical de 1080 × 1920. El [informe de calidad](productions/video-factory-showreel/quality.md) describe el render y la revisión.

Para validar el estudio completo, ejecuta `npm run check` y `npm test`. La comprobación global incluye producciones con recursos privados que [Git excluye](.gitignore). Si faltan en una copia nueva, usa la validación específica de la demo para explorarla. Para trabajar en las demás producciones, recupera sus recursos autorizados en las rutas del manifest y repite la comprobación global.

## Pedir una producción

**Todos los reels parten con 0 créditos autorizados.** Se prioriza Unlimited a costo cero verificado y se comparan modelos. Solo el usuario puede aprobar expresamente el monto por proveedor y fase. Aprobar el guion, el storyboard o la producción deja el presupuesto en cero. [Regla de gasto](docs/provider-integration.md#regla-de-gasto)

> Crea un reel de 12 segundos para mostrar cómo se exporta un informe. Usa un kit aprobado, mi captura local y subtítulos en español. Presupuesto externo cero. Enséñame la escena de producto en Studio antes del render final.

Indica marca, objetivo, audiencia, mensaje, plataforma, duración y recursos autorizados. Añade el cierre esperado, las restricciones y quién aprueba la vista previa. El agente puede empezar con una plantilla y ajustar el manifest o crear nuevas escenas en React cuando el brief lo requiera.

**Antes de cualquier reel**, completa la [revisión obligatoria de estilo](docs/production-workflow.md#revisión-obligatoria-de-estilo). La persona o agente que prepara el reel lee la guía y registra una cita y una decisión para ese ID. En el ejemplo, sustituye CLAVE por el valor que devuelve la lectura.

```sh
npm run production:style -- read informes --brand video-factory
npm run production:style -- confirm informes --brand video-factory --key CLAVE --by "Codex" --reference "Usar frases breves y activas." --apply "Presentar la exportación con un verbo por pantalla y señalar en rojo dónde guardar el informe."
npm run production:new -- informes --template product-demo --brand video-factory --format vertical --fps 30
npm run production:validate -- informes
npm run production:preview -- informes --scene demo --frame 60
npm run production:render -- informes --scene demo --frames 30-59
npm run production:qa -- informes --scene demo --frames 30-59
npm run production:render -- informes --crf 18
```

La CLI crea `productions/informes/manifest.json`, el brief, el storyboard, el registro de decisiones y el informe de calidad. Edita `headline`, `copy`, `assetIds` y `durationFrames` de cada escena. Mantén en orden el storyboard y recalcula la duración total como la suma de escenas menos solapamientos. Los rangos incluyen ambos extremos y parten en cero. Con `--scene` el rango usa el tiempo local de la escena, sin cortes adyacentes. Sin `--scene` usa el montaje y conserva sus transiciones y mezcla.

Para revisar una captura usa `production:preview -- ID --frame N`. Usa `--frames N-M` para un clip de previsualización a resolución reducida. `production:render` conserva el preset y guarda el MP4 en `output/`. El CRF predeterminado es 18 y la concurrencia es 3. `npm run render` genera `output/video-factory-showreel.mp4`.

| Plantilla             | Estructura inicial                          |
| --------------------- | ------------------------------------------- |
| `saas-launch`         | Promesa, interacción de producto y cierre   |
| `product-demo`        | Dispositivo, acción y lectura del resultado |
| `instagram-reel`      | Gancho, golpe tipográfico y firma           |
| `corporate`           | Propósito, práctica y cierre de equipo      |
| `technical-explainer` | Entrada, flujo y observabilidad             |
| `logo-reveal`         | Revelado de identidad y firma               |

Formatos disponibles en `--format`:

| Preset       | Resolución  |
| ------------ | ----------- |
| `vertical`   | 1080 × 1920 |
| `horizontal` | 1920 × 1080 |
| `square`     | 1080 × 1080 |
| `feed`       | 1080 × 1350 |
| `uhd`        | 3840 × 2160 |

Cada preset admite 24, 25, 30 y 60 FPS. Los márgenes están en [presets.ts](src/contracts/presets.ts) y se pueden ajustar con `safeArea`.

## Incorporar una marca oficial

Copia [el kit base](brands/_template/kit.json) a `brands/<id>/kit.json` y usa el mismo `id` en el archivo y la carpeta. [Nemi](brands/nemi/kit.json) y [Satoru Tech](brands/satoru-tech/kit.json) ya tienen kits oficiales con logos, fuentes locales y reglas de contraste. Brif sigue provisional. Al recibir la identidad aprobada, actualiza audiencia, propuesta, tono, tokens, recursos y restricciones. Cambia `status` a `official` solo con esa aprobación. La demo usa el kit propio `video-factory`.

Guarda logos y fuentes licenciadas en `public/brands/<id>/`. Declara cada logo en `logos` con `variant`, `file` y `alt`. Las escenas de firma buscan la variante `ink`, `paper` o `accent` según su fondo y usan la primera variante si no hay coincidencia. Conserva la fuente y el permiso de uso del logo en el registro de marca. Agrega fuentes locales como `fontFiles` y apunta `tokens.displayFont` y `tokens.monoFont` al nombre de familia elegido. Mantén los pesos y la licencia declarados. El siguiente fragmento muestra las entradas de un kit.

```json
{
  "logos": [
    {
      "variant": "ink",
      "file": "logos/firma-clara.svg",
      "alt": "Marca aprobada"
    }
  ],
  "fontFiles": [
    {
      "family": "Fuente de marca",
      "file": "fuentes/Marca.woff2",
      "weight": "200 800",
      "license": "Licencia proporcionada por la marca"
    }
  ]
}
```

Elige el kit con `--brand <id>` y ejecuta `npm run production:validate`. Manrope Variable e IBM Plex Mono se distribuyen en dependencias fijadas y se cargan localmente. Cada tipografía de terceros conserva las condiciones de su propia licencia.

## Recursos y revisión

Importa una grabación local y agrega la entrada que imprime el comando a `assets` en el manifest. Referencia su ID en `assetIds` de una escena de producto.

```sh
npm run production:import -- informes --asset captura --kind video --file "./grabacion.mp4" --source "Grabación autorizada del producto" --license "Uso aprobado para informes"
```

`npm run production:providers` muestra los recursos disponibles y las integraciones pendientes. `npm run production:qa -- ID` inspecciona el archivo técnico y genera un informe, fotogramas y hojas de contacto. Con Studio encendido, `npm run studio:qa` automatiza la verificación del showreel y el acceso a las muestras. `npm run production:smoke` prueba creación, importación, fuente, subtítulo y render parcial con un recurso sintético.

### Storyboard, edición y pilotos locales

Ejecuta `npm run production:tools -- doctor` para revisar el entorno y `npm run production:board -- ID` para abrir el [storyboard local](http://127.0.0.1:4317/). Permite comparar versiones, comentar y aprobar escena por escena. La cotización de una producción requiere una revisión creativa vigente.

Consulta la [guía de revisión y edición](docs/revision-y-edicion.md) para preparar tomas de una grabación, transcribir en local, añadir planos de apoyo, mezclar música, exportar subtítulos y FCPXML, renderizar cambios o repartir fotogramas entre trabajadores. Incluye dependencias opcionales, límites de los pilotos y ejemplos.

### Revisión y entrega local

Para revisar una pieza completa, inicia `npm run dev` y ejecuta en otra terminal los comandos siguientes. Sustituye `ID` por la producción. El puerto se puede indicar en `studio:qa` con `--url`.

```sh
npm run studio:qa -- --production ID
npm run production:render -- ID
npm run production:qa -- ID
npm run --silent production:status -- ID
npm run production:deliver -- ID --dry-run
```

El estado muestra las restricciones del manifest, el costo externo registrado en las ejecuciones locales, los informes vigentes y los motivos que impiden entregar. El último comando termina con error mientras quede un bloqueo. La [guía de aceptación](docs/production-workflow.md#aceptación-y-entrega-local) explica cómo registrar una decisión humana sobre una versión concreta. Los renders de trabajo siguen disponibles durante la revisión.

Ejecuta `npm run regression` para comprobar las reglas, el inspector en Chromium, el showreel y una producción sintética sin los PNG privados de Nemi ni credenciales. Para verificar todos los archivos del estudio usa `npm run check` con los recursos locales presentes.

### Higgsfield para recursos generativos

`npm run credits` actualiza el informe local `output/higgsfield/credits.md` de los 1.000 créditos mensuales con la última lectura, los vencimientos y las reservas por marca. Funciona sin sesión de la CLI. La [consulta diaria de solo lectura](docs/provider-integration.md#seguimiento-mensual) necesita la sesión de la web en el equipo que la ejecuta. El historial queda fuera de Git.

Video Factory puede adquirir imágenes y clips con la CLI oficial de suscripción. Elige por escena entre recursos locales, generativos o híbridos. Cotiza los parámetros y referencias autorizados, confirma el máximo acumulado en créditos y revisa los archivos antes de incorporarlos al manifest. Remotion renderiza con los archivos locales.

```sh
npm run production:higgsfield -- account
npm run production:higgsfield -- catalog --kind image
npm run production:higgsfield -- live-check
```

La [guía de Higgsfield](docs/provider-integration.md#higgsfield-cli) incluye instalación, comandos, permisos de referencias, conciliación y un [plan completo](docs/examples/higgsfield-plan.json). Las verificaciones iniciales usan cotizaciones reales sin cargo y fixtures para las operaciones que requieren créditos.

Antes de un uso comercial, revisa si la organización califica para la licencia gratuita de Remotion. Su página oficial indica que aplica a personas y empresas de hasta tres integrantes bajo sus condiciones. Las organizaciones que no califican requieren licencia de empresa. [Licencias y condiciones de Remotion](https://www.remotion.dev/pricing)

Lee el [flujo de producción](docs/production-workflow.md), la [guía creativa](docs/creative-guidelines.md), los [estándares de calidad](docs/quality-standards.md) y la [arquitectura](docs/architecture.md) para editar o ampliar el sistema.
