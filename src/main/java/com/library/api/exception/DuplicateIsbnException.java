package com.library.api.exception;

import com.library.api.dto.ApiErrorResponse.FieldErrorDetail;
import java.util.List;
import org.springframework.http.HttpStatus;

public class DuplicateIsbnException extends LibraryDomainException {

    private final String isbn;

    public DuplicateIsbnException(String isbn) {
        super(
                HttpStatus.CONFLICT,
                "DUPLICATE_ISBN",
                String.format("A book with ISBN '%s' already exists in the catalog.", isbn),
                List.of(new FieldErrorDetail(
                        "isbn",
                        isbn,
                        String.format("A book with ISBN '%s' already exists in the catalog.", isbn)
                ))
        );
        this.isbn = isbn;
    }

    public String getIsbn() {
        return isbn;
    }
}
