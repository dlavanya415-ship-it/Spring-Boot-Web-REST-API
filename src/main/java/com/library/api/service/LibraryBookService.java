package com.library.api.service;

import com.library.api.dto.BookResponse;
import com.library.api.dto.BookSearchCriteria;
import com.library.api.dto.CreateBookRequest;
import com.library.api.dto.PagedResponse;
import com.library.api.exception.DuplicateIsbnException;
import com.library.api.exception.InvalidRequestException;
import com.library.api.exception.ResourceNotFoundException;
import com.library.api.model.Book;
import com.library.api.model.BookSortField;
import com.library.api.model.Genre;
import java.time.Instant;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Service;

@Service
public class LibraryBookService implements BookService {

    private static final int MAX_QUERY_LENGTH = 100;
    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 100;

    private final Map<Long, Book> booksById = new ConcurrentHashMap<>();
    private final AtomicLong idSequence = new AtomicLong(0);

    public LibraryBookService() {
        seedCatalog();
    }

    @Override
    public PagedResponse<BookResponse> searchBooks(BookSearchCriteria criteria) {
        if (criteria == null) {
            throw new InvalidRequestException("Search criteria must not be null.");
        }

        String validatedQuery = validateQueryParameter(criteria.query());
        Genre parsedGenre = criteria.genre() != null ? Genre.fromString(criteria.genre()) : null;
        int page = criteria.page() != null ? criteria.page() : 0;
        int size = criteria.size() != null ? criteria.size() : 10;
        validatePaginationParameters(page, size);

        BookSortField sortBy = criteria.sortBy() != null
                ? BookSortField.fromString(criteria.sortBy())
                : BookSortField.ID;
        boolean descending = criteria.direction() != null && parseSortDirection(criteria.direction());

        String normalizedQuery = validatedQuery == null ? null : validatedQuery.toLowerCase(Locale.ROOT);
        boolean filterAvailable = Boolean.TRUE.equals(criteria.availableOnly());

        List<Book> filtered = booksById.values().stream()
                .filter(book -> {
                    if (normalizedQuery != null) {
                        boolean matchesTitle = book.getTitle().toLowerCase(Locale.ROOT).contains(normalizedQuery);
                        boolean matchesAuthor = book.getAuthor().toLowerCase(Locale.ROOT).contains(normalizedQuery);
                        boolean matchesIsbn = normalizeIsbn(book.getIsbn())
                                .contains(normalizeIsbn(normalizedQuery));
                        if (!matchesTitle && !matchesAuthor && !matchesIsbn) {
                            return false;
                        }
                    }
                    if (parsedGenre != null && book.getGenre() != parsedGenre) {
                        return false;
                    }
                    if (filterAvailable && !book.isAvailable()) {
                        return false;
                    }
                    return true;
                })
                .sorted(sortBy.getComparator(descending))
                .toList();

        long totalElements = filtered.size();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / size);
        int fromIndex = Math.min(page * size, filtered.size());
        int toIndex = Math.min(fromIndex + size, filtered.size());

        List<BookResponse> items = filtered.subList(fromIndex, toIndex).stream()
                .map(BookResponse::from)
                .toList();

        String resolvedDirection = descending ? "DESC" : "ASC";

        Map<String, Object> appliedFilters = new LinkedHashMap<>();
        appliedFilters.put("query", validatedQuery);
        appliedFilters.put("genre", parsedGenre != null ? parsedGenre.name() : null);
        appliedFilters.put("availableOnly", criteria.availableOnly());

