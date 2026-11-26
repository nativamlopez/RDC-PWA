# RDC · Rendición de viajes (PWA)

Versión web instalable (PWA) de la app Android RDC, con las mismas pantallas, fórmulas de retención, controles y exportación a Excel/CSV. Funciona sin conexión una vez abierta por primera vez.

**App publicada:** https://nativamlopez.github.io/RDC-PWA/

## Estructura

```
pwa/                  ← carpeta a publicar (sitio estático)
  index.html
  manifest.webmanifest
  sw.js               ← service worker (caché sin conexión)
  css/ js/ fonts/ img/ icons/
serve.js              ← servidor local para pruebas (Node, sin dependencias)
.github/workflows/    ← publica pwa/ en GitHub Pages en cada push a main
```

## Probar en local

```powershell
node serve.js
```

Abra http://localhost:5173. En `localhost` el service worker y la instalación funcionan sin HTTPS.

## Publicar

Este repositorio se publica solo: cada `push` a `main` ejecuta el workflow de GitHub Pages, que sube la carpeta `pwa/` a https://nativamlopez.github.io/RDC-PWA/.

También puede subir el **contenido de `pwa/`** a cualquier otro hosting estático con **HTTPS** (Netlify, Vercel, Cloudflare Pages, el servidor de Nativa…). Todas las rutas son relativas, así que funciona dentro de una subcarpeta.

**Al publicar cambios**, suba el valor de `VERSION` en `pwa/sw.js`. Así los usuarios reciben el aviso “Nueva versión de RDC disponible · Actualizar”.

## Instalar en el teléfono

- **Android (Chrome/Edge):** abrir la URL → menú ⋮ → “Instalar app”, o desde *Ajustes → Instalar RDC* dentro de la app.
- **iPhone/iPad (Safari):** Compartir → “Agregar a inicio”.

## Diferencias con la app Android

| App Android (Capacitor) | PWA |
|---|---|
| Datos en el WebView + copia en Preferences | Datos en `localStorage` + copia en IndexedDB; se pide almacenamiento persistente |
| Exportar guarda en `Documentos/RDC` | Exportar descarga a *Descargas* y ofrece **Compartir** (WhatsApp, correo, Drive) cuando el navegador lo permite |
| Botón atrás nativo | El gesto/botón atrás cierra hojas y diálogos igual que antes |
| — | Aviso de actualización y opción “Instalar RDC” en Ajustes |

## Pasar los datos de la app Android a la PWA

Los datos de la app instalada no se pueden leer desde el navegador. Para migrarlos:

1. En la app Android: **Ajustes → Crear respaldo** (genera un `.json` con viajes, gastos y fotos).
2. En la PWA: **Ajustes → Restaurar respaldo** y elegir ese archivo.

El formato del respaldo es el mismo, así que se pueden mover datos en ambos sentidos.
