# Infraestructura recomendada para el piloto: VPS + Docker Compose

> Propuesta al 21 de octubre de 2026. Es una alternativa más sencilla para el primer despliegue público que la arquitectura distribuida de [AWS](INFRAESTRUCTURA_AWS.md). No se ha contratado ni desplegado ningún servicio.

## Decisión

Para el MVP y el primer periodo de subasta: **una VPS con Docker Compose**, no Kubernetes. Una sola máquina puede ejecutar la web, el optimizador, la cola y PostgreSQL. **Esta no es la arquitectura final si la disponibilidad durante la subasta se vuelve un requisito fuerte.** Mantendremos imágenes, contratos y datos portables para separar servicios o migrar a AWS si el uso real lo exige.

Docker documenta [Compose en producción sobre un solo servidor](https://docs.docker.com/compose/how-tos/production/). Kubernetes aporta escalado y recuperación entre nodos, pero una instalación en **una sola VPS** conserva el mismo punto único de fallo y agrega tareas de mantenimiento del clúster. [Documentación oficial de Kubernetes](https://kubernetes.io/docs/concepts/overview/).

## Flujo

```mermaid
flowchart LR
    U[Estudiante] --> C[Caddy: HTTPS]
    C --> N[Next.js: interfaz y API]
    N --> P[(PostgreSQL)]
    N --> Q[(Redis: cola)]
    Q --> W[Worker Python + OR-Tools]
    W --> P
    P --> B[Copias fuera de la VPS]
```

- **Caddy** termina HTTPS y envía las peticiones a Next.js. Solo se publican los puertos 80/443; PostgreSQL y Redis quedan en la red interna de Compose.
- **Next.js** sirve el frontend y sus rutas API, valida solicitudes y guarda preferencias, catálogo y planes en PostgreSQL.
- **Redis** almacena trabajos pendientes. Un **worker Python** ejecuta OR-Tools y guarda resultados en PostgreSQL. Se limita a un trabajo simultáneo al inicio para proteger la CPU.
- **PostgreSQL** usa un volumen persistente. Se hacen copias lógicas automáticas y se envían a almacenamiento externo; además se mantienen snapshots de la VPS. Debe probarse una restauración antes de abrir al público.
- **Administración:** cargas CSV con validación y archivos conservados; no se exponen credenciales de UABC ni se automatizan pujas.

## Tamaño y costo de referencia

Ejemplo con [DigitalOcean](https://www.digitalocean.com/pricing/droplets/), porque publica precios claros; se puede elegir otro proveedor. Una VPS Basic de **2 vCPU, 4 GiB y 80 GiB SSD cuesta US$24/mes**. La opción de 2 vCPU y 2 GiB cuesta US$18/mes, pero deja poco margen para Next.js, PostgreSQL, Redis y el solver juntos. Medir memoria y tiempos con datos de oferta reales antes de contratar.

| Concepto | Costo mensual aproximado |
| --- | ---: |
| VPS 2 vCPU / 4 GiB | **US$24** |
| Backup diario del proveedor (30 % del precio de la VPS) | **US$7.20** |
| Almacenamiento externo S3 compatible para dumps y archivos | **US$5** |
| **Total orientativo** | **US$36.20/mes** |

[Backups diarios](https://docs.digitalocean.com/products/backups/details/pricing/) y [Spaces](https://docs.digitalocean.com/products/spaces/details/pricing/) tienen esos precios publicados. No incluye dominio, impuestos, tráfico excedente, correo ni horas de administración. Si los dumps se guardan en otro servicio ya disponible, el costo puede variar. El [piloto propuesto en AWS](INFRAESTRUCTURA_AWS.md) se estimó en **US$35–60/mes**: la ventaja de la VPS es principalmente la **simplicidad operativa y un costo más predecible**, no una gran reducción garantizada.

## Límites y momento de cambiar

- Una VPS tiene un punto único de fallo. Un reinicio, caída del proveedor o disco lleno puede detener la aplicación hasta restaurarla. Los snapshots y dumps protegen los datos, pero no dan alta disponibilidad.
- El cálculo de horarios consume CPU. Limitar concurrencia, establecer tiempo máximo por trabajo, usar cola y medir cuánto tarda una tanda de solicitudes en periodo de subasta. Si hay esperas largas, primero ampliar la VPS o mover el worker a una segunda máquina.
- PostgreSQL y el worker compiten por memoria; vigilar RAM, CPU, disco, conexiones y duración de trabajos.
- Si la aplicación necesita varios servidores, despliegues sin interrupción y recuperación automática entre nodos, comparar un servicio administrado con Kubernetes. **No introducir Kubernetes solo para ejecutar estos cinco contenedores en una máquina.**

**Arquitectura final candidata:** web y API con al menos dos instancias detrás de un balanceador, worker escalable por separado, cola duradera, PostgreSQL administrado con alta disponibilidad, copias externas y monitoreo. Esto puede montarse con servicios administrados de AWS, como se detalla en [INFRAESTRUCTURA_AWS.md](INFRAESTRUCTURA_AWS.md), o con varios servidores; no exige Kubernetes por sí mismo. Decidir la plataforma final después de medir tráfico de subasta, tiempo de cada optimización, presupuesto y tolerancia a caídas.

## Operación mínima antes de publicar

1. Compose de producción con versiones fijadas, políticas de reinicio, healthchecks y límites de recursos.
2. Actualizaciones de sistema y contenedores, acceso SSH por llave y firewall; secretos fuera del repositorio.
3. Copias diarias de PostgreSQL fuera de la VPS y prueba periódica de restauración; alertas de espacio en disco.
4. Métricas básicas de errores, latencia, CPU, RAM y cola. Un despliegue nuevo debe poder revertirse.
