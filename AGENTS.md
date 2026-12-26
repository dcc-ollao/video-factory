# Video Factory

Este repositorio convierte briefs en videos editables con Remotion. Usa Node, React, TypeScript estricto, Zod, FFmpeg y FFprobe. Empieza con [README](README.md) y aplica [el flujo de producción](docs/production-workflow.md) al crear o editar una pieza.

## Regla de gasto para todos los reels

El presupuesto inicial es **0 créditos por proveedor**. Aplica esta regla a todas las marcas, producciones nuevas o en curso, pruebas, variantes, reintentos y encargos en cola. Rige para web, CLI, MCP, scripts, skills y colaboradores.

1. Reutiliza recursos y resuelve localmente lo que se pueda. Para generar, **prioriza Unlimited**. Verifica el costo de 0 créditos con el modelo y los ajustes finales en el canal que vas a usar. Si el precio es incierto, detente. Nunca cambies automáticamente a una opción de pago.
2. **Compara los precios vigentes de al menos dos modelos aptos** para la misma tarea. Presenta costo por toma, cantidades, total nuevo por proveedor, impacto en el saldo y motivo de cualquier opción más cara. Registra la comprobación de Unlimited. [Procedimiento](docs/provider-integration.md#regla-de-gasto).
3. **No gastes ni un crédito hasta que el usuario apruebe explícitamente el monto** para ese reel, proveedor y alcance. «Dale», «créalo», elegir un proveedor, aprobar la dirección creativa o haber recibido un presupuesto no autorizan gasto. Solo el usuario aprueba. No firmes por él, inventes una cita, deduzcas un límite ni uses ejemplos como autorización. Guarda su declaración literal en privado. Si cambia el alcance, sube el precio o se requiere repetir, vuelve a cotizar y solicita el nuevo monto antes de enviar. No reutilices sobrantes ni autorices compras o recargas.

## Revisión obligatoria antes de cada reel

1. Antes de proponer el concepto, escribir el guion, crear la producción o generar recursos, identifica la marca y asigna un ID nuevo a cada reel. Lee el kit y la guía completa con `npm run production:style -- read ID --brand MARCA`. Revisa [Nemi](brands/nemi/reels.md) para su humor, ritmo y voz de los dos primeros reels o [Satoru Tech](brands/satoru-tech/reels.md) para su tono, paleta y tipografía. Para otras marcas exige su propia `brands/<marca>/reels.md`.
2. Registra tú mismo la revisión con [`production:style -- confirm`](docs/production-workflow.md#revisión-obligatoria-de-estilo). Incluye tu identidad real como revisor, una cita de la guía y la decisión concreta que aplicarás a este reel. Trasládala al brief. No atribuyas la revisión al usuario ni simules una aprobación. Si falta una guía, el registro es inválido o cambió la guía, detén la generación hasta resolverlo.
3. Comprueba `npm run production:style -- check ID` antes de reanudar un reel, pedir imágenes, voz o video mediante herramientas externas, renderizar una variante o exportar. Usa el mismo control para escenas, pruebas, encargos en cola y montajes personalizados. No reutilices la revisión de otra pieza ni uses plantillas, cambios de formato o scripts externos para eludirla. La revisión de estilo es independiente de los permisos de gasto, derechos, entrega y publicación.

## Producción y calidad

- Usa [el catálogo](templates/catalog.ts) para empezar y amplía `src/compositions/scenes/` cuando un brief lo requiera. Comparte sistemas visuales en `src/components/` y usa tiempos y easing en `src/animation/`.
- Conserva `productions/<id>/manifest.json` como fuente de verdad del montaje. Actualiza brief, storyboard, decisiones y calidad dentro de la misma carpeta. El tiempo se expresa en fotogramas y se resta cada solapamiento saliente una vez.
- Lee `brands/<id>/kit.json` para los tokens, restricciones y procedencia del trabajo. Coloca recursos en `public/productions/<id>/` y recursos compartidos autorizados en `public/brands/<id>/`. Registra fuente, licencia y parámetros en los contratos. Los kits de Nemi y Satoru Tech son oficiales. Brif sigue provisional. La aprobación de marca es independiente de la aprobación del montaje.
- Abre Studio con `npm run dev`. Edita JSON o React en origen. Usa `production:preview` o `production:render` con `--scene` o un intervalo para revisar cambios acotados. Vuelve a revisar las transiciones afectadas en el montaje.
- Ejecuta `npm run check`, `npm test`, el render pertinente y `production:qa`. Inspecciona fotogramas y contactos en visión. Usa [calidad](docs/quality-standards.md) para registrar cobertura, resultados y trabajo pendiente.
- El presupuesto externo predeterminado es cero. Para Higgsfield usa el [flujo de suscripción](docs/provider-integration.md#higgsfield-cli) y un plan local, generativo o híbrido por escena. Antes de cotizar registra el permiso del prompt y de cada UUID de referencia. Autoriza archivos exactos antes de transferirlos. Antes de crear un trabajo verifica el máximo de créditos aprobado para el plan y workspace. Concilia cualquier envío ambiguo por ID y revisa los bytes antes de importar.
- Mantén el plan y la procedencia privada de Higgsfield fuera de Git y Studio. El manifest y `public/productions/` contienen los datos y recursos locales para el montaje. Conserva los renders y evidencias en `output/`.
- Antes de presupuestar una toma, revisa `npm run credits` y el [ciclo de Higgsfield](docs/provider-integration.md#seguimiento-mensual). Los 1.000 créditos son compartidos. Si falta la lectura, es antigua o se cerró el ciclo, verifica en la suscripción el saldo mensual y el reinicio. Registra solo valores observados. Separa las reservas locales del consumo global. El seguimiento nunca autoriza compras, generaciones ni recargas.
- Usa las [seis especialidades](agents/README.md) como guías operativas. El agente principal integra las decisiones y la aceptación. Delega con capacidades nativas cuando haya trabajo independiente y una ventaja concreta, según las instrucciones aplicables. Coordina los límites de edición y conserva la identidad de quien hizo la revisión.

El [contrato de arquitectura](docs/architecture.md) y las [decisiones](docs/decisions/) explican el diseño. Actualiza una fuente de verdad existente cuando cambies un contrato, comportamiento operativo o restricción durable.

## HAES repository workflow

- Use focused, read-only Luna exploration for independent repository questions. Give each explorer the Git root, branch or commit, scope, relevant instructions and knowledge entry points. Ask for findings with file or symbol references, executed checks and open questions. Verify release-critical claims against source, tests or CI.
- Use the installed HAES plan and native evidence for explicit repository initialization or maintenance. Preserve existing knowledge maps and project instructions. Use disjoint ownership for implementation and inspect the final diff and test results from the same candidate.
- For an authorized release, resolve the existing production workflow, repository, destination and exact commit. Preserve unrelated working-tree changes. Track the workflow for that commit through completion and verify the production target where the project documents a smoke check. Record the commit, run URL, result and any blocked verification.
