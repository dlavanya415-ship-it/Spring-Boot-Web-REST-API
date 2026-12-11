package com.library.api.dto;

import java.util.List;
import java.util.Map;

public record PagedResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last,
        boolean hasNext,
        boolean hasPrevious,
        String sortBy,
        String direction,
        Map<String, Object> appliedFilters
) {
}
