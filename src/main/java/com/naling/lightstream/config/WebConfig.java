package com.naling.lightstream.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Duration;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final StringRedisTemplate redisTemplate;

    public WebConfig(StringRedisTemplate redisTemplate){
        this.redisTemplate = redisTemplate;
    }

    public void addInterceptors(InterceptorRegistry registry){
        registry.addInterceptor(new RateLimitInterceptor(redisTemplate, "ratelimit:", 10, Duration.ofMinutes(5)))
                .addPathPatterns("/api/v1/file/claim/**");
        registry.addInterceptor(new RateLimitInterceptor(redisTemplate, "ratelimit:share:", 30, Duration.ofMinutes(5)))
                .addPathPatterns("/api/v1/file/share");
        registry.addInterceptor(new RateLimitInterceptor(redisTemplate, "ratelimit:auth:", 10, Duration.ofMinutes(5)))
                .addPathPatterns("/api/v1/auth/login", "/api/v1/auth/register");
    }
}
