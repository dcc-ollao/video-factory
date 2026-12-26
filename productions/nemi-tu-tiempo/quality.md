# Calidad · Nemi · Tu tiempo también cuenta

## Fase 1 · Revisión local en Mac

Estado `preview` con kit `provisional`. El [MP4 de revisión](../../output/nemi-tu-tiempo.mp4) tiene SHA-256 `701d28dec0666e66b89da5aa3056e1dbc7c9fa5f220f4d6a31260064750569fd`. Los dos renders completos de esta fase produjeron la misma huella. Se reutilizaron los cuatro recursos del manifest y los archivos del kit. El costo incremental de generación fue de **0 créditos**. La variación histórica de un crédito por las dos fotos permanece registrada en [decisiones](decisions.md).

- Pasaron `npm run check` y `npm run regression`, incluidas 36 pruebas, una prueba de desbordes en Chromium y el render parcial sintético. La aprobación positiva se probó exclusivamente con un montaje temporal.
- [Studio](../../output/runs/nemi-tu-tiempo/fc268d58-6bd8-4673-8442-3f5980575cba/studio-layout.json) registró 101 mediciones de elementos en 34 muestras de Nemi y otras 90 muestras de plantillas. Las seis escenas tuvieron al menos tres muestras propias con título y texto secundario cuando correspondía. Sin desbordes detectados. El cuerpo menor equivale a unos 12,7 px en un ancho de 360 px.
- El [registro del render](../../output/runs/nemi-tu-tiempo/1ef02c53-0954-4cad-95ef-30daac4ea0d4/run.json) y la [QA de medios](../../output/qa/nemi-tu-tiempo/run-rJZ4Ay/report.json) corresponden a la misma versión. H.264 a 1080 × 1920, 30 FPS, 720 fotogramas, 24 s. Audio AAC estéreo a 48 kHz, −18,8 LUFS y pico verdadero de −3,5 dBFS. Sin cuadros casi negros ni silencios prolongados detectados.
- Comparación de los 720 fotogramas con la copia de fase 0 en Mac mediante [SSIM](../../output/evidence/mac/phase1/ssim.log) de 0,999902. El [audio decodificado](../../output/evidence/mac/phase1/hashes.log) coincide byte a byte. Los MP4 difieren.
- Revisión de 35 capturas en [contacto 1](../../output/qa/nemi-tu-tiempo/run-rJZ4Ay/contact-01.png), [contacto 2](../../output/qa/nemi-tu-tiempo/run-rJZ4Ay/contact-02.png) y [contacto 3](../../output/qa/nemi-tu-tiempo/run-rJZ4Ay/contact-03.png). Los titulares se leen completos en f52 y f153. La agenda se distingue en f282 y la condición sobre el cobro está visible en f420. En f607 termina el recordatorio y f608 empieza el fondo claro del cierre. La firma aparece progresivamente y la URL se lee en f669, f697 y f719.
- La [simulación de entrega](../../output/evidence/mac/phase1/gate.log) quedó bloqueada. Se requiere confirmar la oferta de abonos para esa audiencia, validar la marca y el montaje, revisar derechos, evaluar imagen y escucha en un teléfono y registrar la autorización final. No se emitió ninguna aprobación humana. [Estado de la revisión](../../output/evidence/mac/phase1/status.json).

## Corte final · Alternativa A

El [máster MP4](../../output/nemi-tu-tiempo/nemi-tu-tiempo-final.mp4) usa dos fotografías Higgsfield de Seedream 5.0 Flash, las máscaras y el parallax de Remotion, la agenda oficial de demostración, el wordmark de Nemi y una banda sonora original sin locución.

- `npm run check` validó TypeScript, ESLint, cinco kits y dos producciones. Pasaron las 26 pruebas de `npm test`.
- FFprobe verificó H.264 progresivo a 1080 × 1920, 30 FPS y 720 fotogramas en 24,000 s. FFmpeg decodificó el archivo completo sin errores y procesó los 720 fotogramas a 14,6 veces tiempo real con un hilo de decodificación. El audio AAC estéreo a 48 kHz midió −18,8 LUFS integrados y −3,5 dBFS de pico verdadero. El detector registró cero fotogramas casi negros y cero silencios de 0,8 s o más.
- La comparación del audio decodificado con la banda original entregó similitud superior a 0,9998 en las seis escenas y diferencias de nivel inferiores a 0,022 dB. La verificación valida la pista y su alineación en el MP4. La escucha física en un teléfono queda pendiente.
- La revisión primaria y una segunda revisión visual independiente inspeccionaron 33 muestras. En f52 y f153 se conservan contraste, rasgos y contornos de la silla. En f92, f203, f348 y f480 las máscaras aclaran el cambio de escena sin duplicar elementos. En f282 se distingue la agenda de demostración. El condicional de f420 se lee completo a 390 px de ancho. El logo y la invitación permanecen visibles al cierre.
- Edge reprodujo los 24 s de principio a fin en una ventana emulada de 390 px, con cero esperas de búfer. Contó 36 cuadros descartados en dos pasadas del máster y en el animatic usado como control. La prueba confirma que ambos archivos se reproducen hasta el final. La fluidez en un dispositivo físico queda pendiente.
- Se revisaron los PNG maestros antes de importarlos y se verificó su SHA-256 después. El manifest vincula cada foto y el registro privado conserva su prompt y parámetros. La variación agregada del saldo fue de 1 crédito, dentro de los 2 autorizados.

