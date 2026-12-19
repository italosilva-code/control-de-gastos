# Control de gastos (Cloudflare Workers + D1)

App web personal para registrar gastos. Frontend en `public/`, API en `src/worker.js`, base de datos D1 (`schema.sql`).
Entras con un PIN que tú eliges (así nadie más ve tus gastos aunque tenga el link).

## Deploy (una sola vez)

Necesitas Node.js 18+ y una cuenta de Cloudflare (gratis). Dentro de esta carpeta:

```bash
npm install
npx wrangler login

# 1) Crear la base de datos
npx wrangler d1 create gastos-db
#    -> copia el "database_id" que sale y pégalo en wrangler.toml
#       (reemplaza PEGA_AQUI_EL_ID_QUE_TE_DA_WRANGLER)

# 2) Crear las tablas y las categorías en la base REMOTA
npx wrangler d1 execute gastos-db --remote --file=schema.sql

# 3) Elegir tu PIN (te lo pide escribir; no queda en el código)
npx wrangler secret put APP_PIN

# 4) Publicar
npx wrangler deploy
```

Al terminar te muestra el link `https://control-de-gastos.<tu-usuario>.workers.dev`. Ábrelo en el celular, escribe el PIN y listo.
En el celular puedes usar "Agregar a pantalla de inicio" para tenerla como app.

## Probar en tu computadora

```bash
cp .dev.vars.example .dev.vars      # PIN de prueba: 1234
npm run db:local
npm run dev                         # http://localhost:8787
```

## Respaldo

Abre `/api/exportar.csv` (con el PIN en la cabecera) o usa:
`npx wrangler d1 export gastos-db --remote --output=respaldo.sql`

## Cambiar categorías sin perder gastos

Los gastos guardan el `id` de la categoría, no el nombre. Ejemplos:

```bash
# Renombrar
npx wrangler d1 execute gastos-db --remote --command "UPDATE categorias SET nombre='Antojos' WHERE id='salidas'"
# Archivar (deja de aparecer para registrar, el historial se conserva)
npx wrangler d1 execute gastos-db --remote --command "UPDATE categorias SET archivada=1 WHERE id='otros'"
# Agregar una nueva
npx wrangler d1 execute gastos-db --remote --command "INSERT INTO categorias (id,nombre,color,orden) VALUES ('mascotas','Mascotas','#facc15',9)"
```

## Más adelante

La tabla `gastos` ya tiene `origen` y `codigo_op` para el registro automático desde correos de Yape,
sin tener que cambiar la base de datos.
