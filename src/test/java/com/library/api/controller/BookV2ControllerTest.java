package com.library.api.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class BookV2ControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void getBooksReturnsPaginatedCatalogWithMetadata() throws Exception {
        mockMvc.perform(get("/api/v2/books")
                        .param("page", "0")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Total-Count"))
                .andExpect(jsonPath("$.items", hasSize(5)))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(12)))
                .andExpect(jsonPath("$.hasNext").value(true));
    }

    @Test
    void getBooksFiltersByGenreQueryAndAvailability() throws Exception {
        mockMvc.perform(get("/api/v2/books")
                        .param("query", "Java")
                        .param("genre", "TECHNOLOGY")
                        .param("availableOnly", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].title").value("Effective Java"))
                .andExpect(jsonPath("$.items[0].available").value(true));
    }

    @Test
    void getBooksRejectsInvalidGenreWithActionable400() throws Exception {
        mockMvc.perform(get("/api/v2/books")
                        .param("genre", "ROMANCE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("Unsupported genre 'ROMANCE'")))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("genre"));
    }

    @Test
    void getBooksRejectsNegativePageAndOversizedPageSizeWith400() throws Exception {
        mockMvc.perform(get("/api/v2/books").param("page", "-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("'page' must be 0 or greater")));

        mockMvc.perform(get("/api/v2/books").param("size", "250"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("between 1 and 100")));
    }

    @Test
    void getBooksRejectsTypeMismatchParametersWithActionable400() throws Exception {
        mockMvc.perform(get("/api/v2/books").param("page", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TYPE_MISMATCH"))
                .andExpect(jsonPath("$.message", containsString("Parameter 'page' must be a 32-bit integer")));

        mockMvc.perform(get("/api/v2/books").param("availableOnly", "maybe"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TYPE_MISMATCH"))
                .andExpect(jsonPath("$.message", containsString("boolean ('true' or 'false')")));
    }

    @Test
    void getBooksSortsByFieldAndDirection() throws Exception {
        mockMvc.perform(get("/api/v2/books")
                        .param("sortBy", "publicationYear")
                        .param("direction", "desc")
                        .param("size", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sortBy").value("publicationYear"))
                .andExpect(jsonPath("$.direction").value("DESC"))
                .andExpect(jsonPath("$.items[0].title").value("Spring in Action"));
    }

    @Test
    void getBooksRejectsInvalidSortByAndDirectionWith400() throws Exception {
        mockMvc.perform(get("/api/v2/books").param("sortBy", "price"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("Unsupported sortBy field 'price'")))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("sortBy"));

        mockMvc.perform(get("/api/v2/books").param("direction", "sideways"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("Unsupported sort direction 'sideways'")))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("direction"));
    }

    @Test
    void getBookByIdReturnsBookAndPreservesCorsHeaders() throws Exception {
        mockMvc.perform(get("/api/v2/books/1")
                        .header("Origin", "http://localhost:3000"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"))
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.title").value("Effective Java"));
    }

    @Test
    void getBookByIdRejectsNonPositiveAndNonNumericIdsWith400AndMissingWith404() throws Exception {
        mockMvc.perform(get("/api/v2/books/0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("greater than 0")));

        mockMvc.perform(get("/api/v2/books/not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TYPE_MISMATCH"))
                .andExpect(jsonPath("$.message", containsString("Parameter 'id'")));

        mockMvc.perform(get("/api/v2/books/9999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"))
                .andExpect(jsonPath("$.message", containsString("Book with id 9999 was not found")));
    }

    @Test
    void createBookSucceedsWith201AndLocationHeader() throws Exception {
        String payload = """
                {
                  "title": "Refactoring",
                  "author": "Martin Fowler",
                  "isbn": "978-0-13-475759-9",
                  "genre": "TECHNOLOGY",
                  "publicationYear": 2018,
                  "totalCopies": 4,
                  "availableCopies": 4,
                  "description": "Improving the design of existing code."
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/api/v2/books/")))
                .andExpect(jsonPath("$.title").value("Refactoring"))
                .andExpect(jsonPath("$.available").value(true));
    }

    @Test
    void createBookRejectsBeanValidationViolationsWithFieldErrors() throws Exception {
        String invalidPayload = """
                {
                  "title": "",
                  "author": "A",
                  "isbn": "bad-isbn",
                  "genre": "TECHNOLOGY",
                  "publicationYear": 1200,
                  "totalCopies": 0
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors", hasSize(5)));
    }

    @Test
    void createBookRejectsDuplicateIsbnWith409AndUnknownFieldWith400() throws Exception {
        String duplicatePayload = """
                {
                  "title": "Effective Java Copy",
                  "author": "Joshua Bloch",
                  "isbn": "978-0-13-468599-1",
                  "genre": "TECHNOLOGY",
                  "publicationYear": 2018,
                  "totalCopies": 3
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicatePayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_ISBN"))
                .andExpect(jsonPath("$.message", containsString("already exists")));

        String unknownFieldPayload = """
                {
                  "title": "Valid Title",
                  "author": "Valid Author",
                  "isbn": "978-0-13-235088-4",
                  "genre": "TECHNOLOGY",
                  "publicationYear": 2008,
                  "totalCopies": 2,
                  "unexpectedProperty": true
                }
                """;

        mockMvc.perform(post("/api/v2/books")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unknownFieldPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNKNOWN_PROPERTY"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("unexpectedProperty"));
    }

    @Test
    void getBooksRejectsBlankQueryParameterWith400() throws Exception {
        mockMvc.perform(get("/api/v2/books").param("query", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("whitespace-only")));
    }

    @Test
    void corsPreflightAllowsApprovedOriginAndBlocksUnapprovedOrigin() throws Exception {
        mockMvc.perform(options("/api/v2/books")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "Content-Type,Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"))
                .andExpect(header().string("Access-Control-Allow-Methods", containsString("POST")));

        mockMvc.perform(options("/api/v2/books")
                        .header("Origin", "https://untrusted.example.org")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }
}