        return new PagedResponse<>(
                items,
                page,
                size,
                totalElements,
                totalPages,
                page == 0,
                totalPages == 0 || page >= totalPages - 1,
                page + 1 < totalPages,
                page > 0 && totalPages > 0,
                sortBy.getParamValue(),
                resolvedDirection,
                appliedFilters
        );
    }

    @Override
    public BookResponse getBookById(Long id) {
        if (id == null || id <= 0) {
            throw new InvalidRequestException(
                    "id",
                    id,
                    String.format("Path parameter 'id' must be a positive integer greater than 0, received %s.", id)
            );
        }
        Book book = booksById.get(id);
        if (book == null) {
            throw new ResourceNotFoundException(
                    String.format("Book with id %d was not found in the library catalog.", id)
            );
        }
        return BookResponse.from(book);
    }

    @Override
    public BookResponse createBook(CreateBookRequest request) {
        if (request == null) {
            throw new InvalidRequestException("Request body must not be null.");
        }

        String normalizedIsbn = normalizeIsbn(request.isbn());
        if (normalizedIsbn.length() != 10 && normalizedIsbn.length() != 13) {
            throw new InvalidRequestException(
                    "isbn",
                    request.isbn(),
                    String.format(
                            "ISBN '%s' has %d characters after stripping hyphens/spaces, but must be a 10-digit ISBN-10 or 13-digit ISBN-13.",
                            request.isbn(),
                            normalizedIsbn.length()
                    )
            );
        }

        int maxAllowedYear = Year.now().getValue() + 1;
        if (request.publicationYear() > maxAllowedYear) {
            throw new InvalidRequestException(
                    "publicationYear",
                    request.publicationYear(),
                    String.format(
                            "publicationYear (%d) cannot be further in the future than %d.",
                            request.publicationYear(),
                            maxAllowedYear
                    )
            );
        }

        int availableCopies = request.availableCopies() != null
                ? request.availableCopies()
                : request.totalCopies();

        if (availableCopies > request.totalCopies()) {
            throw new InvalidRequestException(
                    "availableCopies",
                    availableCopies,
                    String.format(
                            "availableCopies (%d) cannot exceed totalCopies (%d).",
                            availableCopies,
                            request.totalCopies()
                    )
            );
        }

        boolean duplicateExists = booksById.values().stream()
                .anyMatch(existing -> normalizeIsbn(existing.getIsbn()).equals(normalizedIsbn));
        if (duplicateExists) {
            throw new DuplicateIsbnException(request.isbn().trim());
        }

        Long id = idSequence.incrementAndGet();
        Instant now = Instant.now();
        Book created = new Book(
                id,
                request.title().trim(),
                request.author().trim(),
                request.isbn().trim(),
                request.genre(),
                request.publicationYear(),
                request.totalCopies(),
                availableCopies,
                request.description() == null ? null : request.description().trim(),
                now,
                now
        );
        booksById.put(id, created);
        return BookResponse.from(created);
    }

    private String validateQueryParameter(String query) {
        if (query == null) {
            return null;
        }
        if (query.isBlank()) {
            throw new InvalidRequestException(
                    "query",
                    query,
                    "Query parameter 'query' must not be empty or whitespace-only when provided; omit it to return all books."
            );
        }
        String trimmed = query.trim();
        if (trimmed.length() > MAX_QUERY_LENGTH) {
            throw new InvalidRequestException(
                    "query",
                    query,
                    String.format(
                            "Query parameter 'query' length (%d) exceeds the maximum allowed %d characters.",
                            trimmed.length(),
                            MAX_QUERY_LENGTH
                    )
            );
        }
        return trimmed;
    }

    private void validatePaginationParameters(int page, int size) {
        if (page < 0) {
            throw new InvalidRequestException(
                    "page",
                    page,
                    String.format("Query parameter 'page' must be 0 or greater (0-based index), received %d.", page)
            );
        }
        if (size < MIN_PAGE_SIZE || size > MAX_PAGE_SIZE) {
            throw new InvalidRequestException(
                    "size",
                    size,
                    String.format(
                            "Query parameter 'size' must be between %d and %d inclusive, received %d.",
                            MIN_PAGE_SIZE,
                            MAX_PAGE_SIZE,
                            size
                    )
            );
        }
    }

    private boolean parseSortDirection(String direction) {
        if (direction == null || direction.isBlank()) {
            throw new InvalidRequestException(
                    "direction",
                    direction,
                    "Query parameter 'direction' cannot be blank when provided. Allowed values: asc, desc."
            );
        }
        String normalized = direction.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "asc" -> false;
            case "desc" -> true;
            default -> throw new InvalidRequestException(
                    "direction",
                    direction,
                    String.format(
                            "Unsupported sort direction '%s'. Allowed values are: asc, desc.",
                            direction
                    )
            );
        };
    }

    private static String normalizeIsbn(String raw) {
        return raw.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);
    }

    private void seedCatalog() {
        List<Book> initialBooks = List.of(
                new Book(idSequence.incrementAndGet(), "Effective Java", "Joshua Bloch", "978-0-13-468599-1",
                        Genre.TECHNOLOGY, 2018, 6, 4,
                        "Comprehensive guide to best practices in Java programming and API design.",
                        Instant.parse("2025-01-10T09:00:00Z"), Instant.parse("2025-01-10T09:00:00Z")),
                new Book(idSequence.incrementAndGet(), "Designing Data-Intensive Applications", "Martin Kleppmann", "978-1-4493-7332-0",
                        Genre.TECHNOLOGY, 2017, 4, 0,
                        "Foundational principles of reliable, scalable, and maintainable distributed systems.",
                        Instant.parse("2025-01-11T10:15:00Z"), Instant.parse("2025-01-11T10:15:00Z")),
                new Book(idSequence.incrementAndGet(), "Clean Architecture", "Robert C. Martin", "978-0-13-449416-6",
                        Genre.TECHNOLOGY, 2017, 5, 2,
                        "Practical blueprint for software structure, boundaries, and maintainable systems.",
                        Instant.parse("2025-01-12T11:30:00Z"), Instant.parse("2025-01-12T11:30:00Z")),
                new Book(idSequence.incrementAndGet(), "Dune", "Frank Herbert", "978-0-441-17271-9",
                        Genre.FICTION, 1965, 5, 3,
                        "Epic science fiction chronicle set on the desert planet Arrakis.",
                        Instant.parse("2025-01-13T12:00:00Z"), Instant.parse("2025-01-13T12:00:00Z")),
                new Book(idSequence.incrementAndGet(), "Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "978-0-06-231609-7",
                        Genre.HISTORY, 2014, 7, 5,
                        "Survey of human history from the Cognitive Revolution to the modern era.",
                        Instant.parse("2025-01-14T14:20:00Z"), Instant.parse("2025-01-14T14:20:00Z")),
                new Book(idSequence.incrementAndGet(), "Cosmos", "Carl Sagan", "978-0-345-53943-4",
                        Genre.SCIENCE, 1980, 3, 1,
                        "Classic exploration of astronomy, planetary science, and humanity's place in the universe.",
                        Instant.parse("2025-01-15T15:45:00Z"), Instant.parse("2025-01-15T15:45:00Z")),
                new Book(idSequence.incrementAndGet(), "The Name of the Wind", "Patrick Rothfuss", "978-0-7564-0474-1",
                        Genre.FANTASY, 2007, 4, 0,
                        "First volume of The Kingkiller Chronicle following Kvothe's early years.",
                        Instant.parse("2025-01-16T08:10:00Z"), Instant.parse("2025-01-16T08:10:00Z")),
                new Book(idSequence.incrementAndGet(), "And Then There Were None", "Agatha Christie", "978-0-06-207348-8",
                        Genre.MYSTERY, 1939, 6, 4,
                        "Ten strangers are summoned to an isolated island in a classic locked-room mystery.",
                        Instant.parse("2025-01-17T09:30:00Z"), Instant.parse("2025-01-17T09:30:00Z")),
                new Book(idSequence.incrementAndGet(), "Steve Jobs", "Walter Isaacson", "978-1-4516-4853-9",
                        Genre.BIOGRAPHY, 2011, 4, 2,
                        "Authorized biography drawing from more than forty interviews with Steve Jobs.",
                        Instant.parse("2025-01-18T13:05:00Z"), Instant.parse("2025-01-18T13:05:00Z")),
                new Book(idSequence.incrementAndGet(), "Thinking, Fast and Slow", "Daniel Kahneman", "978-0-374-53355-7",
                        Genre.NON_FICTION, 2011, 5, 3,
                        "Examination of the two systems that drive human judgment and decision-making.",
                        Instant.parse("2025-01-19T16:40:00Z"), Instant.parse("2025-01-19T16:40:00Z")),
                new Book(idSequence.incrementAndGet(), "A Brief History of Time", "Stephen Hawking", "978-0-553-38016-3",
                        Genre.SCIENCE, 1988, 3, 2,
                        "Accessible introduction to black holes, relativity, and quantum cosmology.",
                        Instant.parse("2025-01-20T17:15:00Z"), Instant.parse("2025-01-20T17:15:00Z")),
                new Book(idSequence.incrementAndGet(), "Spring in Action", "Craig Walls", "978-1-61729-757-1",
                        Genre.TECHNOLOGY, 2022, 4, 3,
                        "Hands-on guide to building modern REST APIs and reactive services with Spring Boot.",
                        Instant.parse("2025-01-21T18:00:00Z"), Instant.parse("2025-01-21T18:00:00Z"))
        );

        for (Book book : initialBooks) {
            booksById.put(book.getId(), book);
        }
    }
}
