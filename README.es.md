<p align="center">
  <img src="apps/landing/public/favicon.svg" width="104" alt="Konti" />
</p>

<h1 align="center">Konti</h1>

<p align="center">
  <strong>Mándale un solo ZIP a tu contador a fin de mes.</strong><br>
  Toma una foto, revisa los datos y guarda el comprobante junto con los montos.
</p>

<p align="center">
  <a href="https://konti.dev/">Sitio web</a> ·
  <a href="#desarrollo-local">Desarrollo local</a> ·
  <a href="README.md">Read in English</a>
</p>

<p align="center">
  <img src="demo.svg" width="1000" alt="Ejemplo con dos comprobantes confirmados. El ZIP incluye los dos originales y un Excel." /><br>
  <sub>Ejemplo con dos comprobantes confirmados. El ZIP incluye los dos originales y un Excel.</sub>
</p>

La boleta del almuerzo está en tu bolsillo. La factura del proveedor, en tu galería. Konti las reúne en el mismo mes, lee los datos y te deja corregirlos. Solo entran al paquete los comprobantes completos.

## Del comprobante al ZIP

1. **Toma una foto.** También puedes elegir una de la galería. Queda en el teléfono hasta que el servidor la recibe, así que no se pierde si no hay conexión.
2. **Revisa los datos.** Con un QR válido no hace falta la IA. En los demás casos, Workers AI lee la imagen. Revisa la moneda y el comercio. El QR omite ambos, así que Konti asume soles y puede reutilizar el nombre de otro comprobante con el mismo RUC.
3. **Exporta.** Completa lo que falte y revisa los posibles duplicados. Comparte el ZIP del mes en curso con el Excel y los originales. Si falta un archivo, aparece en `ORIGINALES-AUSENTES.txt`.

La fecha de emisión determina el mes. Hasta leerla, Konti usa la fecha de captura en Lima. Por eso un comprobante puede cambiar de mes al terminar la lectura.

## Desarrollo local

Usa Node.js 24, pnpm 12.4.1 y una compilación de desarrollo de Expo SDK 58. Para trabajar solo en la [web pública](apps/landing), instala las dependencias y ejecuta `pnpm --filter @repo/landing dev`.

```sh
git clone https://github.com/edzondev/konti.git
cd konti
npm config set "//npm.pkg.github.com/:_authToken=$NPM_TOKEN_GOOGLE_SIGN_IN"
pnpm install --frozen-lockfile
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
```

`NPM_TOKEN_GOOGLE_SIGN_IN` es el token de la [licencia de Google Sign In](https://react-native-google-signin.github.io/docs/install). También va como secreto de GitHub Actions y como variable de entorno en EAS.

Completa las variables del Worker. En Google Cloud crea un cliente Android con el paquete `com.konti.app` y el SHA-1 de la firma de la app. Usa una dirección HTTPS accesible desde el celular.

```sh
pnpm --filter @repo/worker exec cf auth login
pnpm --filter @repo/worker db:migrate:local
pnpm --filter @repo/worker dev
```

El Worker usa el puerto 8787 y simula D1 y R2 en local. Las lecturas con IA consumen cuota real de Cloudflare.

En `apps/mobile/.env.local` asigna la URL accesible del Worker a `EXPO_PUBLIC_API_URL` y el mismo valor de `GOOGLE_WEB_CLIENT_ID` a `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. En otra terminal ejecuta `pnpm --filter @repo/mobile dev`.

`pnpm check` revisa formato, análisis estático, tipos, pruebas y compilaciones. La compilación móvil exporta los paquetes de JavaScript para Android e iOS. Las pruebas del Worker usan una D1 local.

## Cómo funciona el Worker

[Better Auth](apps/worker/src/index.ts) gestiona Google y Expo bajo `/api/auth`. Las rutas de comprobantes, exportación y cuenta requieren sesión. Los montos se guardan en céntimos, como enteros. Que un comprobante esté listo (leído, completo y sin duplicado por resolver) siempre se calcula con las reglas de [`packages/receipt`](packages/receipt/index.ts) y nunca se guarda. Las respuestas incluyen además los campos que espera la app 2.0.0, con los montos como texto.

| Petición                                          | Resultado                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `POST /documents`                                 | Recibe `file` y el `qr` opcional en formato multipart. Lo lee en la misma petición y devuelve `failure` si no pudo |
| `GET /documents?month=YYYY-MM`                    | Lista los comprobantes de ese mes                                                                                  |
| `GET /documents/pending`                          | Lista lo que falta resolver en cualquier mes, con los campos que faltan en `missing`                               |
| `GET /documents/:id` o `GET /documents/:id/image` | Devuelve los datos o el original                                                                                   |
| `PATCH /documents/:id`                            | Corrige campos. Solo se valida lo que cambia. `allowDuplicate: true` acepta un posible duplicado                   |
| `POST /documents/:id/retry`                       | Reintenta una lectura fallida, con un `qr` opcional en el JSON                                                     |
| `GET /exports?month=YYYY-MM`                      | [Descarga un ZIP](apps/worker/src/export.ts) con el Excel y los originales                                         |
| `GET /sends?month=YYYY-MM` o `POST /sends`        | Lista o registra los paquetes compartidos con el contador                                                          |
| `GET /me` o `PATCH /me`                           | Consulta el plan y el correo del contador, o cambia el correo                                                      |
| `DELETE /documents/:id` o `DELETE /me`            | Elimina un comprobante o la cuenta con sus originales                                                              |

Cada usuario tiene 30 subidas o reintentos por minuto. `AI_READS_FREE` y `AI_READS_PAID` limitan las lecturas mensuales con IA por usuario y `AI_READS_GLOBAL`, las de todos juntos. Si se agotan, puedes completar los datos a mano.

## Publicación

Nada se publica solo: el CI únicamente revisa el código. Para publicar a mano, ejecuta `pnpm --filter @repo/worker deploy:prod` para la API y `pnpm --filter @repo/landing run deploy` para la web. Las migraciones de D1 se ejecutan antes del código nuevo y deben ser compatibles con la versión activa. Si una falla, se detiene el despliegue.

La configuración del Worker exige indicar `--mode` (`dev` o `prod`), así que ningún comando publica en producción por accidente. Sus secretos se guardan en Cloudflare. La app publicada antes de la 2.1.0 inicia sesión en el navegador, así que producción conserva el retorno `https://api.konti.dev/api/auth/callback/google` y `GOOGLE_CLIENT_SECRET`.

Cada PR pasa por lint, formato, tipos y pruebas en [CI](.github/workflows/ci.yml). Workers Logs guarda todas las peticiones y cada lectura con IA que falla queda como `AI read failed`. Crea los avisos en Cloudflare, en **Observability > Alerts**: uno por la tasa de errores del Worker y otro por ese mensaje.

Para Android define `EXPO_PUBLIC_API_URL=https://api.konti.dev`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` y `NPM_TOKEN_GOOGLE_SIGN_IN` en los entornos `preview` y `production` de EAS. La app se compila a mano. Para un APK de prueba ejecuta `eas build --platform android --profile preview`. Desde `apps/mobile` ejecuta `eas build --platform android --profile production` y `eas workflow:run submit-android.yml` para la prueba cerrada en Google Play. Usa `eas workflow:run update-android.yml` para cambios compatibles solo de JavaScript sin subir la versión.
