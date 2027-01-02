# SMAE Catalog API

## Documentación y modelo

- [Guía del proyecto y diagramas](docs/guia-proyecto-y-diagramas.md)
- [Modelado y arquitectura anterior](docs/smae-catalog-api-modelado-arquitectura.md)
- [Contrato OpenAPI por módulo](docs/openapi.yaml)
- [ERD fuente (DBML)](docs/smae_catalog_model.dbml)
- [Libro de referencia](docs/PDF-LIBRO-DE-SISTEMA-1.pdf)
- [Despliegue en Debian con Docker Compose](docs/deployment-debian.md)

Swagger UI: `http://localhost:3000/docs` (contrato JSON: `/docs/json`).

## Desarrollo local

El archivo `docker-compose.yml` conserva el PostgreSQL 17 local de desarrollo.
Utiliza credenciales exclusivamente locales; no lo uses para producción.

Instala dependencias con pnpm:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

## Producción

La imagen de producción se construye con el `Dockerfile` y el despliegue Debian
utiliza `compose.production.yaml`, conectado a las redes externas existentes
`homelab` y `homelab_data`. No crea una instancia PostgreSQL adicional ni
publica el puerto de la API en el host.

Consulta [docs/deployment-debian.md](docs/deployment-debian.md) para preparar
PostgreSQL, ejecutar migraciones, configurar Caddy y verificar readiness.

La guía describe lo implementado en la API y la base de datos, distingue las
propuestas de arquitectura y documenta que este repositorio no incluye una web
ni una app móvil. El despliegue no importa datos del catálogo: la carga inicial
se realizará en una fase independiente.
