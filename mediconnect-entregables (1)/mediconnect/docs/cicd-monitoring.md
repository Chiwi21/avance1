# MediConnect — CI/CD y Estrategia de Monitoreo (Puntos Extra)

## 1. Integración y Despliegue Continuo (CI/CD) con GitHub Actions

El pipeline de CI/CD de MediConnect se diseña como un workflow de GitHub Actions independiente
por microservicio (`patient-service.yml`, `medical-service.yml`), disparado en cada `push` o
`pull_request` sobre las ramas `main` y `develop`. La etapa de **Integración Continua** ejecuta,
sobre un runner `ubuntu-latest`, los pasos de `actions/checkout`, configuración de JDK 17 con
`actions/setup-java`, compilación con `mvn -B verify` (que corre pruebas unitarias y de
integración) y un análisis estático opcional (por ejemplo, `mvn checkstyle:check` o SonarCloud)
para mantener la calidad del código antes de fusionar. Si esta etapa falla, el pull request queda
bloqueado, evitando que código roto llegue a `main`. La etapa de **Despliegue Continuo** solo se
ejecuta tras un merge exitoso a `main`: usa `docker/build-push-action` para construir la imagen a
partir del `Dockerfile` multi-stage de cada servicio, la etiqueta con el SHA del commit y con
`latest`, y la publica en un registro de contenedores (Docker Hub o GitHub Container Registry).
Un job final de despliegue puede disparar `docker compose pull && docker compose up -d` sobre el
servidor de destino (vía SSH con `appleboy/ssh-action`) o notificar al orquestador de contenedores
para que actualice los pods/servicios, cerrando así el ciclo de *build → test → package → deploy*
de forma completamente automatizada y trazable desde el historial de GitHub Actions.

## 2. Estrategia de Monitoreo

La observabilidad de MediConnect se apoya en tres pilares complementarios: **métricas, logs y
health checks**. Cada microservicio Spring Boot expone `spring-boot-starter-actuator` con los
endpoints `/actuator/health`, `/actuator/metrics` y `/actuator/prometheus` habilitados, permitiendo
que un servidor **Prometheus** central haga *scraping* periódico de métricas de JVM (uso de
memoria, threads, garbage collection), de HTTP (latencia por endpoint, tasa de errores 4xx/5xx) y
de negocio (número de citas creadas, eventos publicados en Kafka). Estas métricas se visualizan en
dashboards de **Grafana**, con alertas configuradas ante umbrales críticos (ej. latencia p95 sobre
`/api/v1/appointments` superior a 500 ms, o caída de instancias detectada por el health check del
API Gateway). Para el componente serverless (`Emergency Service` en AWS Lambda), el monitoreo se
delega a **Amazon CloudWatch**, que captura automáticamente invocaciones, duración, errores y
*cold starts* de cada función, complementado con alarmas que notifican al equipo si la tasa de
errores o el tiempo de ejecución superan los límites esperados durante un pico de emergencias. A
nivel de infraestructura, Docker Compose/Kubernetes reporta el estado de salud de cada contenedor
usando la directiva `HEALTHCHECK` definida en los Dockerfiles, lo que permite que tanto el
orquestador como el API Gateway reaccionen automáticamente (reinicio o exclusión del balanceo) ante
una instancia degradada, cerrando el ciclo entre *detección* y *auto-recuperación* del sistema.
