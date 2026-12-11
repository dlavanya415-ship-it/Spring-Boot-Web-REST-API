package com.library.api.dto;

import com.library.api.model.Genre;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateBookRequest(
        @NotBlank(message = "title is required and must not be blank")
        @Size(min = 1, max = 200, message = "title must be between 1 and 200 characters")
        String title,

        @NotBlank(message = "author is required and must not be blank")
        @Size(min = 2, max = 120, message = "author must be between 2 and 120 characters")
        String author,

        @NotBlank(message = "isbn is required and must not be blank")
        @Pattern(
                regexp = "^[0-9Xx\\-\\s]{10,17}$",
                message = "isbn must be a valid ISBN-10 or ISBN-13 containing digits with optional hyphens"
        )
        String isbn,

        @NotNull(message = "genre is required")
        Genre genre,

        @NotNull(message = "publicationYear is required")
        @Min(value = 1450, message = "publicationYear must be 1450 or later")
        @Max(value = 2100, message = "publicationYear must be 2100 or earlier")
        Integer publicationYear,

        @NotNull(message = "totalCopies is required")
        @Min(value = 1, message = "totalCopies must be at least 1")
        @Max(value = 1000, message = "totalCopies cannot exceed 1000")
        Integer totalCopies,

        @Min(value = 0, message = "availableCopies cannot be negative")
        Integer availableCopies,

        @Size(max = 1000, message = "description must not exceed 1000 characters")
        String description
) {
}
