# MediConnect — Análisis Arquitectónico

**Proyecto:** MediConnect — Plataforma de gestión de servicios médicos
**Arquitectura:** Microservicios con mensajería asíncrona y componentes serverless
**Autor de este documento:** Módulo de lógica de negocio, frontend y documentación

---

## 1. Introducción

MediConnect adopta una arquitectura de **microservicios desacoplados**, comunicados
principalmente a través de un **API Gateway** (síncrono, REST) y de un **bus de eventos Apache
Kafka** (asíncrono). Esta decisión responde a la necesidad de que un sistema de salud maneje
simultáneamente flujos administrativos predecibles (citas, historiales) y flujos críticos e
impredecibles (emergencias), cada uno con requisitos de disponibilidad, latencia y costo
distintos. A continuación se justifica cómo el diseño cumple con cada criterio de la rúbrica.

---

## 2. Estrategia de Caché

**Decisión:** Redis como caché distribuida de segundo nivel para consultas de lectura frecuente.

El módulo de pacientes concentra operaciones de lectura mucho más frecuentes que de escritura
(consulta de perfil, verificación de datos antes de agendar una cita, validación de historial).
Por ello, `PatientService.findById()` se diseñó con la anotación `@Cacheable(value = "patients",
key = "#id")`, y las operaciones de actualización/eliminación invalidan la entrada correspondiente
con `@CacheEvict`. En el `application.yml` se deja explícita la migración de `spring.cache.type:
simple` (caché local en memoria, usada en desarrollo) a `redis` en producción, sin necesidad de
tocar la capa de servicio gracias a la abstracción `spring-boot-starter-cache`.

**Justificación técnica:**
- Redis reduce la carga sobre PostgreSQL en consultas repetitivas de un mismo paciente (por
  ejemplo, cuando el módulo de citas valida la existencia de un `patientId` antes de agendar).
- Al ser una caché *distribuida* (no en memoria local del proceso), todas las réplicas del
  Patient Service comparten el mismo estado de caché, evitando inconsistencias entre instancias
  balanceadas por el Gateway.
- Se aplica una política de invalidación por escritura (*write-through invalidation*) en lugar de
  TTL puro, priorizando consistencia sobre latencia mínima, adecuado para datos clínicos.

---

## 3. Balanceo de Carga

**Decisión:** API Gateway como *reverse proxy* con balanceo del lado del cliente/servidor hacia
múltiples réplicas de cada microservicio.

El Frontend Angular nunca invoca directamente a `Patient Service` o `Medical Service`; todas las
peticiones pasan por el **API Gateway**, responsable de:

1. **Descubrimiento de instancias:** cada microservicio puede desplegarse con múltiples réplicas
   en contenedores Docker (`docker-compose up --scale patient-service=3`). El Gateway resuelve
   dinámicamente las instancias disponibles.
2. **Distribución de tráfico:** aplica un algoritmo *round-robin* (o *least-connections*, según
   configuración) entre las réplicas sanas, evitando que una única instancia concentre toda la
   carga de escritura/lectura de pacientes o citas.
3. **Verificación de salud:** cada servicio expone `/actuator/health` (Spring Boot Actuator), que
   el Gateway y el orquestador usan para excluir instancias caídas del pool de balanceo,
   garantizando que el tráfico solo llegue a nodos operativos.

**Justificación técnica:** este patrón (*Gateway + réplicas balanceadas*) desacopla al cliente de
la topología interna del sistema — el Frontend no necesita saber cuántas instancias de cada
servicio existen ni dónde están, lo cual simplifica el escalado horizontal sin cambios en el
código del cliente.

---

## 4. Indexación

**PostgreSQL (datos estructurados: pacientes, médicos, citas):**
- `patients`: índice único en `document_number` (búsqueda por cédula/identificación, la consulta
  más frecuente en admisión) y un índice secundario en `last_name` (búsquedas por apellido en
  mostrador).
