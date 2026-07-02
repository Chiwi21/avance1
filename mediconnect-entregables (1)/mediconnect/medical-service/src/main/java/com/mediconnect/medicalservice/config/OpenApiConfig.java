package com.mediconnect.medicalservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI medicalServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("MediConnect - Medical Service API")
                        .description("Microservicio encargado de la gestion de medicos y citas medicas. "
                                + "Publica eventos de dominio en Apache Kafka.")
                        .version("v1.0.0")
                        .contact(new Contact().name("Equipo MediConnect").email("dev@mediconnect.edu"))
                        .license(new License().name("Uso Academico").url("https://mediconnect.edu/license")));
    }
}
