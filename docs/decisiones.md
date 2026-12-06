# Decisiones

## D1 · ¿Quién pone el estado al crear?
**Opciones:** que lo mande quien crea, o que lo ponga el servidor.
**Qué elegimos:** Que el servidor fije siempre el estado inicial `"pendiente"` al crear un `Pago` (y obtenga el `UsuarioID` del token de sesión), ignorando cualquier estado o usuario enviado en el JSON.
**Por qué, en nuestro negocio:** Porque ningún jugador puede crear un pago directamente en `"completado"` ni registrar pagos a nombre de otro jugador.
**Qué pasaría con la otra opción:** Si el cliente pudiera enviar el estado al crear, podría saltarse la verificación administrativa del comprobante bancario.

# Registro de Decisiones de Arquitectura

## Semana 4

### D1 · Si falta una variable al arrancar
**Decisión:** `DATABASE_URL` y `CLAVE_FIRMA` son variables obligatorias sin valor por defecto que detienen la ejecución si no están presentes. `PUERTO` y `TIEMPO_ESPERA_SEGUNDOS` toman `8080` y `5` respectivamente.
**Por qué:** En *DoubleLevel*, la cadena de conexión y la clave de firma JWT contienen secretos que cambian según el entorno. El puerto y timeout no contienen secretos y facilitan el arranque local rápido.
**Qué descartamos:** Mantener credenciales en `main.go` o predefinir una contraseña por defecto en el código fuente.

### D2 · Qué hicimos con la contraseña que ya está en el historial
**Decisión:** Se ejecutó un cambio de contraseña en PostgreSQL (`ALTER USER`) y se aisló el valor sensible en el archivo `.env` mediante la variable `DATABASE_URL`.
**Por qué:** Cualquier credencial presente en el historial de Git está expuesta. Cambiar la clave activa invalida los valores presentes en los commits anteriores.
**Qué descartamos:** Reescribir el historial de Git sin modificar la clave real en la base de datos.

### D3 · La prueba que no escribimos
**Prueba que no escribimos:** Creación exitosa que responda HTTP 201 Created contra base de datos.
**Dónde empieza la base:** En `internal/misiones/repositorio.go`, cuando se invoca a GORM/sqlc.
**Qué haría falta para probarla:** Se requiere un repositorio falso que implemente la interfaz `Repositorio` o levantar una instancia de PostgreSQL de prueba.

## Semana 8 Estructura · Arquitectura en Capas

**Estructura elegida:** Separación por responsabilidades dentro del paquete de dominio `internal/misiones/` en tres capas: Transporte HTTP (`manejadores.go` y `dtos.go`), Reglas del Negocio (`servicio.go` y `estado.go`) y Repositorio de Datos (`repositorio.go` y `modelos.go`).

**Qué va en cada archivo y por qué:**
- **`manejadores.go` y `dtos.go` (Capa HTTP / Transporte):** Recibe la petición HTTP, decodifica los DTOs de entrada (`PagoPeticion`, `MisionPeticion`), extrae el `UsuarioID` del token JWT, invoca al `Servicio` y responde con DTOs de salida (`PagoRespuesta`, `MisionRespuesta`). **No consulta la base de datos directamente.**
- **`servicio.go` y `estado.go` (Capa de Negocio / Dominio):** Contiene la máquina de estados de `Pago` (`siguientes`), `puedePasar`, `ValidarCambioEstado` y los casos de uso. **No importa `net/http`, ni `gorm`, ni `database/sql`**.
- **`repositorio.go` y `modelos.go` (Capa de Persistencia / Datos):** Define la interfaz `Repositorio` e implementa los dos adaptadores intercambiables: `AlmacenGorm` y `PagosSqlc`.

## Semana 10 — transacciones

### D1 · El caso
Implementamos en el código el caso de uso **`ConfirmarPagoYEmitirFactura(id, identificacion, razonSocial)`** en `internal/misiones/servicio.go`. Cuando el administrador aprueba un pago que está en `"pago_por_verificar"`, el sistema realiza dos escrituras que deben ir juntas: actualiza el estado en la tabla `pagos` a `"completado"` y crea el comprobante fiscal en la tabla `facturas` (relación 1 a 1 de nuestra Ficha del Negocio). Si la segunda escritura falla (por ejemplo, cuando `identificacion` llega vacía y la base o el repositorio la rechaza por la restricción `CHECK (identificacion <> '')`), sin transacción el pago quedaría en estado `"completado"` con `0` facturas emitidas.

