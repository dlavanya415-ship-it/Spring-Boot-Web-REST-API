package com.library.api.model;

import com.library.api.exception.InvalidRequestException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.stream.Collectors;

public enum BookSortField {
    ID("id", Comparator.comparing(Book::getId)),
    TITLE("title", Comparator.comparing((Book b) -> b.getTitle().toLowerCase()).thenComparing(Book::getId)),
    AUTHOR("author", Comparator.comparing((Book b) -> b.getAuthor().toLowerCase()).thenComparing(Book::getId)),
    PUBLICATION_YEAR("publicationYear", Comparator.comparingInt(Book::getPublicationYear).thenComparing(Book::getId)),
    AVAILABLE_COPIES("availableCopies", Comparator.comparingInt(Book::getAvailableCopies).thenComparing(Book::getId)),
    GENRE("genre", Comparator.comparing((Book b) -> b.getGenre().name()).thenComparing(Book::getId));

    private final String paramValue;
    private final Comparator<Book> comparator;

    BookSortField(String paramValue, Comparator<Book> comparator) {
        this.paramValue = paramValue;
        this.comparator = comparator;
    }

    public String getParamValue() {
        return paramValue;
    }

    public Comparator<Book> getComparator(boolean descending) {
        return descending ? comparator.reversed() : comparator;
    }

    public static BookSortField fromString(String rawSortBy) {
        if (rawSortBy == null || rawSortBy.isBlank()) {
            throw new InvalidRequestException(
                    "sortBy",
                    rawSortBy,
                    "Query parameter 'sortBy' cannot be blank when provided. Allowed values: " + allowedValuesList()
            );
        }
        String trimmed = rawSortBy.trim();
        return Arrays.stream(values())
                .filter(field -> field.paramValue.equalsIgnoreCase(trimmed)
                        || field.name().equalsIgnoreCase(trimmed))
                .findFirst()
                .orElseThrow(() -> new InvalidRequestException(
                        "sortBy",
                        rawSortBy,
                        String.format(
                                "Unsupported sortBy field '%s'. Allowed values are: %s.",
                                rawSortBy,
                                allowedValuesList()
                        )
                ));
    }

    public static String allowedValuesList() {
        return Arrays.stream(values())
                .map(BookSortField::getParamValue)
                .collect(Collectors.joining(", "));
    }
}
