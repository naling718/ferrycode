package com.naling.ferrycode.config;

import com.naling.ferrycode.exception.RateLimitExceededException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.servlet.HandlerInterceptor;

import java.time.Duration;

public class RateLimitInterceptor implements HandlerInterceptor {
    private final String keyPrefix;
    private final int maxAttempts;
    private final Duration window;
    private final StringRedisTemplate redisTemplate;

    // HandlerInterceptor Spring MVC's hook to run code before (preHandle) or after a controller
    public RateLimitInterceptor(StringRedisTemplate redisTemplate, String keyPrefix, int maxAttempts, Duration window){
        this.redisTemplate = redisTemplate;
        this.keyPrefix = keyPrefix;
        this.maxAttempts = maxAttempts;
        this.window = window;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler){
        String client = request.getUserPrincipal() != null
                ? "user:" + request.getUserPrincipal().getName()
                : request.getRemoteAddr();

        String key = this.keyPrefix + client;
        Long count = redisTemplate.opsForValue().increment(key);
        // starts the window only on the first request.
        if (count != null && count == 1){
            redisTemplate.expire(key, this.window);
        }
        // over the limit
        if (count != null && count > this.maxAttempts){
            throw new RateLimitExceededException();
        }
        return true;
    }
}