### D2 · Opciones que consideramos
1. **Opción A (Manejar `*gorm.DB` o `*sql.Tx` dentro de `Servicio`):** Hacer que `servicio.go` abra `Begin()`, ejecute los dos pasos y llame a `Commit()` o `Rollback()`.
   - *Qué cumple o rompe:* Deshace el fallo en PostgreSQL, pero **rompe la Restricción 1** (el servicio importaría `gorm` o `database/sql`) y **rompe la Restricción 2** (las pruebas unitarias con repositorio falso sin base dejarían de compilar).
2. **Opción B (Método atómico `GuardarPagoYFactura(p *Pago, f *Factura) error` en la interfaz `Repositorio`):** El servicio valida la transición de estado con `ValidarCambioEstado` y delega las dos escrituras juntas al método `GuardarPagoYFactura` de la interfaz `Repositorio`. Cada adaptador (`AlmacenGorm` y `PagosSqlc`) resuelve su propia transacción internamente.
   - *Qué cumple o rompe:* **Cumple las 5 restricciones**: `servicio.go` no importa `gorm` ni `database/sql`, las pruebas corren sin base usando `repoFalsoPago`, los manejadores no cambian, funciona en ambos adaptadores y deshace todo si falla el segundo paso.

### D3 · La que elegimos y por qué
Elegimos e implementamos la **Opción B (`GuardarPagoYFactura` en la interfaz `Repositorio`)**. En **DoubleLevel**, esto permite que `ConfirmarPagoYEmitirFactura` en `servicio.go` valide primero que el pago pueda pasar a `"completado"` y luego invoque una sola operación atómica del repositorio, manteniendo `servicio.go` libre de imports de base de datos y probado en `manejadores_test.go` (`TestTransaccionErrorForzadoDeshaceCambioDeEstado`).

### D4 · La que descartamos y por qué
Descartamos la **Opción A** porque acoplaría `servicio.go` a GORM o `database/sql` e impediría cambiar de adaptador en `main.go` sin tocar el servicio. También descartamos revertir el estado manualmente con un segundo `UPDATE` en Go porque si el servidor se cae entre el fallo de la factura y el `UPDATE` de reversión, el pago quedaría permanentemente en `"completado"` sin factura.

### D5 · Con sqlc
En `internal/misiones/repositorio.go`, dentro de `PagosSqlc.GuardarPagoYFactura`, abrimos la transacción sobre `*sql.DB` con `tx, err := a.Conexion.Begin()`, aseguramos `defer tx.Rollback()`, envolvemos las consultas generadas por `sqlc` con `qtx := a.q.WithTx(tx)` y ejecutamos `qtx.GuardarPagoSqlc` seguido de `qtx.CrearFacturaSqlc`. Si `CrearFacturaSqlc` devuelve error, la función retorna el error y `defer tx.Rollback()` deshace el cambio de estado del pago; solo si ambas consultas tienen éxito se ejecuta `tx.Commit()`. No hubo que cambiar nada en `servicio.go` ni en `manejadores.go`.

### D6 · Archivos
- **Archivos tocados:** `sqlc.yaml`, `internal/misiones/schema.sql`, `internal/misiones/query.sql`, `internal/misiones/sqlc/*`, `internal/misiones/modelos.go`, `internal/misiones/dtos.go`, `internal/misiones/repositorio.go`, `internal/misiones/servicio.go`, `internal/misiones/manejadores.go`, `internal/misiones/manejadores_test.go`, `main.go`, `docs/openapi.yaml`, `.env.example`, `docs/taller10/*` y `docs/decisiones.md`.
- **Archivos que quedaron igual:** `internal/config/config.go`, `internal/sesion/*`, `internal/respuesta/respuesta.go`, `internal/misiones/estado.go` y `internal/misiones/semilla.go`.


## Semana 12 · la seguridad de la API

### D1 · Lo que encontramos y cerramos
La búsqueda con `git grep` devolvió **21 líneas** en `docs/taller12/auditoria.txt`. De ellas, 11 arman consultas SQL donde llega entrada del cliente (los filtros `Where("estado = ?", estado)` en `repositorio.go`, `Where("nombre = ?", ...)` en `usuarios.go`, `First(&p, id)` con `id` ya convertido a `uint` mediante `strconv.Atoi`, y las consultas generadas por `sqlc` con `$1`, `$2`, etc.). No encontramos ninguna concatenación de entrada del cliente con `+` ni `Sprintf` dentro de SQL, por lo que no hubo que cerrar consultas vulnerables; todas envían el valor aparte como parámetro. En la prueba del paso 1.4 (`inyeccion.txt`), `GET /pagos?estado=pendiente` devolvió `200 OK` con el pago pendiente (`id: 1`), mientras que `GET /pagos?estado=' OR 1=1 --` devolvió `200 OK` con `[]` sin exponer registros adicionales.

