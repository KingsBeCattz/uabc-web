# Infraestructura AWS y costo estimado

> Alternativa de despliegue al 21 de octubre de 2026. Para el primer piloto se recomienda [VPS + Docker Compose](INFRAESTRUCTURA_VPS.md). Importes aproximados en **USD por mes**, sin impuestos, dominio nuevo ni créditos promocionales. Antes de desplegar, recalcular en [AWS Pricing Calculator](https://calculator.aws/) para la región y tamaños elegidos.

**Para una versión final con alta disponibilidad**, usar la variante con base de datos Multi-AZ, endpoints en al menos dos zonas y capacidad suficiente para los picos medidos. El presupuesto de US$35–60 de este documento corresponde al **piloto Single-AZ**, no a esa versión final.

## Esquema de funcionamiento

```mermaid
flowchart LR
    U[Estudiante / administrador] --> A[Amplify Hosting\nNext.js + CDN + HTTPS]
    A --> G[API Gateway HTTP API]
    G --> L[Lambda API\nTypeScript]
    L --> R[(RDS PostgreSQL\nprivado)]
    L --> Q[SQS: trabajos de horarios]
    Q --> W[Lambda worker\nPython + OR-Tools]
    W --> R
    W --> S[(S3: importaciones y exportaciones)]
    L --> S
    L --> M[Secrets Manager]
    W --> M
    A -. consulta estado / resultado .-> G
    L --> C[CloudWatch: logs y alertas]
    W --> C
```

## ¿Para qué usaríamos cada servicio?

| Servicio | Papel concreto en la app | Ejemplo del recorrido |
| --- | --- | --- |
| **Amplify Hosting** | Publicar Next.js, servir archivos estáticos por CDN, HTTPS y despliegues desde Git. | El alumno abre el catálogo y el calendario desde su navegador. |
| **Route 53** | Resolver el dominio propio hacia la web y la API. | `horarios.ejemplo.mx` apunta a la aplicación. |
| **API Gateway HTTP API** | Exponer endpoints públicos con rutas, CORS y límites de acceso; enviar cada solicitud a Lambda. | `POST /planes/generar` llega a la API. |
| **Lambda API (TypeScript)** | Validar datos, consultar oferta, guardar preferencias, crear trabajos y devolver estado/resultados. | Comprueba que el grupo perdido pertenece al plan antes de reoptimizar. |
| **SQS + cola de errores** | Guardar trabajos pendientes y amortiguar picos; reintentar fallos y apartar trabajos que fallan repetidamente. | Miles de alumnos piden horarios al mismo tiempo sin obligar a resolverlos dentro de la petición web. |
| **Lambda worker (Python + OR-Tools)** | Ejecutar el solver solo cuando hay trabajos, con tiempo y memoria definidos. | Busca un grupo sustituto y guarda tres alternativas. |
| **RDS PostgreSQL** | Guardar carreras, ofertas versionadas, grupos, preferencias, planes y resultados. | El alumno vuelve y encuentra el plan que guardó. En producción, **Multi-AZ** aporta réplica de espera y failover; no acelera por sí sola las consultas. |
| **S3** | Guardar CSV originales, exportaciones y otros archivos; la base conserva sus metadatos. | Un administrador sube la oferta del semestre y luego se puede auditar el archivo importado. |
| **VPC, subredes y grupos de seguridad** | Mantener PostgreSQL privado y limitar qué funciones pueden conectarse. | Un navegador no puede abrir una conexión directa a la base. |
| **VPC endpoints** | Dar a funciones privadas acceso a SQS, Secrets Manager y S3 sin NAT para este diseño. | La API en una subred privada publica un trabajo en SQS. |
| **IAM + Secrets Manager** | Permisos mínimos por servicio y almacenamiento de credenciales. | El worker puede leer su secreto de base de datos, pero no administrar DNS. |
| **CloudWatch** | Logs, métricas y alarmas de fallos, tiempos de cálculo y trabajos acumulados. | Alerta si la cola crece durante la subasta. |
| **AWS CDK + Budgets** | Describir recursos como código y alertar sobre gasto. | Recrear el ambiente de prueba y avisar antes de superar un presupuesto. |

La [documentación de AWS confirma el soporte de Next.js en Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html), el [enrutamiento HTTP API → Lambda](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html), el [procesamiento de SQS con Lambda](https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-configure.html) y el [failover de RDS Multi-AZ](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html).

### Servicios que añadiríamos solo con un requisito concreto

| Servicio | Cuándo sí |
| --- | --- |
| **Cognito** | Si los alumnos necesitan cuentas y planes sincronizados entre dispositivos; el MVP puede funcionar sin cuenta. |
| **AWS WAF** | Si aparecen abuso, bots o ataques que ameriten reglas en la entrada pública. |
| **RDS Proxy** | Si muchas Lambdas simultáneas agotan conexiones PostgreSQL. |
| **ECR + ECS Fargate** | Si el solver supera las condiciones cómodas para Lambda o necesitamos procesos persistentes; entonces se empaqueta el worker en contenedor. |
| **EKS/Kubernetes** | Si ya operamos varios servicios y nodos y necesitamos la plataforma de orquestación; una sola VPS con Kubernetes no aporta alta disponibilidad. |
| **Bedrock/SageMaker** | Solo para una función real de IA con datos y evaluación, por ejemplo explicar preferencias en lenguaje natural. El núcleo de horarios usa **optimización con OR-Tools**, no necesita un modelo generativo. |

No desplegaríamos Lambda, ECS y EKS para hacer exactamente el mismo trabajo: son alternativas de cómputo para necesidades distintas.

**Next.js sigue siendo la aplicación web.** En AWS, sus rutas API pueden actuar como capa fina de interfaz. La lógica que accede a PostgreSQL se despliega como funciones TypeScript detrás de API Gateway: así la base permanece privada y Amplify no necesita conectarse a la VPC. Esto separa el despliegue por motivos de red, sin introducir NestJS.

1. El estudiante abre Next.js desde Amplify Hosting, que entrega páginas y archivos estáticos mediante CDN y HTTPS. [Amplify admite Next.js con SSR y rutas API](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html); fijaremos una versión de Next.js soportada por Amplify al implementar.
2. La interfaz llama a API Gateway. Lambda valida preferencias, lee la oferta versionada en RDS y crea un trabajo de optimización.
3. Lambda envía el trabajo a SQS. El worker Python recibe el trabajo, ejecuta OR-Tools y guarda alternativas y explicaciones en RDS. La interfaz consulta el estado y muestra los horarios.
4. «Me ganaron esta» registra la exclusión del grupo, crea otro trabajo y preserva los grupos confirmados según el modo elegido.
5. El administrador sube un CSV/XLSX a S3 mediante una URL temporal. La API valida y publica una nueva versión del catálogo; el archivo original se conserva para auditoría.

## Red, acceso y operaciones

- **VPC privada:** RDS y ambas funciones Lambda con acceso a la base; PostgreSQL no se expone a internet. API Gateway es la entrada pública de la API. Grupos de seguridad permiten solo conexiones necesarias.
- **Salida desde la VPC:** la Lambda de API necesita llegar a SQS y Secrets Manager. Se proponen dos *interface VPC endpoints* (uno para cada servicio); S3 usa un *gateway endpoint*. Así evitamos una NAT Gateway fija para este diseño. [AWS explica que una Lambda conectada a VPC pierde salida directa a internet](https://docs.aws.amazon.com/lambda/latest/dg/troubleshooting-networking.html).
- **Credenciales:** Secrets Manager guarda la contraseña de PostgreSQL; permisos IAM separados para API, worker y despliegue. Al operar varias Lambdas, limitar conexiones simultáneas a RDS; evaluar RDS Proxy si la carga lo exige, porque añade costo.
- **Resiliencia:** SQS reintenta trabajos y usa una cola de errores; cada trabajo tiene ID para evitar procesarlo dos veces. La API devuelve un estado claro si el solver excede el tiempo límite.
- **Observabilidad:** CloudWatch registra errores, duración del solver, trabajos pendientes y conexiones de base. Configurar una alarma de gasto en AWS Budgets antes de publicar.
- **Despliegue:** GitHub Actions ejecuta pruebas; infraestructura como código con AWS CDK o Terraform; despliegues de prueba y producción separados cuando el proyecto lo requiera.

## Supuestos para estimar

- Región de referencia: **us-west-2 (Oregón)**. Verificar tarifas exactas allí en Pricing Calculator; algunas fuentes de AWS muestran ejemplos en us-east-1.
- Mes de 730 horas, un entorno de producción, RDS PostgreSQL pequeño **Single-AZ** con 20 GB, 10 000 estudiantes activos al mes, 100 000 vistas de página, 100 000 llamadas API, 10 000 optimizaciones de unos 5 segundos con 1 GB de memoria, 20 GB servidos por Amplify, pocas importaciones y logs moderados.
- Sin cuentas de usuario al inicio, sin WAF de pago, sin RDS Proxy, sin NAT Gateway y sin Multi-AZ. Los límites gratuitos de AWS pueden reducir la factura, pero **no se descuentan** en el presupuesto base.
- «Usuario activo» y «vista de página» son supuestos de cálculo, no previsiones de adopción.

## Presupuesto mensual del piloto

| Componente | Estimación | Qué mueve el costo |
| --- | ---: | --- |
| Amplify Hosting + SSR | **US$2–8** | Tráfico servido, minutos de compilación y tiempo de SSR. Amplify publica US$0.15/GB servido fuera de su tramo gratuito y US$0.01/min de build estándar fuera del tramo gratuito. [Precios](https://aws.amazon.com/amplify/pricing/). |
| API Gateway HTTP API | **US$0–1** | ~100 000 llamadas; el ejemplo oficial usa US$1 por millón de solicitudes en el primer tramo. [Precios](https://aws.amazon.com/api-gateway/pricing/). |
| Lambda API + worker | **US$0–3** | Memoria × segundos × ejecuciones; para 10 000 optimizaciones de 1 GB y 5 s son 50 000 GB-s antes de franquicias. [Precios](https://aws.amazon.com/lambda/pricing/). |
| SQS | **US$0–1** | Envíos, recepción, borrado y reintentos; el primer millón de solicitudes mensuales tiene tramo gratuito. [Precios](https://aws.amazon.com/sqs/pricing/). |
| RDS PostgreSQL + 20 GB | **US$15–25** | Instancia encendida las 730 h, almacenamiento, respaldos adicionales y posibles créditos de CPU. Es el piso principal del costo. El importe exacto depende de región y tamaño. [Precios](https://aws.amazon.com/rds/postgresql/pricing/). |
| 2 interface VPC endpoints en 1 zona | **US$14–18** | Aproximadamente US$0.01 por hora y endpoint en el ejemplo oficial: `2 × 730 × 0.01 = US$14.60`, más datos procesados. En dos zonas, aproximadamente el doble. [Precios](https://aws.amazon.com/privatelink/pricing/). |
| S3 | **US$0–1** | Archivos importados, exportaciones y solicitudes. [Precios](https://aws.amazon.com/s3/pricing/). |
| Secrets Manager | **US$0.50–1** | Un secreto y pocas lecturas; AWS indica US$0.40 por secreto al mes más llamadas. [Referencia AWS](https://aws.amazon.com/blogs/security/how-to-choose-the-right-aws-service-for-managing-secrets-and-configurations/). |
| CloudWatch | **US$1–3** | Ingesta y retención de logs, métricas y alarmas. [Precios](https://aws.amazon.com/cloudwatch/pricing/). |
| Route 53, si usamos dominio propio | **~US$0.50** | Una zona DNS; registro anual del dominio aparte. [Precios](https://aws.amazon.com/route53/pricing/). |
| **Total de referencia** | **~US$35–60/mes** | Redondeado para variación de región, consumo y tarifas. |

La fórmula útil para el solver es `ejecuciones × memoria en GB × segundos promedio × tarifa por GB-s`. Si sube a **50 000 trabajos de 10 segundos con 2 GB**, serían **1 000 000 GB-s** antes de franquicias; solo ese cómputo rondaría US$17 con la tarifa Lambda de ejemplo de US$0.0000166667/GB-s. La base de datos pequeña probablemente también requeriría ampliación bajo esa carga. [Tarifa Lambda](https://aws.amazon.com/lambda/pricing/).

## Escenarios y decisiones de costo

| Escenario | Orden de magnitud | Diferencia principal |
| --- | ---: | --- |
| Prototipo local, sin AWS | **US$0/mes en AWS** | Docker Compose y datos de muestra en la computadora del equipo. |
| Piloto público, esquema de arriba | **US$35–60/mes** | RDS Single-AZ y endpoints en una zona; tolerancia limitada a fallos de zona. |
| Piloto con endpoints en dos zonas | **US$50–75/mes** | Mejora la disponibilidad de acceso a servicios; **la base Single-AZ sigue siendo un punto único de fallo**. |
| Producción con RDS Multi-AZ y mayor capacidad | **desde ~US$90–180+/mes** | Base redundante, endpoints en dos zonas, más almacenamiento y tráfico. Se debe recalcular con tamaños reales. |

Los costos anteriores **no incluyen** dominio, impuestos, asistencia de pago, correo/SMS, WAF, RDS Proxy, snapshots extra, salida de datos inusual ni picos de tráfico. Si se agrega **NAT Gateway**, AWS cobra por hora y por GB procesado; puede sumar decenas de dólares mensuales. [Precios de NAT Gateway](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html). También puede crecer el costo de Amplify si las páginas pesan mucho o se usan muchas rutas SSR.

## Recomendación de implementación

Construir primero Next.js, PostgreSQL y el worker en local. Cuando el recorrido principal funcione, desplegar el piloto con infraestructura como código y un **AWS Budget** bajo. Medir tiempo real de OR-Tools, transferencias y conexiones de PostgreSQL durante una subasta simulada; con esos datos ajustar memoria, tamaño de RDS y necesidad de Multi-AZ. No desplegar servicios de alta disponibilidad antes de conocer el uso.

## Alternativa: Vercel + Supabase con optimizador en AWS

### Si usamos los planes gratuitos

**Sí: Vercel Hobby + Supabase Free pueden bajar a US$0/mes el costo de alojar la web y la base de datos**, dentro de sus cuotas. La cuenta total no es necesariamente cero si el optimizador, archivos o monitoreo siguen en AWS. [Vercel Hobby](https://vercel.com/docs/plans/hobby) incluye 100 GB de transferencia rápida y un millón de invocaciones de funciones por mes, entre otros límites; está restringido a uso personal **no comercial**. [Supabase Free](https://supabase.com/pricing) incluye una base de 500 MB, CPU compartida, 500 MB de RAM y 5 GB de salida. **No incluye backups automáticos**, y [puede pausar proyectos con poca actividad durante siete días](https://supabase.com/docs/guides/platform/free-project-pausing). Hay que comprobar que el uso real del proyecto encaje en las condiciones del plan Hobby.

Por eso los planes gratuitos encajan para **desarrollo, demo y validación inicial**, pero no los tomaría como presupuesto garantizado de una subasta pública en la que los alumnos dependan de la app en una fecha concreta. Las cuotas gratuitas tampoco equivalen a la variante AWS con RDS Multi-AZ.

### Si necesitamos planes de pago

En octubre de 2026, [Vercel Pro](https://vercel.com/docs/plans/pro-plan) parte de **US$20/mes** por equipo con un asiento de despliegue; [Supabase Pro](https://supabase.com/pricing) parte de **US$25/mes** e incluye US$10 mensuales de crédito de cómputo, suficientes para un proyecto Micro según su [documentación de cobro](https://supabase.com/docs/guides/platform/manage-your-usage/compute). La base sería **US$45/mes**, más Lambda/SQS, almacenamiento, observabilidad, dominios y excedentes. Con el uso pequeño supuesto arriba, la referencia razonable es **~US$47–60/mes**, no una cotización exacta.

En esa variante, Next.js corre en Vercel; las Lambdas API y worker pueden permanecer fuera de una VPC de AWS y conectarse al pooler de Supabase por TLS. Eso elimina RDS y los VPC endpoints del diseño AWS, pero introduce tráfico y latencia entre proveedores. Para funciones de corta vida, [Supabase recomienda su pooler en modo transacción](https://supabase.com/docs/guides/database/connecting-to-postgres), con configuración adecuada del cliente y conexiones limitadas. El solver seguiría en AWS; mover solo la web y la base **no elimina su costo**.

Para una subasta que debe funcionar en fechas concretas, presupuestar planes de pago y verificar límites, copias, recuperación y disponibilidad. El precio de Supabase Pro no equivale por sí solo a una configuración RDS Multi-AZ; comparar la versión final con requisitos de disponibilidad iguales.

La elección de proveedor no determina la calidad técnica del portafolio. Lo demostrable será el modelo de optimización, la calidad del esquema PostgreSQL, pruebas de concurrencia, seguridad, despliegues reproducibles, métricas y decisiones de costo justificadas. Vercel y Supabase permiten mostrar ese trabajo; AWS permite mostrar también infraestructura cloud y redes privadas. Elegir uno por sus ventajas reales y documentar el motivo.
