# MediConnect — Entregables Técnicos y Documentales

Paquete correspondiente al rol de **lógica de negocio estructurada, frontend y documentación
analítica/arquitectónica** dentro del proyecto MediConnect.

## Estructura del repositorio

```
mediconnect/
├── patient-service/          # Fase 1 - Microservicio de Pacientes (Spring Boot 3 / Java 17)
│   ├── src/main/java/...     # Entidad, Repositorio, Servicio, Controlador REST, OpenAPI, excepciones
│   ├── src/main/resources/application.yml
│   ├── pom.xml
│   └── Dockerfile
│
├── medical-service/          # Fase 1 - Microservicio Médico (Médicos + Citas + Kafka)
│   ├── src/main/java/...     # Entidades Doctor/Appointment, Kafka producer, OpenAPI, excepciones
│   ├── src/main/resources/application.yml
│   ├── pom.xml
│   └── Dockerfile
│
├── frontend/                 # Fase 2 - Angular
│   └── src/app/
│       ├── models/patient.model.ts
│       ├── services/patient.service.ts
│       └── components/patient-list/
│           ├── patient-list.component.ts
│           ├── patient-list.component.html
│           └── patient-list.component.css
│
└── docs/
    ├── C4-PlantUML.md            # Fase 3 - Modelo C4 (Contexto, Contenedores, Componentes)
    ├── architecture-analysis.md  # Fase 4 - Análisis arquitectónico (rúbrica)
    └── cicd-monitoring.md        # Fase 5 - CI/CD y Monitoreo
```

## Cómo ejecutar cada microservicio localmente

```bash
# Patient Service (puerto 8081)
cd patient-service
mvn spring-boot:run

# Medical Service (puerto 8082) - requiere Kafka corriendo en localhost:9092
cd medical-service
mvn spring-boot:run
```

Swagger UI disponible en:
- `http://localhost:8081/swagger-ui.html` (Patient Service)
- `http://localhost:8082/swagger-ui.html` (Medical Service)

## Integración con el resto del equipo

- El **API Gateway**, **Docker Compose**, **Kafka** y las **Lambdas de emergencia** son
  responsabilidad del compañero de infraestructura. Los `Dockerfile` de este paquete están
  listos para ser referenciados desde el `docker-compose.yml` central (exponen los puertos
  `8081` y `8082`, y respetan las variables de entorno `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
  `DB_PASSWORD` y `KAFKA_BOOTSTRAP_SERVERS`).
- El Frontend Angular está preparado para consumir todo a través del API Gateway
  (`environment.apiUrl`), no directamente contra los microservicios.
