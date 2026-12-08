Markdown# DOUBLELEVEL — Manual del cliente

Aplicación web interactiva de **DoubleLevel** construida con **React** y **Vite**, diseñada para gestionar misiones, personaje, tienda, pagos en tiempo real y seguimiento de origen (`?ref=<origen>` / cupón activo).

## URL publicada

- **Aplicación web en producción:** `https://doublelevel-cliente.onrender.com/?ref=tiktok`

## Ejecutar el cliente en local

### 1. Solo interfaz (modo local con Vite)

Si quieres levantar únicamente el frontend en tu máquina:

```bash
cd cliente
npm install
npm run dev
Por defecto, Vite se ejecuta en http://localhost:5173. Si necesitas apuntar a otro backend, define la variable VITE_API_URL en el entorno de cliente/ antes de iniciar el servidor.   2. Interfaz + backend completo (Docker Compose)Si necesitas probar autenticación, base de datos, pagos, GraphQL, WebSockets o IA en local, levanta primero los servicios desde la raíz del proyecto:   Bashdocker compose up -d --build
Luego, en otra terminal dentro de cliente/, ejecuta npm run dev.   Credenciales y datos de pruebaJugador: usuario ana / contraseña ana-2026   Administrador: usuario luis / contraseña luis-2026 (clave del panel admin en interfaz: doubleadmin)   Flujo de pagos de prueba: tarjeta 4242 4242 4242 4242 y cupón BIENVENIDA10   
