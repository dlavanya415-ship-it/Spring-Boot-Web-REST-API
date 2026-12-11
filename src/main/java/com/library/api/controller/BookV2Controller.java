package com.library.api.controller;

import com.library.api.dto.BookResponse;
import com.library.api.dto.BookSearchCriteria;
import com.library.api.dto.CreateBookRequest;
import com.library.api.dto.PagedResponse;
import com.library.api.service.BookService;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@Validated
@RequestMapping(path = "/api/v2/books", produces = MediaType.APPLICATION_JSON_VALUE)
@CrossOrigin(
        origins = "${app.cors.allowed-origins:http://localhost:3000,http://localhost:5173,https://library-portal.example.com}",
        methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.OPTIONS},
        allowedHeaders = {"Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"},
        exposedHeaders = {"X-Total-Count", "Location"},
        allowCredentials = "true",
        maxAge = 3600
)
public class BookV2Controller {

    private final BookService bookService;

    public BookV2Controller(BookService bookService) {
        this.bookService = bookService;
    }

    @GetMapping
    public ResponseEntity<PagedResponse<BookResponse>> getBooks(
            @RequestParam(name = "query", required = false) String query,
            @RequestParam(name = "genre", required = false) String genre,
            @RequestParam(name = "availableOnly", required = false) Boolean availableOnly,
            @RequestParam(name = "page", defaultValue = "0") Integer page,
            @RequestParam(name = "size", defaultValue = "10") Integer size,
            @RequestParam(name = "sortBy", defaultValue = "id") String sortBy,
            @RequestParam(name = "direction", defaultValue = "asc") String direction
    ) {
        BookSearchCriteria criteria = new BookSearchCriteria(
                query,
                genre,
                availableOnly,
                page,
                size,
                sortBy,
                direction
        );

        PagedResponse<BookResponse> response = bookService.searchBooks(criteria);

        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(response.totalElements()))
                .body(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<BookResponse> getBookById(@PathVariable("id") Long id) {
        return ResponseEntity.ok(bookService.getBookById(id));
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<BookResponse> createBook(@Valid @RequestBody CreateBookRequest request) {
        BookResponse created = bookService.createBook(request);

        URI location = ServletUriComponentsBuilder
                .fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }
}
