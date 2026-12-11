package com.library.api.exception;

import com.library.api.dto.ApiErrorResponse.FieldErrorDetail;
import java.util.List;
import org.springframework.http.HttpStatus;

public class InvalidRequestException extends LibraryDomainException {

    private final String parameter;
    private final Object rejectedValue;

    public InvalidRequestException(String message) {
        super(HttpStatus.BAD_REQUEST, "INVALID_INPUT", message, List.of());
        this.parameter = null;
        this.rejectedValue = null;
    }

    public InvalidRequestException(String parameter, Object rejectedValue, String message) {
        super(
                HttpStatus.BAD_REQUEST,
                "INVALID_INPUT",
                message,
                parameter != null
                        ? List.of(new FieldErrorDetail(parameter, rejectedValue, message))
                        : List.of()
        );
        this.parameter = parameter;
        this.rejectedValue = rejectedValue;
    }

    public String getParameter() {
        return parameter;
    }

    public Object getRejectedValue() {
        return rejectedValue;
    }
}
