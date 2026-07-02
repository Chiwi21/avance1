# MediConnect — Modelo C4 (PlantUML / C4-PlantUML)

> Estos diagramas usan la librería `C4-PlantUML` (https://github.com/plantuml-stdlib/C4-PlantUML).
> Se pueden pegar directamente en PlantUML online, en un plugin de VSCode/IntelliJ, o importar
> como referencia estructural en Icepanel.

---

## Nivel 1 — Diagrama de Contexto del Sistema

```plantuml
@startuml C4_Context_MediConnect
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Context.puml

LAYOUT_WITH_LEGEND()

Person(patient, "Paciente", "Persona que solicita citas, consulta su historial y reporta emergencias.")
Person(doctor, "Médico", "Profesional de salud que gestiona su agenda, atiende citas y actualiza historiales.")
Person(admin, "Administrador Clínico", "Gestiona usuarios, médicos y configuración general de la plataforma.")

System(mediconnect, "MediConnect", "Plataforma de gestión de servicios médicos basada en microservicios: citas, pacientes, médicos y emergencias.")

System_Ext(emailSystem, "Servicio de Notificaciones (Email/SMS)", "Proveedor externo (ej. SendGrid/Twilio) usado para notificar citas y alertas.")
System_Ext(paymentSystem, "Pasarela de Pagos", "Sistema externo para el cobro de consultas/citas particulares.")

Rel(patient, mediconnect, "Agenda citas, consulta historial, reporta emergencias", "HTTPS")
Rel(doctor, mediconnect, "Gestiona agenda y actualiza historiales clínicos", "HTTPS")
Rel(admin, mediconnect, "Administra médicos, pacientes y parámetros del sistema", "HTTPS")
Rel(mediconnect, emailSystem, "Envía notificaciones de citas y alertas", "API REST/SMTP")
Rel(mediconnect, paymentSystem, "Procesa pagos de consultas", "API REST")

@enduml
```

**Descripción narrativa (Nivel 1):**
El sistema **MediConnect** es el punto central de interacción para tres actores: el **Paciente**
(agenda y consulta su información), el **Médico** (gestiona su agenda y el historial de sus
pacientes) y el **Administrador Clínico** (gobierna la plataforma). MediConnect se apoya en dos
sistemas externos: un proveedor de notificaciones y una pasarela de pagos, ambos consumidos vía API.

---

## Nivel 2 — Diagrama de Contenedores

```plantuml
@startuml C4_Container_MediConnect
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Container.puml

LAYOUT_WITH_LEGEND()

Person(patient, "Paciente")
Person(doctor, "Médico")

System_Boundary(mediconnect, "MediConnect") {

    Container(spa, "Frontend Web (SPA)", "Angular 17", "Interfaz de usuario para pacientes, médicos y administradores.")

    Container(gateway, "API Gateway", "Spring Cloud Gateway", "Punto de entrada único: enruta peticiones, aplica balanceo de carga, agrega documentación Swagger y gestiona autenticación.")

    Container(patientSvc, "Patient Service", "Spring Boot 3 / Java 17", "CRUD de pacientes e historial básico. Expone API REST documentada con OpenAPI 3.")

    Container(medicalSvc, "Medical Service", "Spring Boot 3 / Java 17", "Gestión de médicos y citas médicas. Publica eventos en Kafka.")

    Container(emergencySvc, "Emergency Service", "AWS Lambda (Serverless / Node.js o Java)", "Procesa eventos de emergencia con escalado automático y pago por uso.")

    ContainerQueue(kafka, "Apache Kafka", "Message Broker", "Bus de eventos asíncronos: appointment-created-event, emergency-triggered-event, etc.")

    ContainerDb(postgresPatient, "PostgreSQL (Patients DB)", "Base de datos relacional", "Almacena datos estructurados de pacientes.")
    ContainerDb(postgresMedical, "PostgreSQL (Medical DB)", "Base de datos relacional", "Almacena médicos y citas médicas.")
    ContainerDb(mongo, "MongoDB", "Base de datos NoSQL", "Almacena eventos de emergencia y registros semi-estructurados de alta escritura.")
}

System_Ext(notificationSystem, "Servicio de Notificaciones", "Email/SMS externo")

Rel(patient, spa, "Usa", "HTTPS")
Rel(doctor, spa, "Usa", "HTTPS")
Rel(spa, gateway, "Consume API REST", "HTTPS/JSON")

Rel(gateway, patientSvc, "Enruta y balancea", "HTTP/REST")
Rel(gateway, medicalSvc, "Enruta y balancea", "HTTP/REST")
Rel(gateway, emergencySvc, "Enruta peticiones de emergencia", "HTTPS")

Rel(patientSvc, postgresPatient, "Lee/Escribe", "JDBC")
Rel(medicalSvc, postgresMedical, "Lee/Escribe", "JDBC")

Rel(medicalSvc, kafka, "Publica appointment-created-event", "Kafka Protocol")
Rel(emergencySvc, kafka, "Publica/Consume eventos de emergencia", "Kafka Protocol")
Rel(kafka, emergencySvc, "Dispara procesamiento asíncrono", "Kafka Protocol")
Rel(emergencySvc, mongo, "Persiste eventos de emergencia", "Driver MongoDB")

Rel(kafka, notificationSystem, "Dispara notificaciones (vía consumer)", "Kafka -> API REST")

@enduml
```

**Descripción narrativa (Nivel 2):**
El **API Gateway** es el único punto de entrada desde el **Frontend Angular**, responsable de
enrutar, balancear carga entre réplicas y centralizar la documentación Swagger de los
microservicios. **Patient Service** y **Medical Service** son contenedores independientes, cada
uno con su propia base de datos **PostgreSQL** (patrón *Database per Service*). El **Medical
Service** publica eventos de dominio en **Apache Kafka**, que son consumidos de forma asíncrona
por el **Emergency Service** (funciones Lambda serverless) y por el sistema de notificaciones.
El Emergency Service persiste sus registros en **MongoDB**, elegido por su flexibilidad de
esquema y alta velocidad de escritura ante picos de eventos de emergencia.

---

## Nivel 3 — Diagrama de Componentes (Patient Service)

```plantuml
@startuml C4_Component_PatientService
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Component.puml

LAYOUT_WITH_LEGEND()

Container(gateway, "API Gateway", "Spring Cloud Gateway")
ContainerDb(postgresPatient, "PostgreSQL (Patients DB)", "Base de datos relacional")
ContainerDb(redisCache, "Redis Cache", "Cache en memoria (opcional/futuro)")

Container_Boundary(patientSvc, "Patient Service") {

    Component(patientController, "PatientController", "Spring @RestController", "Expone endpoints REST /api/v1/patients documentados con OpenAPI 3.")

    Component(globalExceptionHandler, "GlobalExceptionHandler", "@RestControllerAdvice", "Centraliza el manejo de errores y validaciones.")

    Component(patientService, "PatientService", "Spring @Service", "Contiene la lógica de negocio: creación, actualización, borrado lógico y consulta cacheada de pacientes.")

    Component(patientRepository, "PatientRepository", "Spring Data JPA Repository", "Abstrae el acceso a datos sobre la tabla patients, aprovechando índices por documentNumber y lastName.")

    Component(patientEntity, "Patient Entity", "JPA @Entity", "Modelo de datos mapeado a la tabla patients en PostgreSQL.")

    Component(patientDTO, "PatientDTO", "Java Record/POJO + Bean Validation", "Objeto de transferencia validado en la capa de entrada/salida de la API.")

    Component(openApiConfig, "OpenApiConfig", "Spring @Configuration", "Configura los metadatos globales de OpenAPI 3 (título, versión, contacto) para SwaggerHub.")
}

Rel(gateway, patientController, "Enruta solicitudes HTTP", "REST/JSON")
Rel(patientController, patientDTO, "Recibe/retorna")
Rel(patientController, patientService, "Delega lógica de negocio")
Rel(patientController, globalExceptionHandler, "Delega manejo de errores")
Rel(patientService, patientRepository, "Usa")
Rel(patientService, redisCache, "Cachea consultas frecuentes (findById)", "Cache Abstraction")
Rel(patientRepository, patientEntity, "Persiste/Consulta")
Rel(patientRepository, postgresPatient, "JDBC", "SQL")
Rel(openApiConfig, patientController, "Documenta")

@enduml
```

**Descripción narrativa (Nivel 3):**
Dentro del **Patient Service**, el `PatientController` expone la API REST y delega toda la
lógica de negocio a `PatientService`, el cual utiliza `PatientRepository` (Spring Data JPA) para
interactuar con PostgreSQL a través de la entidad `Patient`. Las consultas de lectura más
frecuentes (`findById`) están anotadas con `@Cacheable`, dejando preparado el componente para
integrarse con **Redis** sin cambios estructurales. `GlobalExceptionHandler` centraliza los
errores de validación y recursos no encontrados, y `OpenApiConfig` asegura que toda la superficie
de la API quede documentada para su consolidación en SwaggerHub vía el API Gateway.
