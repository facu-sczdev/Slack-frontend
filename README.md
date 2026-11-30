# Slack Web

Cliente web responsive de Slack, una aplicación de colaboración con canales y mensajería. Incluye registro, inicio de sesión, verificación de correo, creación/edición/eliminación de canales y CRUD de mensajes.

## Requisitos

- Node.js 20 o superior
- La API backend iniciada y accesible

## Ejecutar en local

Desde PowerShell, en la carpeta `frontend`:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Abre la URL que muestra Vite, normalmente `http://localhost:5173`.

## Variables de entorno

Configura `VITE_API_URL` en `frontend/.env` con la URL base del backend, incluyendo `/api`. Para desarrollo local:

```env
VITE_API_URL=http://localhost:4000/api
```

En producción, usa la URL HTTPS de la API, por ejemplo `https://tu-api.example.com/api`. No incluyas secretos en variables `VITE_*`: se incorporan al cliente público.
