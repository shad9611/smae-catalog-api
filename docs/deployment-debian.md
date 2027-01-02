# Despliegue en Debian (Docker Compose)

## Arquitectura

La API se ejecuta como contenedor independiente y se conecta a las redes Docker
externas existentes `homelab` (proxy) y `homelab_data` (PostgreSQL). No se
crea otro servidor PostgreSQL ni se publica el puerto 3000 en el host.

El proxy Caddy debe resolver `smae-catalog-api:3000` desde la red `homelab`.
El hostname público previsto es `smae.debian.tailb5d3de.ts.net`; configura el
enrutamiento del proxy/túnel existente por separado para no modificar otros
servicios.

## Requisitos previos

- Docker Engine y Docker Compose plugin.
- Redes Docker externas `homelab` y `homelab_data`.
- PostgreSQL 16 accesible desde `homelab_data`.
- Base de datos `smae_catalog` y rol dedicado `smae_catalog_app`.
- Acceso público HTTPS terminado en el proxy existente.

## Preparar PostgreSQL

Ejecuta como administrador de PostgreSQL, después de verificar que la base y el
rol no existan. Genera una contraseña aleatoria y guárdala en el gestor de
secretos del servidor. No reutilices credenciales de otros servicios.

```sql
CREATE ROLE smae_catalog_app LOGIN PASSWORD 'REPLACE_WITH_A_LONG_RANDOM_PASSWORD';
CREATE DATABASE smae_catalog OWNER smae_catalog_app;
```

Si la base ya existe, no la elimines ni la recrees. Revisa su propietario y
concede únicamente los permisos necesarios al rol dedicado. Las migraciones de
Drizzle crean el esquema; no ejecutes `db:push` en producción.

## Instalar

```bash
sudo install -d -m 0750 /opt/homelab/applications/smae-catalog-api
cd /opt/homelab/applications/smae-catalog-api
git clone https://github.com/shad9611/smae-catalog-api.git .
cp .env.production.example .env.production
chmod 600 .env.production
```

Edita `.env.production` y configura `DATABASE_URL` con el nombre DNS real del
contenedor PostgreSQL en `homelab_data`, la base `smae_catalog` y la contraseña
del rol dedicado. No asumas que el host se llama `postgres`: confirma el nombre
real con `docker ps` y la red Docker.

## Migrar y arrancar

Haz primero una copia de seguridad de la base de datos. Después:

```bash
docker compose -f compose.production.yaml build
docker compose -f compose.production.yaml --profile tools run --rm migrate
docker compose -f compose.production.yaml up -d smae-catalog-api
docker compose -f compose.production.yaml ps
docker compose -f compose.production.yaml logs --tail=100 smae-catalog-api
```

El servicio `migrate` es una tarea puntual; no se mantiene ejecutándose. La API
tiene un healthcheck que valida `/health/ready`, incluyendo conectividad a
PostgreSQL.

## Proxy público

En la configuración Caddy existente, añade un sitio independiente:

```caddyfile
smae.debian.tailb5d3de.ts.net {
    encode zstd gzip
    reverse_proxy smae-catalog-api:3000
}
```

Asegúrate de que Caddy y la API comparten la red `homelab`. Configura el
hostname/origen en el túnel Cloudflare existente según su modo actual. No
recrees ni reemplaces el contenedor Caddy o el túnel para desplegar esta API.

## Verificación

```bash
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/health/ready
curl -fsS https://smae.debian.tailb5d3de.ts.net/health/ready
```

El puerto local no se publica en el Compose de producción; para la prueba local
usa `docker compose exec` o la URL pública una vez configurado el proxy.

Swagger UI: `https://smae.debian.tailb5d3de.ts.net/docs`.

## Notas operativas

- El contenedor no contiene secretos ni publica puertos al host.
- `/health` es liveness; `/health/ready` comprueba PostgreSQL.
- No se incluye la carga inicial del catálogo. Las tablas quedarán vacías hasta
  ejecutar el proceso de importación aprobado.
- Antes de actualizar, respalda la base, construye la imagen, ejecuta la
  migración y recrea la API.
- No uses `docker compose down -v`: los datos viven en el PostgreSQL compartido.

## Alcance del hostname público

El hostname `smae.debian.tailb5d3de.ts.net` pertenece al espacio DNS de
Tailscale. El bloque Caddy anterior configura el virtual host, pero por sí solo
no lo publica en Internet. Para cumplir el acceso público hay que habilitar y
verificar una entrada de exposición pública compatible con ese hostname (por
ejemplo, Tailscale Funnel) o utilizar un hostname de un dominio público propio
gestionado por Cloudflare. No habilites Funnel sobre el listener global de Caddy
sin revisar qué otros virtual hosts quedarían expuestos. La API no debe
considerarse pública hasta que una prueba desde una red externa confirme el
acceso HTTPS a `/health/ready`.
