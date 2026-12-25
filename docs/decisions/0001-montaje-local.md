# ADR 0001 · Montaje declarativo y render local

**Estado** Aceptado para el bootstrap.

## Contexto

El estudio necesita reutilizar la misma infraestructura entre marcas, editar escenas sin reconstruir el video y renderizar sin depender de plataformas externas. Remotion Studio y la CLI deben interpretar los mismos tiempos y archivos.

## Decisión

Un manifest JSON validado por Zod define cada producción con tiempos enteros de fotograma. Un kit de marca separado aporta tokens y activos autorizados. El registro usa componentes React reutilizables y deriva de esos contratos las composiciones de Studio y render. `TransitionSeries` efectúa los solapamientos y los rangos se seleccionan con `--frames` o composiciones aisladas. Los assets se resuelven desde `public/` y se procesa el MP4 con herramientas locales.

## Alternativas consideradas

- JSX independiente por cada producción facilita el arrastre y la edición directa en Studio. Habría que duplicar o extraer datos de los archivos para validar manifest, cronología y procedencia fuera del navegador.
- Una base de datos con un backend permitiría persistir ediciones desde múltiples interfaces. El bootstrap trabaja en un repositorio local con un solo origen versionable por producción. La persistencia adicional ampliaría dependencias y superficie operativa.

## Consecuencias

La CLI y Studio comparten la duración del montaje. Los renderizados parciales pueden incluir transiciones reales del montaje o aislar una escena. Se editan escenas y tiempos en el manifest o React. La escritura de props a disco del editor de Studio depende de JSX estático y queda fuera de este flujo. Rspack y el navegador son dependencias explícitas del camino local. La evidencia técnica y visual queda bajo `output/`, con conclusiones durables en cada producción.

[Series de transición de Remotion](https://www.remotion.dev/docs/transitions/transitionseries) · [Rango de fotogramas](https://www.remotion.dev/docs/options/frames)
