package com.library.api.model;

import com.library.api.exception.InvalidRequestException;
import java.util.Arrays;
import java.util.stream.Collectors;

public enum Genre {
    FICTION,
    NON_FICTION,
    SCIENCE,
    TECHNOLOGY,
    HISTORY,
    BIOGRAPHY,
    MYSTERY,
    FANTASY;

    public static Genre fromString(String rawGenre) {
        if (rawGenre == null || rawGenre.isBlank()) {
            throw new InvalidRequestException(
                    "genre",
                    rawGenre,
                    "Query parameter 'genre' cannot be blank when provided. Allowed values: " + allowedValuesList()
            );
        }
        String normalized = rawGenre.trim().toUpperCase().replace('-', '_').replace(' ', '_');
        return Arrays.stream(values())
                .filter(g -> g.name().equals(normalized))
                .findFirst()
                .orElseThrow(() -> new InvalidRequestException(
                        "genre",
                        rawGenre,
                        String.format(
                                "Unsupported genre '%s'. Allowed values are: %s.",
                                rawGenre,
                                allowedValuesList()
                        )
                ));
    }

    public static String allowedValuesList() {
        return Arrays.stream(values())
                .map(Enum::name)
                .collect(Collectors.joining(", "));
    }
}
