# Nomada Run Crew: ranking

Ranking de 5K, 10K, 21K, 42K y salidas más largas, con filtros por género, edad y año.
Cada corredor sube su exportación de Strava (ZIP) o archivos FIT, GPX o TCX.

## Capturas de Strava

El corredor sube la pantalla "Estadísticas"; el servidor lee 5K, 10K, medio maratón y maratón.
La imagen se puede editar antes de subirla: un administrador puede revisarla en "Mi cuenta".
Las capturas no traen fecha ni salida más larga.

## Probar en tu computadora

Necesitas Node 22 o más reciente.

```bash
npm install
npm run dev
```

Abre http://localhost:3000. El código de registro en local es `nomada` y los datos se guardan en `.data/`.

## Publicar (Vercel + Neon)

1. Sube esta carpeta a un repositorio de GitHub.
2. Crea una base de datos Postgres en https://neon.tech y copia la cadena de conexión.
3. En https://vercel.com importa el repositorio y agrega estas variables de entorno:

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | la cadena de conexión de Neon (la opción "pooled") |
| `SESSION_SECRET` | un texto aleatorio de 32 caracteres o más |
| `CLUB_CODE` | el código que compartirás con el crew |
| `ADMIN_EMAILS` | tu correo (y otros administradores), separados por coma |

4. Pulsa Deploy. Las tablas se crean solas en el primer uso.
5. Regístrate con el correo que pusiste en `ADMIN_EMAILS`, **antes** de compartir el enlace.

Revisa las condiciones y límites vigentes de los planes gratuitos de ambos servicios.

## Cómo se calculan las marcas

- Mejor tiempo continuo en cada distancia dentro de cualquier carrera, contando pausas.
- 21K = 21,097.5 m y 42K = 42,195 m.
- Las carreras en caminadora cuentan para distancia, no para récords.
- Se ignoran saltos de GPS y tiempos más rápidos que el récord mundial.
- Pueden diferir unos segundos de los "mejores esfuerzos" de Strava.
- La edad de la categoría es la que se cumple en el año en curso (rangos en `lib/categories.ts`).

## Administración

En "Mi cuenta", un administrador puede quitar cualquiera de las 100 carreras más recientes y dar de baja miembros.
Los archivos se leen en el navegador, así que alguien con conocimientos podría falsear una marca: conviene revisar los tiempos raros.

Si un corredor olvida su contraseña, hoy la única vía es darlo de baja para que se registre de nuevo y vuelva a subir sus archivos.

## Pruebas

```bash
npm test
```