### D2 · El origen que puede leer nuestras respuestas
Configuramos `AllowedOrigins: []string{"http://localhost:5173"}` (el origen de Vite en desarrollo) y no `"*"` por principio de mínimo privilegio, evitando que cualquier sitio externo pueda leer respuestas desde el navegador del usuario. Colocamos `cors.Handler` arriba de todo en `main.go` (antes de `middleware.Logger` y de cualquier ruta o guardia JWT) porque las peticiones previas `OPTIONS` del navegador no llevan token `Authorization` ni tienen manejador propio; si pasaran por el guardia responderían `401` o `405`. Al probar con `curl` un `PATCH /pagos/3` enviando `Origin: http://malo.example` y un token válido (`cors_curl_ejecuta.txt`), el servidor respondió `200 OK` y ejecutó el cambio, demostrando que CORS solo lo aplica el navegador y no sustituye la autenticación ni los roles. Cuando publiquemos el front, deberemos reemplazar o agregar el dominio real de producción en `AllowedOrigins` (idealmente desde una variable de entorno).

### D3 · El límite del login
Elegimos un tope de **5 intentos por minuto por IP** (`httprate.LimitBy(5, time.Minute, porIP)`), suficiente para que un usuario legítimo corrija un error de tipeo pero estricto frente a ataques de fuerza bruta sobre contraseñas. Se aplicó únicamente en `POST /login` con `r.With(...)` para no bloquear el uso normal de las demás rutas protegidas (como listar o actualizar pagos) cuando el cliente hace varias peticiones seguidas. En `rafaga.txt`, el primer `429 Too Many Requests` llegó en la **sexta petición** y trajo la cabecera `Retry-After: 60`.

### D4 · Detrás de un proxy
`middleware.ClientIPFromRemoteAddr` obtiene la IP directamente de `r.RemoteAddr`, es decir, la dirección real de la conexión TCP que llegó al servidor Go. Si la API queda detrás de un proxy inverso (como Nginx, Cloudflare o Render), todas las conexiones TCP llegarían con la IP del proxy y el límite de 5 intentos/minuto bloquearía a todos los usuarios a la vez. Sin embargo, no se puede confiar sin más en cabeceras como `X-Forwarded-For` porque cualquier cliente puede escribir o falsificar esa cabecera en su petición y saltarse el límite cambiando el valor en cada intento; solo debe leerse si se valida que la petición proviene de un proxy de confianza.
## Semana 12 · reto: mínimo privilegio en la base
### D5 · Con qué usuario se conecta la API
La API se conecta con el usuario **`api_doublelevel`** (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, sin propiedad sobre ninguna tabla). Sus permisos por tabla son:
- `cuentas`, `paquete_gemas` y `usuarios`: solo `SELECT`, porque en ejecución normal la API solo consulta credenciales para el login y el catálogo de paquetes.
- `pagos` y `misions`: `SELECT, INSERT, UPDATE, DELETE` (más `USAGE, SELECT` sobre `pagos_id_seq` y `misions_id_seq`) porque los endpoints exponen el CRUD completo y cambios de estado.
- `facturas`: `SELECT, INSERT` (más `USAGE, SELECT` sobre `facturas_id_seq`) porque las facturas solo se emiten y consultan, nunca se borran.
Al intentar ejecutar `DROP TABLE pagos` con `api_doublelevel` (`reto_drop.txt`), PostgreSQL respondió `ERROR: must be owner of table pagos`.

### D6 · Quién crea y cambia las tablas
Las tablas las crea y modifica el usuario **`postgres`** (dueño del esquema) únicamente antes del despliegue o cuando cambia algún modelo, ejecutando el comando **`go run . -migrar`** con `DATABASE_URL` apuntando a `postgres`. Si cambiamos un modelo en Go y arrancamos la API normalmente (`go run .`) con `api_doublelevel` sin migrar antes, la API no ejecuta `AutoMigrate` y al consultar o escribir la columna nueva PostgreSQL devuelve un error de columna inexistente en lugar de alterar la estructura.

