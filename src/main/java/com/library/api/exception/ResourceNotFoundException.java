package com.library.api.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends LibraryDomainException {

    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", message, List.of());
    }
}
