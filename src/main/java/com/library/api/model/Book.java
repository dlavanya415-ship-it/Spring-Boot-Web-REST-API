package com.library.api.model;

import java.time.Instant;

public class Book {

    private final Long id;
    private final String title;
    private final String author;
    private final String isbn;
    private final Genre genre;
    private final int publicationYear;
    private final int totalCopies;
    private final int availableCopies;
    private final String description;
    private final Instant createdAt;
    private final Instant updatedAt;

    public Book(
            Long id,
            String title,
            String author,
            String isbn,
            Genre genre,
            int publicationYear,
            int totalCopies,
            int availableCopies,
            String description,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = id;
        this.title = title;
        this.author = author;
        this.isbn = isbn;
        this.genre = genre;
        this.publicationYear = publicationYear;
        this.totalCopies = totalCopies;
        this.availableCopies = availableCopies;
        this.description = description;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getAuthor() {
        return author;
    }

    public String getIsbn() {
        return isbn;
    }

    public Genre getGenre() {
        return genre;
    }

    public int getPublicationYear() {
        return publicationYear;
    }

    public int getTotalCopies() {
        return totalCopies;
    }

    public int getAvailableCopies() {
        return availableCopies;
    }

    public boolean isAvailable() {
        return availableCopies > 0;
    }

    public String getDescription() {
        return description;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
