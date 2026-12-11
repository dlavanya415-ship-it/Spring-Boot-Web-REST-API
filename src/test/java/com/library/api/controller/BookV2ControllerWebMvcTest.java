package com.library.api.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.library.api.config.CorsConfig;
import com.library.api.dto.BookResponse;
import com.library.api.dto.BookSearchCriteria;
import com.library.api.dto.PagedResponse;
import com.library.api.exception.DuplicateIsbnException;
import com.library.api.exception.GlobalExceptionHandler;
import com.library.api.exception.InvalidRequestException;
import com.library.api.exception.ResourceNotFoundException;
import com.library.api.model.Genre;
import com.library.api.service.BookService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(BookV2Controller.class)
@Import({CorsConfig.class, GlobalExceptionHandler.class})
class BookV2ControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BookService bookService;

    @Test
    void getBooksForwardsQueryFiltersAndPaginationToService() throws Exception {
        BookResponse sample = new BookResponse(
                1L,
                "Effective Java",
                "Joshua Bloch",
                "978-0-13-468599-1",
                Genre.TECHNOLOGY,
                2018,
                6,
                4,
                true,
                "Java best practices.",
                Instant.parse("2025-01-10T09:00:00Z"),
                Instant.parse("2025-01-10T09:00:00Z")
        );

        PagedResponse<BookResponse> paged = new PagedResponse<>(
                List.of(sample),
                1,
                5,
                6L,
                2,
                false,
                true,
                false,
                true,
                "title",
                "DESC",
                Map.of("query", "Java", "genre", "TECHNOLOGY", "availableOnly", true)
        );

        when(bookService.searchBooks(any(BookSearchCriteria.class))).thenReturn(paged);

        mockMvc.perform(get("/api/v2/books")
                        .param("query", "Java")
                        .param("genre", "TECHNOLOGY")
                        .param("availableOnly", "true")
                        .param("page", "1")
                        .param("size", "5")
                        .param("sortBy", "title")
                        .param("direction", "desc"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Total-Count", "6"))
                .andExpect(jsonPath("$.items[0].title").value("Effective Java"))
                .andExpect(jsonPath("$.sortBy").value("title"))
                .andExpect(jsonPath("$.direction").value("DESC"));

        ArgumentCaptor<BookSearchCriteria> captor = ArgumentCaptor.forClass(BookSearchCriteria.class);
        verify(bookService).searchBooks(captor.capture());
        BookSearchCriteria captured = captor.getValue();
        org.junit.jupiter.api.Assertions.assertEquals("Java", captured.query());
        org.junit.jupiter.api.Assertions.assertEquals("TECHNOLOGY", captured.genre());
        org.junit.jupiter.api.Assertions.assertEquals(Boolean.TRUE, captured.availableOnly());
        org.junit.jupiter.api.Assertions.assertEquals(1, captured.page());
        org.junit.jupiter.api.Assertions.assertEquals(5, captured.size());
        org.junit.jupiter.api.Assertions.assertEquals("title", captured.sortBy());
        org.junit.jupiter.api.Assertions.assertEquals("desc", captured.direction());
    }

    @Test
    void getBooksMapsServiceInvalidRequestExceptionTo400() throws Exception {
        when(bookService.searchBooks(any(BookSearchCriteria.class)))
                .thenThrow(new InvalidRequestException("genre", "ROMANCE", "Unsupported genre 'ROMANCE'."));

        mockMvc.perform(get("/api/v2/books").param("genre", "ROMANCE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message").value("Unsupported genre 'ROMANCE'."))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("genre"));
    }

    @Test
    void getBookByIdMapsNotFoundAndTypeMismatchCorrectly() throws Exception {
        when(bookService.getBookById(404L))
                .thenThrow(new ResourceNotFoundException("Book with id 404 was not found in the library catalog."));

        mockMvc.perform(get("/api/v2/books/404"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.message", containsString("404")));

        mockMvc.perform(get("/api/v2/books/invalid-id"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TYPE_MISMATCH"))
                .andExpect(jsonPath("$.message", containsString("Parameter 'id'")));
    }

    @Test
    void createBookValidatesRequestBodyBeforeCallingService() throws Exception {
        String invalidPayload = """
                {
                  "title": "   ",
                  "author": "A",
                  "isbn": "123",
                  "genre": "SCIENCE",
                  "publicationYear": 2020,
                  "totalCopies": 0
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors", hasSize(4)));

        verifyNoInteractions(bookService);
    }

    @Test
    void createBookMapsDuplicateIsbnTo409Conflict() throws Exception {
        when(bookService.createBook(any()))
                .thenThrow(new DuplicateIsbnException("978-0-13-468599-1"));

        String validPayload = """
                {
                  "title": "Effective Java",
                  "author": "Joshua Bloch",
                  "isbn": "978-0-13-468599-1",
                  "genre": "TECHNOLOGY",
                  "publicationYear": 2018,
                  "totalCopies": 5
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validPayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_ISBN"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("isbn"));
    }
}
