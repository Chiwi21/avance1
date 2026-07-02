package com.mediconnect.patientservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Configuracion centralizada de OpenAPI 3 para que el API Gateway
 * pueda agregar la documentacion de este microservicio en SwaggerHub.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI patientServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("MediConnect - Patient Service API")
                        .description("Microservicio encargado de la gestion de pacientes: "
                                + "registro, actualizacion, consulta e historial basico.")
                        .version("v1.0.0")
                        .contact(new Contact().name("Equipo MediConnect").email("dev@mediconnect.edu"))
                        .license(new License().name("Uso Academico").url("https://mediconnect.edu/license")));
    }
}
