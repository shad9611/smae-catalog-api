# Despliegue en Debian / Portainer

## Arquitectura

La API se ejecuta como contenedor independiente y reutiliza el PostgreSQL
compartido del homelab. No crea otro servidor PostgreSQL, otra base de datos ni
un volumen de datos.

- Contenedor PostgreSQL: `homelab-postgres`
- Red de datos: `homelab_data`
- Red del proxy: `homelab`
- Base existente: `smae_catalog`
- Rol existente: `smae_app`
- Imagen de producción: `ghcr.io/shad9611/smae-catalog-api:latest`
- Imagen de migraciones: `ghcr.io/shad9611/smae-catalog-api:migrate`

La API se conecta a PostgreSQL por el alias Docker `homelab-postgres` y no
publica el puerto 3000 en el host. El proxy debe resolver
`smae-catalog-api:3000) desde la red `homelab`.

## Base de datos existente

La base `smae_catalog` ya existe, está vacía y pertenece a `smae_app`.
El rol tiene permisos CONNECT sobre la base y USAGE/CREATE sobre el esquema
`public`. No vuelvas a crear la base ni el rol.

Configura la variable `DATABASE_URL` como secreto del stack:

```text
postgres://smae_app:CONTRASEÑA@homelab-postgres:5432/smae_catalog
```

Sustituye CONTRASEÑA por la contraseña vigente del rol. No la guardes en Git ni
la compartas en logs o conversaciones. Si la contraseña contiene caracteres
reservados para URLs, codifícala correctamente.

## Publicación de imágenes

El workflow `.github/workflows/docker-publish.yml`:

- Construye ambas imágenes en los pull requests para validar el Dockerfile.
- Publica `latest` (runtime) y `migrate` (herramientas Drizzle) al hacer push
  a `main).
- Publica también tags inmutables basados en el SHA del commit.

El paquete GHCR puede requerir que configures su visibilidad como público o que
registres credenciales de GHCR en Portainer si decides mantenerlo privado.

## Despliegue en Portainer

1. Abre **Stacks** y crea un stack llamado `smae-catalog`.
2. Selecciona despliegue desde Git si el repositorio ya contiene este archivo.
3. Repositorio: `https://github.com/shad9611/smae-catalog-api`.
4. Rama: `main).
5. Archivo Compose: `compose.production.yaml`.
6. Añade las variables de entorno del stack:
   - `DATABASE_URL`: cadena de conexión anterior con la contraseña real.
   - `CORS_ORIGINS`: orígenes exactos separados por coma; vacío mientras no haya
     cliente web externo.
7. Despliega el stack.

Las redes externas `homelab` y `homelab_data` deben existir antes de desplegar.
No publiques el puerto 3000 en el host.

## Migración inicial (una sola vez)

Antes de ejecutar migraciones, genera y verifica un backup de la base
`smae_catalog). La migración inicial crea las tablas y tipos definidos por
Drizzle; no carga todavía los alimentos del catálogo.

Después de que el workflow publique la imagen `:migrate`, ejecuta desde Debian
una tarea puntual usando el mismo secreto de conexión configurado en Portainer.
Si guardaste la variable en un archivo protegido, por ejemplo
`/opt/homelab/applications/smae-catalog/.env.production`, el comando es:

```bash
docker run --rm \
  --network homelab_data \
  --env-file /opt/homelab/applications/smae-catalog/.env.production \
  ghcr.io/shad9611/smae-catalog-api:migrate \
  pnpm db:migrate
```

El archivo debe contener al menos `DATABASE_URL) y tener permisos restrictivos
(`chmod 600`). No ejecutes `db:push` en producción.

## Verificación

En Portainer, confirma que `smae-catalog-api` esté en estado healthy. La
comprobación de salud consulta `/health/ready), que valida la conexión a
PostgreSQL. `/health` es únicamente liveness.

Desde otro contenedor conectado a `homelab`, o a través del proxy configurado,
verifica:

```bash
curl -fsS http://smae-catalog-api:3000/health
curl -fsS http://smae-catalog-api:3000/health/ready
```

Swagger UI está disponible en `/docs).

## Proxy

Configura un sitio independiente en el proxy existente y apunta a
`smae-catalog-api:3000). No recrees ni reemplaces Caddy, Cloudflare Tunnel o
otros servicios para desplegar esta API.

Si se usa un hostname de Tailscale, recuerda que un virtual host Caddy no lo
publica automáticamente en Internet. Verifica el mecanismo de exposición
pública desde una red externa antes de considerar la API pública.

## Operación

- Las migraciones se ejecutan como tarea puntual, no al iniciar la API.
- No se incluye la carga inicial de datos del catálogo.
- Para actualizar: publica la nueva imagen desde `main), respalda la base,
  ejecuta la imagen `:migrate` y recrea el servicio API.
- Nunca uses `docker compose down -v` ni elimines el volumen de PostgreSQL
  compartido.
