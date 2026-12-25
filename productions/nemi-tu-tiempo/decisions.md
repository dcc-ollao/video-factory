# Decisiones de producción

## Conceptos explorados

| Concepto                  | Apertura y dirección                                                                 | Alcance comercial                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Tu tiempo también cuenta  | Un sillón preparado y vacío conduce al rostro de la profesional y luego al producto. | El problema se entiende al primer golpe y la reserva con abono responde a una situación concreta.  |
| La consulta empieza antes | Manos, instrumental y agenda en un montaje de preparación.                           | Habla de oficio y cuidado. La ausencia tarda más en hacerse visible.                               |
| Fuera de consulta         | La profesional terminó su jornada y sigue coordinando horas en el teléfono.          | Comunica automatización con fuerza y concentra la historia en la administración fuera del horario. |

Se eligió **Tu tiempo también cuenta** por su apertura legible en móvil, su conexión con una pérdida reconocible y el tiempo que deja para demostrar la agenda. El mismo contraste se puede filmar con dos imágenes maestras y sin usar una voz en off.

## Identidad y prueba de producto

Se reutilizaron el wordmark y dos familias de fuentes del frontend de Nemi. El kit reúne materiales oficiales y se mantiene como documento editorial provisional. La única interfaz en el montaje es la agenda oficial publicada con etiquetas de demostración. El paso de abono se explica como diagrama y se condiciona a que el cobro esté habilitado. El sitio público describe esa capacidad. El checkout local inspeccionado mantiene el cobro deshabilitado.

El sillón y el retrato del animatic fueron placas originales locales que anticiparon encuadre, luz y movimiento. El corte final usa las dos fotografías de Higgsfield de la alternativa A.

## Cotizaciones del animatic

El 25 de noviembre de 2026 se consultó el catálogo vigente y se cotizaron los dos planes completos por la CLI de suscripción de Higgsfield integrada en Video Factory. El saldo permaneció igual durante la cotización.

| Alternativa          | Recursos                                                                                                                         |  Estimación | Tope por aprobar |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------: | ---------------: |
| A · Low cost         | Dos fotos Seedream 5.0 Flash, 9:16 a 2K. Sillón y retrato.                                                                       |   1 crédito |       2 créditos |
| B · Cinematic hybrid | Dos fotos Seedream 5.0 Flash, 9:16 a 2K. Sillón y detalle. Un plano Seedance 2.5 de 5 s, 9:16 a 720p y sin audio para la mirada. | 36 créditos |      40 créditos |

El plan B usa generación de video desde texto. La continuidad con las fotos se construye con el mismo diseño del box y la luz. Se inspeccionarán continuidad, anatomía y naturalidad del gesto antes de admitir el recurso. La cotización incluye una ejecución por recurso. La diferencia hasta el tope es margen de precio o de revisión creativa cuando el costo lo permita. Un segundo intento de 35 créditos queda fuera de B.

Se recomienda **A** para esta primera pieza. Deja margen para corregir las fotografías y reserva el énfasis comercial a la agenda real. B añade un gesto humano al momento de mayor valor, con una fuente de video a 720p que se escala al máster de 1080p.

Los dos planes y sus cotizaciones se guardaron en `output/nemi-tu-tiempo/`. El plan activo corresponde a A.

## Ejecución de A

La autorización de A fijó un máximo de 2 créditos. La recotización de Seedream 5.0 Flash confirmó 0,5 créditos por fotografía. Se generó una imagen por plano a partir de texto, sin cargar archivos de referencia. Dirección creativa revisó el encuadre, la anatomía, la luz y la continuidad antes de importar los dos PNG originales. Higgsfield contempla uso comercial de sus salidas en sus [términos, sección 4.4](https://higgsfield.ai/terms-of-use-agreement).

| Recurso      | Modelo             | Trabajo de Higgsfield                  | Crédito cotizado | Revisión |
| ------------ | ------------------ | -------------------------------------- | ---------------: | -------- |
| Sillón vacío | Seedream 5.0 Flash | `8ece6db1-598c-4c23-b312-aea102092851` |              0,5 | Aprobado |
| Retrato      | Seedream 5.0 Flash | `be437d45-00ae-4af8-bcf0-d45cff182395` |              0,5 | Aprobado |

El cargo agregado observado fue de **1 crédito**. El saldo pasó de 211,009994 a 210,009994. La CLI no vincula las transacciones devueltas con los IDs de trabajo, de modo que la cuota individual queda como cotización. Los dos recursos se incorporaron en el [manifest](manifest.json) y conservan sus prompts, parámetros y revisión en la procedencia privada. El render lee los PNG locales.

La escala del sillón y del retrato cambió entre fotos. El montaje conserva el verde salvia, la dirección de la ventana y el ángulo de la mirada. El corte por afinidad de forma deja que esos rasgos conecten las escenas. La prueba mostró que dos encuadres con un motivo común pueden sostener la apertura y dejar el movimiento más preciso a Remotion y a la agenda real.

- [Recotización de A](../../output/nemi-tu-tiempo/cotizacion-a-vigente.json)
- [Autorización registrada](../../output/nemi-tu-tiempo/autorizacion-a.json)
- [Evidencia de cargos de la CLI](../../output/nemi-tu-tiempo/evidencia-cargos-a.json)
