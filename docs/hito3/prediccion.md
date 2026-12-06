# Predicción · Cambio del cliente (Criterios 8 y 9)

Archivos de código que se van a crear o modificar para implementar el pago en efectivo (vencimiento en 2 horas, confirmación sin comprobante) y la anulación automática de pagos por confirmar al cancelar/rechazar el registro:

1. `internal/misiones/cambio_cliente.go` (nuevo): modelo `PagoDirecto`, interfaz `RepositorioPagosDirectos`, adaptador GORM y casos de uso para pagar en efectivo, confirmar sin comprobante, verificar vencimiento con reloj inyectable y anular pagos por confirmar.
2. `internal/misiones/servicio.go` (modificar): agregar el repositorio de pagos directos y el reloj inyectable a `Servicio`, y anular los pagos por confirmar cuando `CambiarEstadoPago` pasa el registro a `rechazado`.
3. `internal/misiones/criterios_8_9_test.go` (nuevo): pruebas automáticas `TestCriterio8_EfectivoYVencimiento` y `TestCriterio9_CancelarConPagoPorConfirmar` sin modificar ninguna prueba previa.
4. `internal/transporte/pagos_directos.go` (nuevo): manejadores HTTP para registrar pago en efectivo y confirmar pagos directos respetando roles y devolviendo `409` si el pago fue anulado o el registro ya está pagado.
5. `main.go` (modificar): incluir `PagoDirecto` en `AutoMigrate`, conectar `PagosDirectosAlmacen` al servicio y registrar las rutas de pagos directos.