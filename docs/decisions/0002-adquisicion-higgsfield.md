# ADR 0002 · Adquisición de recursos con Higgsfield CLI

**Estado** Aceptado para la ampliación de Higgsfield.

## Contexto

La dirección creativa combina capturas y gráficos locales con placas y clips generativos. Higgsfield CLI cotiza y consume créditos del workspace por suscripción. La CLI puede subir rutas locales al cotizar. El proveedor carece de un tope atómico por petición y de una clave de idempotencia documentada.

## Decisión

El plan por escena vive fuera del montaje. El adaptador inicia el binario oficial con argumentos estructurados y workspace explícito. Cotiza y envía referencias existentes por UUID con permiso asociado. Registra aprobación, reserva e intentos en un almacén de usuario y workspace con escritura atómica, exclusión entre procesos y recuperación por ID. El límite acumulado usa unidades enteras de 0,000001 créditos.

Cada cotización exige una comprobación de Unlimited y precios de modelos diferentes por recurso. Una opción Unlimited apta bloquea el cargo de la CLI. El usuario autoriza expresamente los créditos adicionales de la fase. El adaptador comprueba la declaración, el precio por toma y el límite acumulado, y admite un solo intento por recurso aprobado. Los asientos antiguos se conservan para conciliación. [Regla de gasto](../provider-integration.md#regla-de-gasto)

El montaje consume archivos locales de tipo comprobado y revisión ligada al SHA-256. El manifest guarda procedencia resumida. El registro privado conserva prompt, referencias y parámetros efectivos de la solicitud. [Flujo de proveedores](../provider-integration.md)

## Alternativas consideradas

- CLI directa para todos los pasos. Usa el catálogo actual, pero deja en el operador la validación de límites, reserva y procedencia.
- API de Higgsfield. Tiene facturación y credenciales propias. [Guía de la CLI](https://higgsfield.ai/blog/higgsfield-cli)
- Adquisición durante el render. Agrega gasto, latencia y disponibilidad externa a la reproducción local. [ADR 0001](0001-montaje-local.md)

## Consecuencias

La exclusión cubre los procesos de Video Factory del mismo usuario y equipo. Los cobros ajenos al flujo y los cambios de precio tras cotizar pueden alterar el saldo. Una respuesta ambigua mantiene la reserva y pausa envíos. Un recibo auditado puede documentar un costo terminal ya liquidado. La validación inicial conecta en solo lectura y usa fixtures para las operaciones con efectos de costo o descarga.
