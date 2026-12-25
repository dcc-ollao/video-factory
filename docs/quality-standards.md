# Estándares de calidad

## Pruebas deterministas

| Comando                       | Verificación                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`               | TypeScript, ESLint, manifests, marcas y existencia de recursos declarados                                                   |
| `npm test`                    | Reglas de Zod, combinaciones de formatos/FPS, referencias, solapamientos y selección                                        |
| `npm run production:smoke`    | Crear una producción temporal, importar video sintético, usar fuente y subtítulo, renderizar un still y clip, y comprobarlo |
| `npm run studio:qa`           | Chromium abre Studio, avanza un fotograma, busca muestras y comprueba posición y desbordes de elementos marcados            |
| `npm run production:qa -- ID` | FFprobe y FFmpeg inspeccionan el MP4, su integridad, fotogramas casi negros y audio                                         |

Para el control de Studio inicia `npm run dev`. Pasa `--url http://localhost:3005/` si cambió el puerto. El script bloquea solicitudes externas en la página de prueba. Puede usar un ejecutable Chromium alternativo si se define `VF_CHROME_PATH` en el entorno. La comprobación de layout usa las cajas marcadas en los componentes y el ancho de las líneas tipográficas. Cubre los fotogramas muestreados. La revisión visual cubre recortes de arte, jerarquía, solapes deliberados, contraste y continuidad.

La QA técnica verifica el contenedor y que exista un stream H.264 con las dimensiones, los FPS, la duración y el recuento de fotogramas declarados. Decodifica todo el archivo con errores fatales. Los detectores marcan la presencia de un fotograma casi negro cuando aproximadamente el 98 % de la imagen cae bajo los umbrales establecidos. Para audio inspecciona AAC, duración, silencios que ocupan al menos 0,8 s de una pista audible y nivel extremo. El umbral de -50 LUFS detecta audio ausente o silencioso. Si el tramo audible dura menos de 400 ms se usa el umbral de -50 dBFS de pico, porque la ventana integrada EBU de 400 ms no se completa. Un pico real por encima de -0,1 dBFS marca riesgo inmediato de recorte. Para publicación registra además el objetivo de mezcla indicado en el brief y evalúa ruido, balance e intención. Los cortes a negro y silencios intencionales requieren revisión y registro explícitos.

## Revisión con visión

Los resultados de QA incluyen `report.json`, `ffprobe.json`, `decode.log`, PNGs y hojas de contacto. Lee el índice de `report.json` para asociar cada imagen con su fotograma de origen. Revisa el inicio, el cuerpo y el cierre de cada escena. Compara los fotogramas antes, durante y después de cada transición. Para estudiar un detalle en tamaño nativo, extrae el fotograma desde el MP4 o amplía en Studio.

Anota ajuste, fotograma, causa y próxima comprobación. Repite el render y la QA proporcional al cambio. El informe automático deja la revisión visual pendiente. Escribe su resultado real y su alcance en el `quality.md` de producción.

## Cobertura mínima y repetibilidad

El muestreo incluye ambos lados de cada corte directo, tres muestras de cada transición, los extremos de cada subtítulo y muestras internas por escena. En un intervalo, `sourceFrame` sigue el montaje y `renderFrame` parte de cero. El informe técnico añade el centro del intervalo. Los tiempos de los subtítulos excluyen el extremo final.

Studio espera la carga de fuentes en cada muestra. Marca la escena con `data-vf-scene`, su contenedor con `data-vf-safe-area` y cada bloque de texto con `data-vf-safe`. Cada línea de título lleva `data-vf-fit="line"`. El inspector comprueba límites, ancho y saltos de línea, y registra el tamaño de letra estimado a 360 px de ancho. Para cada escena exige una muestra fuera de los solapamientos con las líneas declaradas y el texto secundario visibles. Una entrada animada puede empezar vacía. Las plantillas y las demás escenas no aportan cobertura a la escena estudiada. Contraste sobre fotografía, contenido de capturas, intención de la mezcla y lectura en un teléfono real requieren revisión.

`npm run regression` ejecuta TypeScript, ESLint, Vitest, pruebas de desborde en Chromium, validación del showreel y smoke con FFmpeg. Los casos de entrega utilizan un patrón de prueba y un informe de Studio simulado en una producción temporal. La QA real de Studio se ejecuta aparte. Las pruebas de proveedor emplean dobles locales.

## Procedencia y registro de ejecución

`production:import` exige origen y licencia. Verifica extensión, contenedor, tipo de pista y decodificación de medios con FFprobe y FFmpeg locales. Para SVG realiza una comprobación estructural limitada. Usa siempre archivos de confianza. Copia sin reemplazar y devuelve `provenance.sha256`. Conserva la huella al agregar la entrada al manifest. Los archivos antiguos sin huella admiten revisión interna. Para entregar, verifica su procedencia e incorpora la huella de los bytes autorizados. Las generaciones de Higgsfield conservan su revisión y `generation.sha256` obligatorios. Una discrepancia bloquea la validación.

Cada validación individual, importación local, preview, render, QA del MP4 y QA de Studio registra `output/runs/ID/UUID/run.json`. Incluye fechas, duración, operación, alcance, versión del entorno, estado de Git, entradas y resultado. La huella de versión cubre el manifest, la marca y sus archivos, los recursos, el código de la pieza, el motor, las reglas de control, el lockfile y la documentación editorial. `quality.md` y `output/` quedan fuera para poder anotar resultados sin invalidar el montaje. El registro conserva las huellas de fuente y licencia y omite prompts y credenciales. Los informes de Studio y de QA conservan el identificador de ejecución. Las capturas del MP4 llevan sus propias huellas.

El costo de cada comando local cubre las llamadas de generación efectuadas por ese comando. El consumo del agente queda en `null` cuando se desconoce. Un crédito histórico confirmado por trabajo se informa por separado. Conserva los importes agregados sin desglose en el registro de decisiones. La conciliación del proveedor sigue en su propio libro de créditos. Un intento completo fallido o interrumpido bloquea la entrega hasta repetir con éxito el control afectado. Consulta el [flujo de aceptación](production-workflow.md#aceptación-y-entrega-local) antes de copiar el archivo de entrega.