- `doctors`: índice único en `license_number` y un índice en `specialty` (para búsquedas de "listar
  médicos por especialidad", una consulta de alto tráfico en el módulo de agendamiento).
- `appointments`: índices en `patient_id`, `doctor_id` y `scheduled_at`, ya que las consultas
  típicas son "citas de un paciente", "agenda de un médico" y "citas en un rango de fechas". Estos
  tres índices permiten que el motor de PostgreSQL evite *full table scans* en las consultas más
  usadas por la aplicación clínica.

**MongoDB (datos de emergencias, gestionados por el compañero de infraestructura):**
- Se recomienda un índice compuesto sobre `{ patientId: 1, timestamp: -1 }` para recuperar
  rápidamente el historial de emergencias más reciente de un paciente.
- Un índice geoespacial (`2dsphere`) sobre la ubicación reportada del incidente, si el módulo de
  emergencias captura coordenadas GPS, habilitando consultas de "emergencias cercanas a X unidad
  móvil".
- La elección de MongoDB para emergencias (frente a PostgreSQL) responde a que los eventos de
  emergencia tienen una estructura más variable (distintos tipos de sensores/datos según el canal
  de reporte) y un volumen de escritura en ráfagas, donde un esquema flexible y *sharding*
  horizontal nativo de MongoDB es más adecuado que un esquema relacional rígido.

---

## 5. Redundancia y Disponibilidad

- **Múltiples réplicas por servicio:** tanto `Patient Service` como `Medical Service` son
  *stateless* (no guardan sesión en memoria), lo que permite levantar N réplicas idénticas en
  Docker Compose/Kubernetes sin coordinación adicional. El estado vive exclusivamente en
  PostgreSQL y (para lecturas) en Redis.
- **Bases de datos por servicio:** al seguir el patrón *Database per Service* (una base de datos
  PostgreSQL para pacientes, otra para módulo médico), un fallo o saturación en una base de datos
  no colapsa la disponibilidad del otro dominio de negocio.
- **Desacoplamiento vía Kafka:** si el consumidor de notificaciones o el Emergency Service están
  temporalmente caídos, los eventos quedan persistidos en el tópico de Kafka y se procesan al
  recuperarse el consumidor (*at-least-once delivery*), evitando pérdida de información crítica.
- **Health checks + orquestación:** los `Dockerfile` de ambos servicios incluyen `HEALTHCHECK`
  explícito sobre `/actuator/health`, permitiendo que el orquestador (Docker Compose/Kubernetes)
  reinicie automáticamente contenedores no saludables y que el API Gateway los excluya del
  balanceo mientras se recuperan.

---

## 6. Concurrencia y Latencia

El punto más crítico del sistema es evitar que un pico de eventos (por ejemplo, una alta demanda
de citas o una emergencia masiva) sature la base de datos relacional o bloquee al usuario final.

- **Separación síncrono/asíncrono:** crear una cita es una operación síncrona y transaccional
  contra PostgreSQL (`AppointmentService.create()`), pero **todo lo que ocurre después** —
  notificar al paciente, alertar a un dashboard, disparar procesos de emergencia — se desacopla
  publicando el evento `appointment-created-event` en Kafka de forma asíncrona
  (`KafkaTemplate.send(...)` no bloqueante, con callback de log en `whenComplete`).
- **Kafka como amortiguador (buffer) de picos:** ante una ráfaga de eventos (ej. múltiples
  emergencias simultáneas), Kafka absorbe el volumen en el tópico y permite que los consumidores
  (incluyendo las funciones Lambda) procesen a su propio ritmo, sin que la tasa de escritura en
  PostgreSQL se vea afectada por la tasa de generación de eventos.
- **Serverless para picos impredecibles:** el `Emergency Service`, al estar implementado como
  funciones Lambda, escala automáticamente el número de ejecuciones concurrentes según la
  cantidad de mensajes en el tópico de emergencias, sin necesidad de aprovisionar
  infraestructura fija para el peor caso.
- **Transacciones cortas:** las operaciones JPA en ambos microservicios están delimitadas con
  `@Transactional` a nivel de método de servicio (no a nivel de controlador), minimizando el
  tiempo que una conexión de base de datos permanece abierta y reduciendo contención de locks.

---

## 7. Costo y Proyección

- **Serverless (Lambdas) para emergencias:** el tráfico de emergencias es, por naturaleza,
  intermitente e impredecible. Usar AWS Lambda para el `Emergency Service` implica **pago por
  invocación/tiempo de ejecución**, evitando mantener servidores encendidos 24/7 dimensionados
  para un pico que puede no ocurrir. Esto es más eficiente en costo que sobre-aprovisionar
  contenedores para un escenario de baja frecuencia pero alta criticidad.
- **Contenedores para el core del negocio:** `Patient Service` y `Medical Service` tienen un
  patrón de tráfico más predecible (horario laboral, consultas administrativas), por lo que un
  modelo de contenedores con réplicas fijas (o autoescalado moderado) resulta más económico y
  predecible que ejecutar cada request como una función serverless individual, además de evitar
  el *cold start* en operaciones transaccionales sensibles a la latencia.
- **Proyección de crecimiento:** al estar cada microservicio contenerizado de forma independiente
  (Dockerfiles separados), el costo de escalar solo el componente que lo necesita (por ejemplo,
  duplicar réplicas de `Medical Service` en temporada alta de citas) es incremental y no obliga a
  escalar todo el sistema como un monolito.

---

## 8. Performance y Escalabilidad

- **Escalabilidad horizontal:** al ser servicios *stateless* con configuración externalizada
  (variables de entorno para `DB_HOST`, `KAFKA_BOOTSTRAP_SERVERS`, etc.), cualquier instancia
  adicional de `Patient Service` o `Medical Service` puede unirse al pool detrás del API Gateway
  sin configuración manual adicional, permitiendo escalar horizontalmente con un simple `docker
  compose up --scale`.
- **Independencia de despliegue:** cada microservicio tiene su propio `pom.xml`, `Dockerfile` y
  ciclo de vida, por lo que se puede desplegar una nueva versión de `Medical Service` sin afectar
  la disponibilidad de `Patient Service`.
- **Desacoplamiento por eventos:** como los efectos secundarios de una acción (ej. notificar tras
  crear una cita) no bloquean la respuesta HTTP, el tiempo de respuesta percibido por el usuario
  se mantiene estable incluso si los sistemas consumidores (notificaciones, emergencias) están
  bajo carga.
- **Cache-aside en lecturas:** Redis reduce la presión sobre PostgreSQL en los endpoints de
  lectura más solicitados, permitiendo que el sistema absorba más tráfico de consulta sin escalar
  proporcionalmente la base de datos.

---

## 9. Conclusión

La combinación de **microservicios con base de datos independiente**, **API Gateway con
balanceo**, **caché distribuida**, **mensajería asíncrona vía Kafka** y **cómputo serverless para
cargas impredecibles** permite que MediConnect cumpla simultáneamente con los requisitos de un
sistema administrativo estable (gestión de pacientes y citas) y con los de un módulo crítico de
alta variabilidad (emergencias), sin que ambos dominios compitan por los mismos recursos ni
comprometan la disponibilidad general de la plataforma.
