package com.library.api.exception;

import com.fasterxml.jackson.databind.exc.InvalidFormatException;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.library.api.dto.ApiErrorResponse;
import com.library.api.dto.ApiErrorResponse.FieldErrorDetail;
import com.library.api.model.Genre;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleValidationErrors(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        List<FieldErrorDetail> details = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> new FieldErrorDetail(
                        error.getField(),
                        error.getRejectedValue(),
                        error.getDefaultMessage()
                ))
                .toList();

        String summary = details.size() == 1
                ? details.get(0).reason()
                : String.format("Request validation failed on %d field(s). Check fieldErrors for details.", details.size());

        return buildError(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_FAILED",
                summary,
                request.getRequestURI(),
                details
        );
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        List<FieldErrorDetail> details = ex.getConstraintViolations().stream()
                .map(violation -> {
                    String path = violation.getPropertyPath().toString();
                    String param = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
                    return new FieldErrorDetail(param, violation.getInvalidValue(), violation.getMessage());
                })
                .toList();

        String summary = details.isEmpty()
                ? "One or more request parameters failed constraint validation."
                : details.get(0).reason();

        return buildError(
                HttpStatus.BAD_REQUEST,
                "CONSTRAINT_VIOLATION",
                summary,
                request.getRequestURI(),
                details
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        String paramName = ex.getName();
        Object rejected = ex.getValue();
        Class<?> requiredType = ex.getRequiredType();

        String expectedHint;
        if (requiredType == Boolean.class || requiredType == boolean.class) {
            expectedHint = "a boolean ('true' or 'false')";
        } else if (requiredType == Integer.class || requiredType == int.class) {
            expectedHint = "a 32-bit integer (e.g. 0, 10)";
        } else if (requiredType == Long.class || requiredType == long.class) {
            expectedHint = "a positive integer ID (e.g. 1)";
        } else if (requiredType != null) {
            expectedHint = requiredType.getSimpleName();
        } else {
            expectedHint = "a valid value";
        }

        String message = String.format(
                "Parameter '%s' must be %s, but received '%s'.",
                paramName,
                expectedHint,
                rejected
        );

        return buildError(
                HttpStatus.BAD_REQUEST,
                "TYPE_MISMATCH",
                message,
                request.getRequestURI(),
                List.of(new FieldErrorDetail(paramName, rejected, message))
        );
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiErrorResponse> handleMissingParam(
            MissingServletRequestParameterException ex,
            HttpServletRequest request
    ) {
        String message = String.format(
                "Required query parameter '%s' of type %s is missing.",
                ex.getParameterName(),
                ex.getParameterType()
        );
        return buildError(
                HttpStatus.BAD_REQUEST,
                "MISSING_PARAMETER",
                message,
                request.getRequestURI(),
                List.of(new FieldErrorDetail(ex.getParameterName(), null, message))
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleUnreadableBody(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        Throwable cause = ex.getCause();

        if (cause instanceof UnrecognizedPropertyException unrecognized) {
            String field = unrecognized.getPropertyName();
            String message = String.format(
                    "Unknown JSON field '%s' is not accepted. Allowed fields: title, author, isbn, genre, publicationYear, totalCopies, availableCopies, description.",
                    field
            );
            return buildError(
                    HttpStatus.BAD_REQUEST,
                    "UNKNOWN_PROPERTY",
                    message,
                    request.getRequestURI(),
                    List.of(new FieldErrorDetail(field, null, message))
            );
        }

        if (cause instanceof InvalidFormatException invalidFormat) {
            String field = invalidFormat.getPath().isEmpty()
                    ? "requestBody"
                    : invalidFormat.getPath().get(invalidFormat.getPath().size() - 1).getFieldName();
            Object value = invalidFormat.getValue();
            String targetType = invalidFormat.getTargetType() != null
                    ? invalidFormat.getTargetType().getSimpleName()
                    : "expected type";

            String reason;
            if (invalidFormat.getTargetType() == Genre.class) {
                reason = String.format(
                        "Invalid genre '%s'. Allowed values: %s.",
                        value,
                        Genre.allowedValuesList()
                );
            } else {
                reason = String.format(
                        "Field '%s' could not parse value '%s' as %s.",
                        field,
                        value,
                        targetType
                );
            }

            return buildError(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_FIELD_FORMAT",
                    reason,
                    request.getRequestURI(),
                    List.of(new FieldErrorDetail(field, value, reason))
            );
        }

        String fallbackMessage = "Request body is missing or contains malformed JSON. Ensure Content-Type is application/json and the payload is valid JSON.";
        return buildError(
                HttpStatus.BAD_REQUEST,
                "MALFORMED_JSON",
                fallbackMessage,
                request.getRequestURI(),
                List.of()
        );
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request
    ) {
        String supported = ex.getSupportedHttpMethods() != null
                ? ex.getSupportedHttpMethods().toString()
                : "GET, POST";
        String message = String.format(
                "HTTP method '%s' is not supported for %s. Supported methods: %s.",
                ex.getMethod(),
                request.getRequestURI(),
                supported
        );
        return buildError(
                HttpStatus.METHOD_NOT_ALLOWED,
                "METHOD_NOT_ALLOWED",
                message,
                request.getRequestURI(),
                List.of()
        );
    }

    @ExceptionHandler(LibraryDomainException.class)
    public ResponseEntity<ApiErrorResponse> handleDomainException(
            LibraryDomainException ex,
            HttpServletRequest request
    ) {
        return buildError(
                ex.getStatus(),
                ex.getErrorCode(),
                ex.getMessage(),
                request.getRequestURI(),
                ex.getFieldErrors()
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpectedError(
            Exception ex,
            HttpServletRequest request
    ) {
        return buildError(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "An unexpected internal error occurred while processing the request.",
                request.getRequestURI(),
                List.of()
        );
    }

    private ResponseEntity<ApiErrorResponse> buildError(
            HttpStatus status,
            String code,
            String message,
            String path,
            List<FieldErrorDetail> fieldErrors
    ) {
        ApiErrorResponse body = new ApiErrorResponse(
                Instant.now(),
                status.value(),
                status.getReasonPhrase(),
                code,
                Objects.requireNonNullElse(message, status.getReasonPhrase()),
                path,
                fieldErrors
        );
        return ResponseEntity.status(status).body(body);
    }
}
