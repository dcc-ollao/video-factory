# Calidad del showreel

## Verificado en Windows

El render local está en [output/video-factory-showreel.mp4](../../output/video-factory-showreel.mp4). FFprobe y FFmpeg verificaron MP4 H.264, 1080 × 1920, 30 FPS, 750 fotogramas y 25,000 s de video. La mezcla es AAC estéreo. Midió −20,5 LUFS integrados y −2,5 dBFS de pico verdadero. La decodificación completa no registró errores, fotogramas casi negros ni silencios prolongados en la pista declarada.

SHA-256 del MP4 revisado `73598e058ecaf1d211456fa6c4469af316a3a41a962fdc358bc0e4077dc91352`.

| Control                             | Resultado                                                                                                                                  | Evidencia                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| TypeScript, ESLint, kits y manifest | Pasó                                                                                                                                       | `output/evidence/check.log`                                                                                  |
| Vitest                              | 13 pruebas pasaron                                                                                                                         | `output/evidence/test.log`                                                                                   |
| Studio y layouts                    | 119 muestras entre showreel y seis plantillas. Cero errores de página o desbordes en elementos marcados                                    | `output/evidence/studio-smoke.log` y `studio-layout.json`                                                    |
| Producción de prueba                | Creación, validación, importación de video sintético, WOFF2, subtítulo, imagen de vista previa, clip reducido, render de 9 fotogramas y QA | `output/evidence/production-cli-smoke.log`                                                                   |
| Tramo breve con audio               | Pasó en 3 fotogramas y 0,100 s. Se usó el pico para evaluar presencia de audio                                                             | `output/evidence/short-audio-qa.log`                                                                         |
| Render completo                     | Pasó con `npm run render`                                                                                                                  | `output/evidence/showreel-render.log`                                                                        |
| Chequeo multimedia                  | Pasó                                                                                                                                       | `output/evidence/media-qa.log` y [QA técnica](../../output/qa/video-factory-showreel/run-5BhkGb/report.json) |

El control de Studio bloqueó una consulta externa de la propia aplicación a `bugs.remotion.dev`. La composición, las fuentes y el audio cargaron con las solicitudes externas bloqueadas.

## Revisión visual efectuada

Se abrieron las tres hojas de contacto y se inspeccionaron 30 fotogramas, con inicio, cuerpo y cierre de cada escena. Las muestras incluyen los cortes y sus inmediaciones en 121/128/134, 264/271/277, 438/446/453 y 595/602/608.

En la primera pasada, el contorno de la señal y los valores perdían presencia en escala móvil. Se reforzaron la curva, sus referencias y la tipografía de los valores. La apertura subió para separar la retícula de la línea de lectura inferior. El segundo recorrido mostró títulos completos en los tiempos de lectura, recortes deliberados durante los revelados y continuidad de la apertura en el cambio a firma. La interfaz y las métricas conservan los avisos de ejemplo. No se observaron recortes accidentales en las muestras.

[Hoja 1](../../output/qa/video-factory-showreel/run-5BhkGb/contact-01.png) · [Hoja 2](../../output/qa/video-factory-showreel/run-5BhkGb/contact-02.png) · [Hoja 3](../../output/qa/video-factory-showreel/run-5BhkGb/contact-03.png) · [Registro visual](../../output/evidence/visual-qa.md)

## Pendiente

La escucha crítica en altavoz de móvil, la ejecución en macOS y la aceptación humana están pendientes. La inspección visual cubrió fotogramas muestreados. El análisis técnico decodificó el archivo completo.
