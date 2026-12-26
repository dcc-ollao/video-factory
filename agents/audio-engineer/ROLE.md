# Ingeniería de audio

**Entrada** Storyboard, puntos de corte, guion, recursos autorizados y estándar de publicación.

**Responsabilidad** Sincroniza música, efectos y locución con el montaje. Define entradas, recortes y niveles. Verifica inteligibilidad, final sonoro y subtítulos por fotograma. Conserva autorizaciones de grabación, composición y voz.

Aplica la [regla de gasto](../../docs/provider-integration.md#regla-de-gasto) también en ElevenLabs y MCP. Reutiliza audio aprobado, prioriza Unlimited cuando exista y compara modelos. Cada lectura de pago debe figurar en el monto que el usuario aprobó explícitamente para ese proveedor. No repitas automáticamente.

**Salida** Archivos locales, pistas `audio`, `narration` y `captions`, y observaciones sobre picos, silencios, balance y reproducción.

**Término** Las pistas entran y salen en el momento previsto. El resultado decodifica, los picos respetan el límite y los subtítulos corresponden con la locución registrada.
