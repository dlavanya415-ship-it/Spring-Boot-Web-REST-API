package com.library.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.library.api.dto.BookResponse;
import com.library.api.dto.BookSearchCriteria;
import com.library.api.dto.CreateBookRequest;
import com.library.api.dto.PagedResponse;
import com.library.api.exception.DuplicateIsbnException;
import com.library.api.exception.InvalidRequestException;
import com.library.api.exception.ResourceNotFoundException;
import com.library.api.model.Genre;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LibraryBookServiceTest {

    private LibraryBookService service;

    @BeforeEach
    void setUp() {
        service = new LibraryBookService();
    }

    @Test
    void searchBooksFiltersByQueryGenreAndAvailabilityAndSortsDescending() {
        PagedResponse<BookResponse> result = service.searchBooks(
                new BookSearchCriteria(null, "TECHNOLOGY", true, 0, 10, "publicationYear", "desc")
        );

        assertFalse(result.items().isEmpty());
        assertEquals("publicationYear", result.sortBy());
        assertEquals("DESC", result.direction());
        assertEquals("Spring in Action", result.items().get(0).title());
        assertTrue(result.items().stream().allMatch(BookResponse::available));
    }

    @Test
    void searchBooksRejectsBlankQueryAndOutOfRangePageSize() {
        InvalidRequestException blankQueryEx = assertThrows(
                InvalidRequestException.class,
                () -> service.searchBooks(new BookSearchCriteria("   ", null, null, 0, 10, "id", "asc"))
        );
        assertEquals("query", blankQueryEx.getParameter());

        InvalidRequestException badSizeEx = assertThrows(
                InvalidRequestException.class,
                () -> service.searchBooks(new BookSearchCriteria(null, null, null, 0, 101, "id", "asc"))
        );
        assertEquals("size", badSizeEx.getParameter());
    }

    @Test
    void getBookByIdValidatesPositiveIdAndThrowsNotFoundWhenMissing() {
        InvalidRequestException nonPositiveEx = assertThrows(
                InvalidRequestException.class,
                () -> service.getBookById(0L)
        );
        assertEquals("id", nonPositiveEx.getParameter());

        assertThrows(ResourceNotFoundException.class, () -> service.getBookById(9999L));
    }

    @Test
    void createBookEnforcesIsbnLengthInventoryBoundsAndUniqueness() {
        CreateBookRequest badInventory = new CreateBookRequest(
                "Domain Driven Design",
                "Eric Evans",
                "978-0-321-12521-7",
                Genre.TECHNOLOGY,
                2003,
                2,
                5,
                null
        );
        assertThrows(InvalidRequestException.class, () -> service.createBook(badInventory));

        CreateBookRequest duplicateIsbn = new CreateBookRequest(
                "Effective Java",
                "Joshua Bloch",
                "9780134685991",
                Genre.TECHNOLOGY,
                2018,
                3,
                3,
                null
        );
        assertThrows(DuplicateIsbnException.class, () -> service.createBook(duplicateIsbn));
    }
}
