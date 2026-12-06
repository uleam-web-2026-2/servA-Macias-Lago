## Declaración del hito 3 2026-12-06

Pareja: Macias y Lago Producto: DoubleLevel

### 1. La plataforma del cliente
**Elegimos:** aplicación web (React/Vite en `cliente/`), conectada a la API REST, WebSocket y GraphQL.

**Por qué, para nuestro negocio** (dos a cuatro líneas: quién lo usa, dónde y con qué aparato):
Lo usa una persona autenticada desde navegador web en computadora o teléfono para cumplir su rutina diaria como un RPG sencillo: gestiona su personaje (nivel, Fuerza, XP, monedas y ropa), completa misiones diarias para atacar al Jefe Semanal, compra/equipa ropa en la tienda y realiza pagos por transferencia sin requerir instalación nativa.

**Cómo llega una persona desde la publicación de la red social:**
el enlace abre la aplicación web con el parámetro `?ref=<origen>` y muestra el cupón asociado al origen (`data-cupon`), permitiendo registrarse y completar la operación con el cupón.

### 2. El contrato de los mensajes de pagos
**La cola:** tabla de pendientes `cola.mensajes` en PostgreSQL.
Por qué (una o dos líneas): permite guardar la solicitud del pago/transferencia y el mensaje `cobro_pedido` dentro de una misma transacción en la base de la API sin perder mensajes si el microservicio de pagos está apagado.

| Mensaje | Campos (nombre: tipo) | Lo publica | Lo consume |
| --- | --- | --- | --- |
| `cobro_pedido` | `clave`: texto, `pago_id` (o `reserva_id`): entero, `monto`: entero (centavos), `cupon`: texto, `tarjeta`: texto | API | pagos |
| `cobro_resuelto` | `clave`: texto, `pago_id` (o `reserva_id`): entero, `estado`: texto (`aprobado` o `rechazado`), `monto_cobrado`: entero, `motivo`: texto | pagos | API |

**Clave de idempotencia:** el campo `clave`, que es `PRIMARY KEY` de la tabla `cobros` de pagos.

**Prueba que lo comprueba:** `TestMismoPagoDosVecesSeCobraUnaVez`, en `pagos/internal/cobros`.

**Estado de pagado:** el registro pasa a su estado aprobado/pagado cuando llega `cobro_resuelto` con `aprobado`, respetando las transiciones válidas y emitiendo el aviso por WebSocket.
