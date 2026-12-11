# Library Management System — Spring Boot REST API (v2)

A Level 2 Spring Boot Web REST API controller (`BookV2Controller`) for managing and querying a library catalog with query parameter filtering, zero-based pagination, Jakarta Bean Validation (`@Valid`), explicit CORS configuration (`CorsConfig` + `@CrossOrigin`), and upfront input validation returning actionable `400 Bad Request` responses.

---

## Prerequisites

- **Java Development Kit (JDK)**: 17 or newer (`java -version`)
- **Apache Maven**: 3.9+ (`mvn -version`)

Verify your local toolchain:

```bash
java -version
mvn -version
```

---

## Running the Spring Boot Application

1. **Run the API server** (default port `8080`):

   ```bash
   mvn spring-boot:run
   ```

2. **Run the automated MockMvc test suite**:

   ```bash
   mvn test
   ```

3. **Package an executable JAR**:

   ```bash
   mvn clean package
   java -jar target/library-management-api-2.0.0.jar
   ```

> **Note on the Interactive Web Workbench:** This repository also includes a companion Node/Express + React API Explorer (`npm run dev` on port `3000`) that mirrors the `/api/v2/books` contract, validation rules, and CORS headers so you can inspect requests and responses interactively when a JDK/Maven runtime is unavailable in a browser sandbox.

---

## Architecture & Layering

- **Controller Layer (`BookV2Controller`)**: Thin REST transport adapter mapped to `/api/v2/books`. Handles HTTP method routing, `@Valid` Bean Validation triggers, `Location` / `X-Total-Count` response headers, and `@CrossOrigin` CORS metadata, delegating all domain rules to `BookService`.
- **Service Layer (`BookService` / `LibraryBookService`)**: Dedicated business service encapsulating catalog search (`BookSearchCriteria`), query/pagination/sorting validation (`BookSortField`, `Genre`), ISBN normalization & uniqueness checks, and copy inventory invariants.
- **Domain Exception Hierarchy (`LibraryDomainException`)**:
  - `InvalidRequestException` (`400 Bad Request` / `INVALID_INPUT`)
  - `ResourceNotFoundException` (`404 Not Found` / `RESOURCE_NOT_FOUND`)
  - `DuplicateIsbnException` (`409 Conflict` / `DUPLICATE_ISBN`)
- **Centralized Error Handling (`GlobalExceptionHandler`)**: `@RestControllerAdvice` translating Bean Validation errors, parameter type mismatches, malformed or unknown JSON fields, unsupported HTTP methods, and `LibraryDomainException` subclasses into a uniform `ApiErrorResponse`.

---

## API Endpoints (`/api/v2/books`)

### 1. List, Filter, Sort & Paginate Books — `GET /api/v2/books`

Retrieves a sorted, paginated slice of the library catalog filtered by search query, genre, and availability.

#### Query Parameters

| Parameter | Type | Default | Constraints & Upfront Checks |
| :--- | :--- | :--- | :--- |
| `query` | `String` | *none* | Optional case-insensitive substring match against `title`, `author`, or `isbn` (ignores hyphens/spaces in ISBN). If provided, must not be blank/whitespace-only and must be `<= 100` characters. |
| `genre` | `String` | *none* | Optional case-insensitive enum value (spaces or hyphens normalized to `_`). Allowed values: `FICTION`, `NON_FICTION`, `SCIENCE`, `TECHNOLOGY`, `HISTORY`, `BIOGRAPHY`, `MYSTERY`, `FANTASY`. |
| `availableOnly` | `Boolean` | *none* | Optional boolean (`true` or `false`). Passing `true` returns only books with `availableCopies > 0`. Non-boolean values trigger `400 Bad Request` (`TYPE_MISMATCH`). |
| `page` | `Integer` | `0` | Zero-based page index (`>= 0`). Negative values or non-integers trigger `400 Bad Request`. |
| `size` | `Integer` | `10` | Page size (`1` to `100` inclusive). Out-of-range values or non-integers trigger `400 Bad Request`. |
| `sortBy` | `String` | `id` | Case-insensitive sort field. Allowed values: `id`, `title`, `author`, `publicationYear`, `availableCopies`, `genre`. Unsupported or blank values trigger `400 Bad Request` (`INVALID_INPUT`). |
| `direction` | `String` | `asc` | Sort order (`asc` or `desc`, case-insensitive). Unsupported or blank values trigger `400 Bad Request` (`INVALID_INPUT`). |

#### Example Request

