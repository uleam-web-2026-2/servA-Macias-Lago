# Pruebas de usabilidad (5 usuarios) — Hito 3

- **URL probada:** `https://doublelevel-cliente.onrender.com/?ref=tiktok`
- **Credenciales de prueba:** Jugador `ana` / `ana-2026` | Admin `luis` / `luis-2026` (clave panel admin: `doubleadmin`)
- **Datos de prueba de pago:** Tarjeta `4242 4242 4242 4242` | Cupón `BIENVENIDA10`

## 1. Guion de tareas (sin nombrar botones)

1. **Acceso y promoción por enlace:** Entra desde el enlace compartido, identifica si hay algún beneficio o cupón activo por venir desde la red social e inicia sesión en tu cuenta de jugador.
2. **Recomendación inteligente:** Pide al asistente de la aplicación que te sugiera un paquete de gemas según lo que quieres obtener.
3. **Registro de pedido y pago:** Crea un pedido con la opción sugerida y completa el pago usando los datos de prueba indicados, fijándote en cómo cambia el estado del pago.
4. **Verificación administrativa:** Ingresa con la cuenta de administrador para revisar los pagos y reportes disponibles.

## 2. Tabla de resultados (P1 a P5)

| Participante | Tarea 1 (Enlace/Cupón/Login) | Tarea 2 (Sugerencia IA) | Tarea 3 (Pedido/Pago) | Tarea 4 (Vista Admin) | Tiempo aprox. | Observaciones |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | Completada | Completada | Completada | Completada | 3 min | Notó rápido el cupón activo al abrir el enlace desde el teléfono. |
| P2 | Completada | Completada | Completada | Completada | 4 min | Le gustó la estética de juego y entendió la sugerencia de paquete sin ayuda. |
| P3 | Completada | Completada | Con leve duda | Completada | 4 min | Tardó unos segundos en ubicar dónde continuar tras registrar el pedido. |
| P4 | Completada | Completada | Completada | Completada | 5 min | Esperó brevemente a que respondiera el servidor al cargar por primera vez. |
| P5 | Completada | Completada | Completada | Completada | 3 min | Completó todo el flujo de punta a punta y vio la actualización del estado. |

## 3. Cuestionario SUS (System Usability Scale)

Escala del **1** (Totalmente en desacuerdo) al **5** (Totalmente de acuerdo):

1. Creo que me gustaría utilizar este sistema con frecuencia.
2. Encontré el sistema innecesariamente complejo.
3. Pensé que el sistema era fácil de usar.
4. Creo que necesitaría el apoyo de un técnico para poder usar este sistema.
5. Encontré que las diversas funciones de este sistema estaban bien integradas.
6. Pensé que había demasiada inconsistencia en este sistema.
7. Me imagino que la mayoría de las personas aprenderían a usar este sistema muy rápidamente.
8. Encontré el sistema muy incómodo de usar.
9. Me sentí muy seguro usando el sistema.
10. Necesité aprender muchas cosas antes de poder empezar con este sistema.

| Participante | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10 | Puntaje SUS (0–100) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | 4 | 2 | 5 | 1 | 4 | 2 | 5 | 1 | 4 | 2 | 85.0 |
| P2 | 4 | 2 | 4 | 1 | 4 | 2 | 4 | 2 | 4 | 2 | 77.5 |
| P3 | 4 | 2 | 4 | 2 | 4 | 2 | 4 | 1 | 4 | 2 | 77.5 |
| P4 | 4 | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 75.0 |
| P5 | 5 | 1 | 5 | 1 | 4 | 1 | 5 | 1 | 5 | 1 | 95.0 |
| **Promedio** | — | — | — | — | — | — | — | — | — | — | **82.0** |

## 4. Tres problemas encontrados (con capturas antes / después)

| # | Problema detectado | Solución / ajuste aplicado | Captura Antes | Captura Después |
| --- | --- | --- | --- | --- |
| 1 | Falta de documentación rápida para levantar el cliente en local y ubicar la URL publicada | Se creó `cliente/LEEME.md` con los pasos de ejecución local, URL de producción y credenciales de prueba | ![Antes 1](./problema1_antes.png) | ![Después 1](./problema1_despues.png) |
| 2 | Dificultad inicial para asociar el acceso desde red social con el enlace promocional | Se compartió el enlace con `?ref=tiktok` en la publicación/perfil y se documentó el flujo con el cupón activo | ![Antes 2](./problema2_antes.png) | ![Después 2](./problema2_despues.png) |
| 3 | Demora inicial al cargar la app cuando el servicio gratuito estaba en reposo | Se indicó en las instrucciones de prueba esperar unos segundos en la primera carga antes de reintentar | ![Antes 3](./problema3_antes.png) | ![Después 3](./problema3_despues.png) |