### Evidencia del corte final

- [Storyboard del máster](../../output/nemi-tu-tiempo/final-storyboard.png)
- [Informe técnico y muestras de las seis escenas](../../output/qa/nemi-tu-tiempo/run-25b9iN/report.json)
- [Reproducción a escala móvil](../../output/nemi-tu-tiempo/reproduccion-movil.json) y [control con el animatic](../../output/nemi-tu-tiempo/reproduccion-movil-control-animatic.json)
- [Comparación de la banda sonora](../../output/nemi-tu-tiempo/verificacion-banda-sonora.json)
- [Conciliación de créditos](../../output/nemi-tu-tiempo/evidencia-cargos-a.json)

El texto del abono refleja que el cobro depende de su configuración. La disponibilidad para la audiencia de Nemi debe confirmarse antes de publicar.

## Animatic de aprobación

El informe y las hojas del animatic se conservan como referencia histórica. La ruta de trabajo del MP4 contiene el último render local. La composición editable se abrió en [Remotion Studio](http://localhost:3000/nemi-tu-tiempo). En esta etapa se cotizaron las dos alternativas con un saldo constante.

- `npm run check` validó TypeScript, ESLint, cinco kits y dos producciones. Pasaron las 26 pruebas de `npm test`.
- FFprobe y FFmpeg verificaron H.264, 1080 × 1920, 30 FPS y los 720 fotogramas de 24 s. Audio original AAC estéreo a 48 kHz, −18,8 LUFS integrados y −3,5 dBFS de pico verdadero. No se detectaron tramos negros ni silencios prolongados según `production:qa`.
- Se inspeccionaron 33 fotogramas, las seis escenas y los cortes en tres hojas de contacto. La revisión independiente amplió f282, f420 y f669 para verificar agenda, condición del abono y CTA. El titular del retrato quedó en dos líneas. El diagrama de abono usa pictogramas de hora y pago, sin representar una transacción realizada.
- Se verificó el wordmark de Nemi, las tipografías locales y la agenda publicada con datos genéricos. Studio abrió la composición de 720 cuadros y permitió navegar al f48 sin error.
- Las dos cotizaciones quedaron en 1 y 36 créditos. No se generaron trabajos ni se cargaron archivos. El saldo permaneció igual y la producción no tiene intentos.

### Evidencia del animatic

- [Informe automático del MP4](../../output/qa/nemi-tu-tiempo/run-q7zvdj/report.json)
- [Contacto de ausencia y mirada](../../output/qa/nemi-tu-tiempo/run-q7zvdj/contact-01.png)
- [Contacto de agenda y abono](../../output/qa/nemi-tu-tiempo/run-q7zvdj/contact-02.png)
- [Contacto de recordatorio y cierre](../../output/qa/nemi-tu-tiempo/run-q7zvdj/contact-03.png)
- [Verificación de ambas cotizaciones](../../output/nemi-tu-tiempo/verificacion-cotizaciones.json)


## Verificación local de las fases 2 a 5

La regresión pasó 45 pruebas. Studio validó 124 muestras de Nemi y 119 del showreel sin errores de página ni desbordes en los elementos marcados. Se inspeccionaron 35 fotogramas repartidos en tres hojas, incluidos los cortes. Los titulares del retrato y el abono aparecen completos una vez terminada la entrada. El cierre muestra la marca y nemi.cl.

- H.264 de 1080 × 1920, 720 fotogramas a 30 FPS y 24 s. Audio AAC a −18,8 LUFS y pico verdadero de −3,5 dBFS. Comparado con el archivo local de fase 1, el audio decodificado fue idéntico y el SSIM global de la imagen fue 0,999902.
- Dos procesos en un Mac repartieron seis fotogramas y el tablero los importó sin render adicional. Se conservaron pendientes las seis decisiones creativas. La prueba de máscara sobre el montaje compuesto conserva elementos del texto y del sillón. No se incorporó a la pieza.
- Cero créditos nuevos y ningún envío externo de medios. Persisten las comprobaciones de marca, contenido, derechos, imagen, sonido y entrega. La pieza continúa en previsualización.
- Evidencia local en `output/qa/nemi-tu-tiempo/run-C0Cdod/`, `output/evidence/mac/phase2-5/` y `output/boards/nemi-tu-tiempo/`.
