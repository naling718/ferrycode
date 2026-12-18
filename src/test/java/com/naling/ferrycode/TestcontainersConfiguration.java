package com.naling.ferrycode;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {
    // Redis service (Spring Boot's built-in)
    @Bean
    @ServiceConnection(name = "redis") // Spring Boot's built-in "official address book."Standard property names: Spring Boot defines fixed, spring.data.redis.host...
    GenericContainer<?> redisContainer(){
        return new GenericContainer<>("redis:7").withExposedPorts(6379);
    }

    // RustFS service
    @Bean
    GenericContainer<?> storageContainer(){
        return new GenericContainer<>("rustfs/rustfs:1.0.4")
                .withExposedPorts(9000)
                .withEnv("RUSTFS_ACCESS_KEY", "lightstream")
                .withEnv("RUSTFS_SECRET_KEY", "lightstream-secret");
    }
    @Bean
    DynamicPropertyRegistrar storageProperties(GenericContainer<?> storageContainer){ // Custom property name
        return registry -> registry.add("lightstream.storage.endpoint",
                () -> "http://" + storageContainer.getHost() + ":" + storageContainer.getMappedPort(9000));
    }

    // Postgres
    @Bean
    @ServiceConnection
    PostgreSQLContainer postgreSQLContainer(){
        return new PostgreSQLContainer("postgres:17");
    }
}
