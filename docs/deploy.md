# Publicar la app (Vercel + Neon)

Resultado: una dirección tipo `https://calorias-xxxx.vercel.app` que abrís desde el celular.
Las dos cuentas son gratis. Cada vez que se sube un cambio a GitHub, Vercel vuelve a publicar solo.

## 1. Crear el proyecto en Vercel

1. Entrá a https://vercel.com y elegí **Sign Up → Continue with GitHub**.
2. **Add New… → Project**. Buscá el repositorio `calorias` y tocá **Import**.
   Si no aparece: **Adjust GitHub App Permissions** y dale acceso a ese repositorio.
3. Antes de tocar Deploy, abrí **Environment Variables** y cargá:

   | Nombre | Valor |
   |---|---|
   | `BETTER_AUTH_SECRET` | Una clave aleatoria de 32 caracteres o más. En Mac/Linux: `openssl rand -base64 32`. Si no, cualquier generador de contraseñas. No la compartas. |
   | `ADMIN_EMAILS` | Tu email (el mismo con el que te vas a registrar en la app). Para varios, separados por coma. |

4. Tocá **Deploy**. **Este primer intento va a fallar** con el mensaje
   "Falta configuración para desplegar: DATABASE_URL". Es esperable: falta la base.

## 2. Conectar la base de datos (Neon)

1. Dentro del proyecto en Vercel, pestaña **Storage → Create Database → Neon** → **Continue**.
2. Aceptá los términos, elegí el plan **Free** y la región más cercana (por ejemplo São Paulo,
   `sa-east-1`, si está disponible; si no, Washington `us-east-1`).
3. Al conectarla al proyecto, dejá marcados los entornos (Production, Preview, Development).
   Si pide un prefijo para las variables, dejalo vacío o en `DATABASE`.
4. Verificá en **Settings → Environment Variables** que existan `DATABASE_URL` y
   `DATABASE_URL_UNPOOLED`.

## 3. Publicar

1. Pestaña **Deployments** → en el último despliegue, menú **⋯ → Redeploy**.
2. Esperá a que diga **Ready** (1–2 minutos). Las tablas de la base se crean solas en este paso.
3. Tocá **Visit**: esa es la dirección de tu app.

## 4. Usarla desde el celular

1. Abrí la dirección en el celular y creá tu cuenta con el email que pusiste en `ADMIN_EMAILS`.
   Vas a ver el link **Admin** arriba.
2. Para tenerla como app:
   - **iPhone (Safari):** botón Compartir → **Agregar a inicio**.
   - **Android (Chrome):** menú ⋮ → **Instalar app** o **Agregar a pantalla principal**.

## Activar la foto del plato (opcional)

1. Creá una clave en console.anthropic.com → **API Keys** (se cobra por uso).
2. En Vercel → Settings → Environment Variables, agregá `ANTHROPIC_API_KEY` con esa clave y hacé
   Redeploy. Aparece el botón **Cargar con foto** en cada comida de Hoy. Sin la variable, no se muestra.

## Si algo falla

- **El despliegue falla:** Deployments → el despliegue con error → **Build Logs**. Copiá las
  últimas líneas y pasámelas (revisá que no aparezca ninguna clave).
- **No aparece el link Admin:** revisá que `ADMIN_EMAILS` tenga exactamente tu email y hacé
  Redeploy (los cambios de variables se aplican recién en el próximo despliegue).

## Pasar a Supabase más adelante

Reemplazá `DATABASE_URL` por la connection string del pooler de Supabase
(Project Settings → Database), borrá `DATABASE_URL_UNPOOLED` y hacé Redeploy. Los datos que
estén en Neon no se copian solos.