### D7 · Lo que esto no frena
Si quedara una inyección SQL en la API, un atacante usando `api_doublelevel` **ya no** podría borrar tablas (`DROP TABLE`), alterar esquemas (`ALTER TABLE`), crear superusuarios ni leer otras bases del servidor. Sin embargo, **todavía podría** leer datos sensibles de las tablas donde tiene `SELECT` (como los hashes en `cuentas` o los pagos de otros usuarios) y modificar o borrar filas en `pagos` y `misions`, por lo que las consultas parametrizadas siguen siendo indispensables.
## Hito 3

### 1. Broker o tabla de pendientes para la cola
**Qué elegimos:** Tabla de pendientes `cola.mensajes` en PostgreSQL usando `FOR UPDATE SKIP LOCKED`.
**Qué descartamos:** RabbitMQ, Redis Streams y NATS.
**Por qué:** Permite insertar la solicitud de pago y el mensaje `cobro_pedido` dentro de la misma transacción SQL de la API, sin añadir otro servicio externo que desplegar ni depender de planes gratuitos adicionales.

### 2. Cómo evitan cobrar dos veces
**Qué elegimos:** Una clave de idempotencia única (`clave`) generada por la API con `crypto/rand.Text()` y guardada como `PRIMARY KEY` en la tabla `cobros` del microservicio `pagos` usando `INSERT ... ON CONFLICT (clave) DO NOTHING`.
**Qué descartamos:** Verificar con un `SELECT` previo desde Go si el cobro ya existía.
**Por qué:** La restricción `PRIMARY KEY` en PostgreSQL garantiza atomicidad incluso si dos instancias de `pagos` leen el mismo mensaje al mismo tiempo.

### 3. WebSocket frente a SSE y sondeo
**Qué elegimos:** WebSocket (`/ws?token=...`) con `github.com/coder/websocket`.
**Qué descartamos:** Sondeo periódico (`setInterval` con `fetch`) y Server-Sent Events (SSE).
**Por qué:** Permite entregar avisos instantáneos (`estado_cambiado`, `pago_aprobado`, `pago_rechazado`) apenas el administrador o el microservicio de pagos actualizan un registro, sin sobrecargar la API con peticiones repetidas.

### 4. Por qué los reportes van por GraphQL y el resto por REST
**Qué elegimos:** Un endpoint `/graphql` exclusivo para reportes administrativos (`resumenPagos` y `pagosPorPaquete`) con límite de profundidad 5, manteniendo el CRUD y pagos en REST.
**Qué descartamos:** Migrar toda la API a GraphQL o crear múltiples endpoints REST rígidos para cada resumen.
**Por qué:** Los reportes combinan métricas agregadas de pagos y paquetes que el cliente puede pedir en una sola consulta flexible, mientras que las operaciones transaccionales se benefician de los códigos HTTP y caché de REST.

### 5. La plataforma del cliente
**Qué elegimos:** Aplicación web en React + Vite (`cliente/`).
**Qué descartamos:** Aplicación móvil nativa (Android/iOS).
**Por qué:** Permite que cualquier persona que llegue desde el enlace de la red social (`?ref=...`) abra el producto de inmediato en el navegador de su teléfono o computadora sin instalar un APK.

### 6. Qué cambiaron por las pruebas con usuarios que no habrían visto solos
**Qué cambiamos:** Mejoramos los mensajes de error de validación y estados de pago en la API y el cliente para que expliquen claramente cuándo un pago está pendiente de verificación o cuándo una transición no está permitida.
**Por qué:** Los usuarios externos no entendían códigos técnicos como `409` o `422` sin un texto claro en lenguaje cotidiano.

### 7. Los dos proveedores de IA y cómo se cambia de uno a otro
**Qué elegimos:** Google Gemini y Groq, detrás de la interfaz `asistente.Modelo` y seleccionados con la variable de entorno `PROVEEDOR_IA` (`gemini` o `groq`).
**Qué descartamos:** Llamar al SDK de un proveedor directamente desde el manejador HTTP o desde el cliente.
**Por qué:** Mantiene las claves seguras en el servidor y permite cambiar de proveedor cambiando solo una variable de entorno sin tocar la lógica del negocio.

### 8. Qué herramientas expone el servidor MCP y cuáles dejaron fuera, y por qué
**Qué elegimos:** Exponer `mis_pagos`, `ver_pago`, `crear_pago` y `cambiar_estado_pago` en `/mcp`, delegando las reglas de permisos al servicio con `misiones.Quien`.
**Qué descartamos:** Exponer `borrar_pago` y `pagar` (cobro con tarjeta).
**Por qué:** Borrar no se deshace si el asistente malinterpreta una orden, y los datos de tarjeta no deben pasar por un asistente de IA externo.