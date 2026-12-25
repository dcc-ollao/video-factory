# Calidad · Nemi · Tu tiempo también cuenta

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

El [MP4 del animatic](../../output/nemi-tu-tiempo.mp4) se conserva como referencia. La composición editable se abrió en [Remotion Studio](http://localhost:3000/nemi-tu-tiempo). En esta etapa se cotizaron las dos alternativas con un saldo constante.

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