```bash
curl -i "http://localhost:8080/api/v2/books?query=java&genre=TECHNOLOGY&availableOnly=true&sortBy=publicationYear&direction=desc&page=0&size=5" \
  -H "Origin: http://localhost:3000"
```

#### Example `200 OK` Response

Response headers include `X-Total-Count: 1` and `Access-Control-Allow-Origin: http://localhost:3000` (for approved origins).

```json
{
  "items": [
    {
      "id": 1,
      "title": "Effective Java",
      "author": "Joshua Bloch",
      "isbn": "978-0-13-468599-1",
      "genre": "TECHNOLOGY",
      "publicationYear": 2018,
      "totalCopies": 6,
      "availableCopies": 4,
      "available": true,
      "description": "Comprehensive guide to best practices in Java programming and API design.",
      "createdAt": "2025-01-10T09:00:00Z",
      "updatedAt": "2025-01-10T09:00:00Z"
    }
  ],
  "page": 0,
  "size": 5,
  "totalElements": 1,
  "totalPages": 1,
  "first": true,
  "last": true,
  "hasNext": false,
  "hasPrevious": false,
  "sortBy": "publicationYear",
  "direction": "DESC",
  "appliedFilters": {
    "query": "java",
    "genre": "TECHNOLOGY",
    "availableOnly": true
  }
}
```

---

### 2. Get Book by ID — `GET /api/v2/books/{id}`

Retrieves a single book resource by its numeric identifier while enforcing the same upfront validation and CORS rules.

- **Path Parameter `id`**: Must be a positive 64-bit integer (`> 0`).
  - `/api/v2/books/1` → `200 OK` returning `BookResponse` JSON.
  - `/api/v2/books/0` or `/api/v2/books/-3` → `400 Bad Request` (`INVALID_INPUT`: `"Path parameter 'id' must be a positive integer greater than 0, received 0."`)
  - `/api/v2/books/abc` → `400 Bad Request` (`TYPE_MISMATCH`: `"Parameter 'id' must be a positive integer ID (e.g. 1), but received 'abc'."`)
  - `/api/v2/books/9999` → `404 Not Found` (`RESOURCE_NOT_FOUND`: `"Book with id 9999 was not found in the library catalog."`)

#### Example Request & Error Response

```bash
curl -i "http://localhost:8080/api/v2/books/9999" -H "Origin: http://localhost:3000"
```

```json
{
  "timestamp": "2026-12-10T21:48:00.123Z",
  "status": 404,
  "error": "Not Found",
  "code": "RESOURCE_NOT_FOUND",
  "message": "Book with id 9999 was not found in the library catalog.",
  "path": "/api/v2/books/9999",
  "fieldErrors": []
}
```

---

### 3. Create a Book — `POST /api/v2/books`

Creates a new book entry validated via `@Valid` and Jakarta Bean Validation constraints (`CreateBookRequest`) plus domain invariant checks.

#### Request Body Constraints (`CreateBookRequest`)

| Field | Required | Validation Constraints |
| :--- | :--- | :--- |
| `title` | Yes | `@NotBlank`, `@Size(min = 1, max = 200)` |
| `author` | Yes | `@NotBlank`, `@Size(min = 2, max = 120)` |
| `isbn` | Yes | `@NotBlank`, `@Pattern("^[0-9Xx\\-\\s]{10,17}$")`, plus upfront check verifying exactly 10 (ISBN-10) or 13 (ISBN-13) characters after stripping hyphens/spaces, and uniqueness (`409 Conflict` on duplicate). |
| `genre` | Yes | `@NotNull`, valid `Genre` enum value. |
| `publicationYear` | Yes | `@NotNull`, `@Min(1450)`, `@Max(2100)`, and `<= currentYear + 1`. |
| `totalCopies` | Yes | `@NotNull`, `@Min(1)`, `@Max(1000)`. |
| `availableCopies` | No | `@Min(0)` if provided; defaults to `totalCopies` when omitted. Must be `<= totalCopies`. |
| `description` | No | `@Size(max = 1000)` |

> Unknown JSON properties are rejected (`spring.jackson.deserialization.fail-on-unknown-properties: true`) with `400 Bad Request` (`UNKNOWN_PROPERTY`).

#### Example Request

```bash
curl -i -X POST "http://localhost:8080/api/v2/books" \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3000" \
  -d '{
    "title": "Refactoring",
    "author": "Martin Fowler",
    "isbn": "978-0-13-475759-9",
    "genre": "TECHNOLOGY",
    "publicationYear": 2018,
    "totalCopies": 4,
    "availableCopies": 4,
    "description": "Improving the design of existing code."
  }'
```

