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
