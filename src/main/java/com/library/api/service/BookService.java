package com.library.api.service;

import com.library.api.dto.BookResponse;
import com.library.api.dto.BookSearchCriteria;
import com.library.api.dto.CreateBookRequest;
import com.library.api.dto.PagedResponse;

public interface BookService {

    PagedResponse<BookResponse> searchBooks(BookSearchCriteria criteria);

    BookResponse getBookById(Long id);

    BookResponse createBook(CreateBookRequest request);
}