#### Example `201 Created` Response

Includes `Location: http://localhost:8080/api/v2/books/13` header.

---

## CORS Configuration

CORS is configured globally in `com.library.api.config.CorsConfig` (`WebMvcConfigurer` + `CorsConfigurationSource`) and reinforced on `BookV2Controller` via `@CrossOrigin`:

- **Approved Origins** (configurable via `app.cors.allowed-origins` in `src/main/resources/application.yml`):
  - `http://localhost:3000`
  - `http://localhost:5173`
  - `https://library-portal.example.com`
- **Allowed HTTP Methods**: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`
- **Allowed Request Headers**: `Authorization`, `Content-Type`, `Accept`, `Origin`, `X-Requested-With`
- **Exposed Response Headers**: `X-Total-Count`, `Location`
- **Credentials & Preflight Cache**: `allowCredentials = true`, `maxAge = 3600s`

Requests from unapproved origins are rejected with `403 Forbidden` (`Invalid CORS request`).

---

## Error Behavior (`400 Bad Request`, `404 Not Found`, `409 Conflict`)

All validation errors, type mismatches, malformed JSON bodies, and domain rule violations are formatted by `GlobalExceptionHandler` (`@RestControllerAdvice`) into a consistent `ApiErrorResponse` JSON contract:

```json
{
  "timestamp": "2026-12-10T21:45:00.123Z",
  "status": 400,
  "error": "Bad Request",
  "code": "INVALID_INPUT",
  "message": "Query parameter 'size' must be between 1 and 100 inclusive, received 250.",
  "path": "/api/v2/books",
  "fieldErrors": [
    {
      "field": "size",
      "rejectedValue": 250,
      "reason": "Query parameter 'size' must be between 1 and 100 inclusive, received 250."
    }
  ]
}
```

### Error Codes Reference

| HTTP Status | `code` | Trigger Condition |
| :--- | :--- | :--- |
| `400 Bad Request` | `VALIDATION_FAILED` | `@Valid` Bean Validation constraint failure on `CreateBookRequest` fields. |
| `400 Bad Request` | `CONSTRAINT_VIOLATION` | Jakarta constraint violation on method/path/query parameters. |
| `400 Bad Request` | `INVALID_INPUT` | Upfront input check failure (e.g., `page < 0`, `size > 100`, blank `query`, unsupported `genre`, `id <= 0`, `availableCopies > totalCopies`, invalid ISBN length). |
| `400 Bad Request` | `TYPE_MISMATCH` | Non-integer `page`, `size`, or `{id}`, or non-boolean `availableOnly`. |
| `400 Bad Request` | `UNKNOWN_PROPERTY` | Unrecognized JSON field in `POST /api/v2/books` payload. |
| `400 Bad Request` | `INVALID_FIELD_FORMAT` | Invalid enum string or unparseable numeric field in JSON body. |
| `400 Bad Request` | `MALFORMED_JSON` | Empty body or syntactically invalid JSON payload. |
| `404 Not Found` | `RESOURCE_NOT_FOUND` | Requested book `{id}` does not exist. |
| `405 Method Not Allowed` | `METHOD_NOT_ALLOWED` | Unsupported HTTP method on `/api/v2/books` or `/api/v2/books/{id}`. |
| `409 Conflict` | `DUPLICATE_ISBN` | A book with the same normalized ISBN already exists. |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Safe fallback for unhandled exceptions without leaking stack traces. |

---

## Automated Tests

Run all controller and service tests with `mvn test`:

- **`BookV2ControllerWebMvcTest`** (`@WebMvcTest` + `@MockitoBean BookService`): Verifies HTTP routing, query parameter forwarding, `@Valid` Bean Validation short-circuiting, type mismatch formatting, centralized `GlobalExceptionHandler` error mapping, and `X-Total-Count` headers in isolation.
- **`BookV2ControllerTest`** (`@SpringBootTest` + `MockMvc`): Full integration suite testing pagination, filtering, sorting (`sortBy`, `direction`), single-book retrieval (`200`, `400`, `404`), book creation (`201`, `400`, `409`), unknown JSON field rejection, and CORS preflight checks.
- **`LibraryBookServiceTest`**: Direct JUnit 5 unit tests covering `LibraryBookService` search/sort logic, ISBN length/uniqueness rules, and upfront parameter validation.
