package com.library.api.exception;

import com.library.api.dto.ApiErrorResponse.FieldErrorDetail;
import java.util.List;
import org.springframework.http.HttpStatus;

public abstract class LibraryDomainException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final List<FieldErrorDetail> fieldErrors;

    protected LibraryDomainException(
            HttpStatus status,
            String errorCode,
            String message,
            List<FieldErrorDetail> fieldErrors
    ) {
        super(message);
        this.status = status;
        this.errorCode = errorCode;
        this.fieldErrors = fieldErrors == null ? List.of() : List.copyOf(fieldErrors);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public List<FieldErrorDetail> getFieldErrors() {
        return fieldErrors;
    }
}
