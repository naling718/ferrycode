package com.naling.lightstream.config;

import com.naling.lightstream.dto.ApiError;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI lightstreamOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Lightstream API")
                        .version("v1")
                        .description("Share a file with a 4-character code and claim it on another device."))
                // A relative server URL: the spec is the same whichever host or port the app runs on
                .servers(List.of(new Server().url("/")))
                // Lets Swagger UI send a JWT: click "Authorize" and paste the accessToken from /auth/login
                .components(new Components().addSecuritySchemes("bearerAuth", new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")));
    }

    /**
     * Two facts springdoc cannot see from the code on its own:
     * 1. Every error, from GlobalExceptionHandler or the 401 entry point, has the ApiError shape.
     * 2. The DTOs are records whose fields are never null, so every property is always present.
     */
    @Bean
    @SuppressWarnings("rawtypes")
    OpenApiCustomizer errorsAndRequiredFields() {
        return openApi -> {
            var schemas = openApi.getComponents().getSchemas();
            schemas.putAll(ModelConverters.getInstance().read(ApiError.class));

            for (Schema schema : schemas.values()) {
                if (schema.getRequired() == null && schema.getProperties() != null) {
                    schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
                }
            }

            ApiResponse error = new ApiResponse()
                    .description("Error, with the reason in message")
                    .content(new Content().addMediaType("application/json",
                            new MediaType().schema(new Schema<>().$ref("#/components/schemas/ApiError"))));
            openApi.getPaths().values().forEach(path -> path.readOperations()
                    .forEach(operation -> operation.getResponses().addApiResponse("default", error)));
        };
    }
}
