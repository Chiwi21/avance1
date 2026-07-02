package com.mediconnect.patientservice.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS abierto SOLO para pruebas locales, mientras el Frontend consume
 * directamente este microservicio (puerto 8081) sin pasar por el API
 * Gateway. Cuando el Gateway este listo, este bean debe eliminarse o
 * restringirse, ya que el Gateway sera el unico punto de entrada.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:4200")
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*");
    }

}
