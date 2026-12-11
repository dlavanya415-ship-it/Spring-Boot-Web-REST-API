package com.library.api.dto;

public record BookSearchCriteria(
        String query,
        String genre,
        Boolean availableOnly,
        Integer page,
        Integer size,
        String sortBy,
        String direction
) {
}
