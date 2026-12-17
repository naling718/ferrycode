package com.naling.lightstream.exception;

import com.naling.lightstream.dto.ApiError;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import software.amazon.awssdk.core.exception.SdkClientException;

import java.util.Arrays;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ClaimNotFoundException.class)
    public ResponseEntity<ApiError> handleClaimNotFound(ClaimNotFoundException ex){
        ApiError body = new ApiError(404, "Not Found", ex.getMessage());
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
    }

    @ExceptionHandler(EmptyFileException.class)
    public ResponseEntity<ApiError> handleFileEmpty(EmptyFileException ex){
        ApiError body = new ApiError(400, "Bad Request", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiError> handleTooLarge(MaxUploadSizeExceededException ex){
        ApiError body = new ApiError(413, "Content Too Large", "File must be at most 50 MB");
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).body(body);
    }

    @ExceptionHandler(MultipartException.class)
    public ResponseEntity<ApiError> handBadMultipart(MultipartException ex){
        ApiError body = new ApiError(400, "Bad Request", "Request must be multipart/form-data with a 'file' part");
        return ResponseEntity.status((HttpStatus.BAD_REQUEST)).body(body);

    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception ex){
        if (ex instanceof ErrorResponse errorResponse){
            HttpStatusCode status = errorResponse.getStatusCode();
            ApiError body = new ApiError(status.value(), "Request Error", ex.getMessage());
            return ResponseEntity.status(status).body(body);
        }
        log.error("Unexpected error", ex);
        ApiError body = new ApiError(500, "Internal Server Error", "Unexpected error");
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }

    @ExceptionHandler(RateLimitExceededException.class)
    public ResponseEntity<ApiError> handlerRateLimit(RateLimitExceededException ex){
        ApiError body = new ApiError(429, "Too Many Requests", ex.getMessage());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(body);
    }

    @ExceptionHandler(UploadQuotaExceededException.class)
    public ResponseEntity<ApiError> handleUploadQuota(UploadQuotaExceededException ex){
        ApiError body = new ApiError(429, "Too Many Requests", ex.getMessage());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(body);
    }

    @ExceptionHandler({RedisConnectionFailureException.class, QueryTimeoutException.class, SdkClientException.class})
    public ResponseEntity<ApiError> handleRedisDown(Exception ex){
        ApiError body = new ApiError(503, "Service Unavailable", "Storage is temporarily unavailable");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(body);
    }

    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ResponseEntity<ApiError> handleEmailAlreadyRegistered(EmailAlreadyRegisteredException ex){
        ApiError body = new ApiError(409, "Conflict", ex.getMessage());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleMethodArgumentNotValid(MethodArgumentNotValidException ex){
        String message = ex.getBindingResult().getFieldErrors().get(0).getDefaultMessage();
        ApiError body = new ApiError(400, "Bad Request", message);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleMalformedJson(HttpMessageNotReadableException ex){
        ApiError body = new ApiError(400, "Bad Request", "Malformed JSON request");
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ApiError> handleInvalidCredentials(InvalidCredentialsException ex) {
        ApiError body = new ApiError(401, "Unauthorized", ex.getMessage());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(body);
    }

    @ExceptionHandler(HistoryItemNotFoundException.class)
    public ResponseEntity<ApiError> handleHistoryItemNotFound(HistoryItemNotFoundException ex) {
        ApiError body = new ApiError(404, "Not Found", ex.getMessage());
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        String message = "Invalid value for '" + ex.getName() + "'";
        if (ex.getRequiredType() != null && ex.getRequiredType().isEnum()) {
            message += ": must be one of " + Arrays.toString(ex.getRequiredType().getEnumConstants());
        }
        return ResponseEntity.badRequest().body(new ApiError(400, "Bad Request", message));
    }
}
