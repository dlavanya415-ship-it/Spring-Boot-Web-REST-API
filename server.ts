import fs from 'fs';
import path from 'path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

type Genre =
  | 'FICTION'
  | 'NON_FICTION'
  | 'SCIENCE'
  | 'TECHNOLOGY'
  | 'HISTORY'
  | 'BIOGRAPHY'
  | 'MYSTERY'
  | 'FANTASY';

const ALLOWED_GENRES: Genre[] = [
  'FICTION',
  'NON_FICTION',
  'SCIENCE',
  'TECHNOLOGY',
  'HISTORY',
  'BIOGRAPHY',
  'MYSTERY',
  'FANTASY',
];

interface BookRecord {
  id: number;
  title: string;
  author: string;
  isbn: string;
  genre: Genre;
  publicationYear: number;
  totalCopies: number;
  availableCopies: number;
  available: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FieldErrorDetail {
  field: string;
  rejectedValue: unknown;
  reason: string;
}

const ALLOWED_ORIGINS = new Set(
  [
    'http://localhost:3000',
    'http://localhost:5173',
    'https://library-portal.example.com',
    process.env.APP_URL,
  ].filter((origin): origin is string => Boolean(origin))
);

const ALLOWED_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
const ALLOWED_HEADERS = 'Authorization, Content-Type, Accept, Origin, X-Requested-With';
const EXPOSED_HEADERS = 'X-Total-Count, Location';

const ALLOWED_FIELDS = new Set([
  'title',
  'author',
  'isbn',
  'genre',
  'publicationYear',
  'totalCopies',
  'availableCopies',
  'description',
]);

const SOURCE_FILE_ALLOWLIST: Array<{ id: string; label: string; path: string; language: string }> = [
  {
    id: 'controller',
    label: 'BookV2Controller.java',
    path: 'src/main/java/com/library/api/controller/BookV2Controller.java',
    language: 'java',
  },
  {
    id: 'cors',
    label: 'CorsConfig.java',
    path: 'src/main/java/com/library/api/config/CorsConfig.java',
    language: 'java',
  },
  {
    id: 'handler',
    label: 'GlobalExceptionHandler.java',
    path: 'src/main/java/com/library/api/exception/GlobalExceptionHandler.java',
    language: 'java',
  },
  {
    id: 'requestDto',
    label: 'CreateBookRequest.java',
    path: 'src/main/java/com/library/api/dto/CreateBookRequest.java',
    language: 'java',
  },
  {
    id: 'serviceInterface',
    label: 'BookService.java',
    path: 'src/main/java/com/library/api/service/BookService.java',
    language: 'java',
  },
  {
    id: 'service',
    label: 'LibraryBookService.java',
    path: 'src/main/java/com/library/api/service/LibraryBookService.java',
    language: 'java',
  },
  {
    id: 'searchCriteria',
    label: 'BookSearchCriteria.java',
    path: 'src/main/java/com/library/api/dto/BookSearchCriteria.java',
    language: 'java',
  },
  {
    id: 'domainException',
    label: 'LibraryDomainException.java',
    path: 'src/main/java/com/library/api/exception/LibraryDomainException.java',
    language: 'java',
  },
  {
    id: 'genre',
    label: 'Genre.java',
    path: 'src/main/java/com/library/api/model/Genre.java',
    language: 'java',
  },
  {
    id: 'sortField',
    label: 'BookSortField.java',
    path: 'src/main/java/com/library/api/model/BookSortField.java',
    language: 'java',
  },
  {
    id: 'webMvcTests',
    label: 'BookV2ControllerWebMvcTest.java',
    path: 'src/test/java/com/library/api/controller/BookV2ControllerWebMvcTest.java',
    language: 'java',
  },
  {
    id: 'tests',
    label: 'BookV2ControllerTest.java',
    path: 'src/test/java/com/library/api/controller/BookV2ControllerTest.java',
    language: 'java',
  },
  {
    id: 'serviceTests',
    label: 'LibraryBookServiceTest.java',
    path: 'src/test/java/com/library/api/service/LibraryBookServiceTest.java',
    language: 'java',
  },
  {
    id: 'yml',
    label: 'application.yml',
    path: 'src/main/resources/application.yml',
    language: 'yaml',
  },
  {
    id: 'pom',
    label: 'pom.xml',
    path: 'pom.xml',
    language: 'xml',
  },
  {
    id: 'readme',
    label: 'README.md',
    path: 'README.md',
    language: 'markdown',
  },
];

let nextId = 13;
const booksCatalog: BookRecord[] = [
  {
    id: 1,
    title: 'Effective Java',
    author: 'Joshua Bloch',
    isbn: '978-0-13-468599-1',
    genre: 'TECHNOLOGY',
    publicationYear: 2018,
    totalCopies: 6,
    availableCopies: 4,
    available: true,
    description: 'Comprehensive guide to best practices in Java programming and API design.',
    createdAt: '2025-01-10T09:00:00Z',
    updatedAt: '2025-01-10T09:00:00Z',
  },
  {
    id: 2,
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    isbn: '978-1-4493-7332-0',
    genre: 'TECHNOLOGY',
    publicationYear: 2017,
    totalCopies: 4,
    availableCopies: 0,
    available: false,
    description: 'Foundational principles of reliable, scalable, and maintainable distributed systems.',
    createdAt: '2025-01-11T10:15:00Z',
    updatedAt: '2025-01-11T10:15:00Z',
  },
  {
    id: 3,
    title: 'Clean Architecture',
    author: 'Robert C. Martin',
    isbn: '978-0-13-449416-6',
    genre: 'TECHNOLOGY',
    publicationYear: 2017,
    totalCopies: 5,
    availableCopies: 2,
    available: true,
    description: 'Practical blueprint for software structure, boundaries, and maintainable systems.',
    createdAt: '2025-01-12T11:30:00Z',
    updatedAt: '2025-01-12T11:30:00Z',
  },
  {
    id: 4,
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '978-0-441-17271-9',
    genre: 'FICTION',
    publicationYear: 1965,
    totalCopies: 5,
    availableCopies: 3,
    available: true,
    description: 'Epic science fiction chronicle set on the desert planet Arrakis.',
    createdAt: '2025-01-13T12:00:00Z',
    updatedAt: '2025-01-13T12:00:00Z',
  },
  {
    id: 5,
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    isbn: '978-0-06-231609-7',
    genre: 'HISTORY',
    publicationYear: 2014,
    totalCopies: 7,
    availableCopies: 5,
    available: true,
    description: 'Survey of human history from the Cognitive Revolution to the modern era.',
    createdAt: '2025-01-14T14:20:00Z',
    updatedAt: '2025-01-14T14:20:00Z',
  },
  {
    id: 6,
    title: 'Cosmos',
    author: 'Carl Sagan',
    isbn: '978-0-345-53943-4',
    genre: 'SCIENCE',
    publicationYear: 1980,
    totalCopies: 3,
    availableCopies: 1,
    available: true,
    description: 'Classic exploration of astronomy, planetary science, and humanity’s place in the universe.',
    createdAt: '2025-01-15T15:45:00Z',
    updatedAt: '2025-01-15T15:45:00Z',
  },
  {
    id: 7,
    title: 'The Name of the Wind',
    author: 'Patrick Rothfuss',
    isbn: '978-0-7564-0474-1',
    genre: 'FANTASY',
    publicationYear: 2007,
    totalCopies: 4,
    availableCopies: 0,
    available: false,
    description: 'First volume of The Kingkiller Chronicle following Kvothe’s early years.',
    createdAt: '2025-01-16T08:10:00Z',
    updatedAt: '2025-01-16T08:10:00Z',
  },
  {
    id: 8,
    title: 'And Then There Were None',
    author: 'Agatha Christie',
    isbn: '978-0-06-207348-8',
    genre: 'MYSTERY',
    publicationYear: 1939,
    totalCopies: 6,
    availableCopies: 4,
    available: true,
    description: 'Ten strangers are summoned to an isolated island in a classic locked-room mystery.',
    createdAt: '2025-01-17T09:30:00Z',
    updatedAt: '2025-01-17T09:30:00Z',
  },
  {
    id: 9,
    title: 'Steve Jobs',
    author: 'Walter Isaacson',
    isbn: '978-1-4516-4853-9',
    genre: 'BIOGRAPHY',
    publicationYear: 2011,
    totalCopies: 4,
    availableCopies: 2,
    available: true,
    description: 'Authorized biography drawing from more than forty interviews with Steve Jobs.',
    createdAt: '2025-01-18T13:05:00Z',
    updatedAt: '2025-01-18T13:05:00Z',
  },
  {
    id: 10,
    title: 'Thinking, Fast and Slow',
    author: 'Daniel Kahneman',
    isbn: '978-0-374-53355-7',
    genre: 'NON_FICTION',
    publicationYear: 2011,
    totalCopies: 5,
    availableCopies: 3,
    available: true,
    description: 'Examination of the two systems that drive human judgment and decision-making.',
    createdAt: '2025-01-19T16:40:00Z',
    updatedAt: '2025-01-19T16:40:00Z',
  },
  {
    id: 11,
    title: 'A Brief History of Time',
    author: 'Stephen Hawking',
    isbn: '978-0-553-38016-3',
    genre: 'SCIENCE',
    publicationYear: 1988,
    totalCopies: 3,
    availableCopies: 2,
    available: true,
    description: 'Accessible introduction to black holes, relativity, and quantum cosmology.',
    createdAt: '2025-01-20T17:15:00Z',
    updatedAt: '2025-01-20T17:15:00Z',
  },
  {
    id: 12,
    title: 'Spring in Action',
    author: 'Craig Walls',
    isbn: '978-1-61729-757-1',
    genre: 'TECHNOLOGY',
    publicationYear: 2022,
    totalCopies: 4,
    availableCopies: 3,
    available: true,
    description: 'Hands-on guide to building modern REST APIs and reactive services with Spring Boot.',
    createdAt: '2025-01-21T18:00:00Z',
    updatedAt: '2025-01-21T18:00:00Z',
  },
];

function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

function sendError(
  res: Response,
  status: number,
  error: string,
  code: string,
  message: string,
  pathStr: string,
  fieldErrors: FieldErrorDetail[] = []
) {
  res.status(status).json({
    timestamp: new Date().toISOString(),
    status,
    error,
    code,
    message,
    path: pathStr,
    fieldErrors,
  });
}

function parseStrictInteger(raw: string): number | null {
  if (!/^-?\d+$/.test(raw.trim())) {
    return null;
  }
  const parsed = Number(raw.trim());
  if (!Number.isSafeInteger(parsed) || parsed < -2147483648 || parsed > 2147483647) {
    return null;
  }
  return parsed;
}

function parseStrictLong(raw: string): number | null {
  if (!/^-?\d+$/.test(raw.trim())) {
    return null;
  }
  const parsed = Number(raw.trim());
  if (!Number.isSafeInteger(parsed)) {
    return null;
  }
  return parsed;
}

function parseGenre(raw: string): Genre | null {
  const normalized = raw.trim().toUpperCase().replace(/[-\s]+/g, '_');
  return ALLOWED_GENRES.find((g) => g === normalized) ?? null;
}

type SortField = 'id' | 'title' | 'author' | 'publicationYear' | 'availableCopies' | 'genre';

const ALLOWED_SORT_FIELDS: SortField[] = [
  'id',
  'title',
  'author',
  'publicationYear',
  'availableCopies',
  'genre',
];

function parseSortField(raw: string): SortField | null {
  const trimmed = raw.trim().toLowerCase();
  const mapping: Record<string, SortField> = {
    id: 'id',
    title: 'title',
    author: 'author',
    publicationyear: 'publicationYear',
    publication_year: 'publicationYear',
    availablecopies: 'availableCopies',
    available_copies: 'availableCopies',
    genre: 'genre',
  };
  return mapping[trimmed] ?? null;
}

function compareBooks(a: BookRecord, b: BookRecord, sortBy: SortField, descending: boolean): number {
  let cmp = 0;
  switch (sortBy) {
    case 'title':
      cmp = a.title.toLowerCase().localeCompare(b.title.toLowerCase());
      break;
    case 'author':
      cmp = a.author.toLowerCase().localeCompare(b.author.toLowerCase());
      break;
    case 'publicationYear':
      cmp = a.publicationYear - b.publicationYear;
      break;
    case 'availableCopies':
      cmp = a.availableCopies - b.availableCopies;
      break;
    case 'genre':
      cmp = a.genre.localeCompare(b.genre);
      break;
    case 'id':
    default:
      cmp = a.id - b.id;
      break;
  }
  if (cmp === 0) {
    cmp = a.id - b.id;
  }
  return descending ? -cmp : cmp;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // CORS middleware matching CorsConfig.java for /api/**
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.header('Origin');
    const hostHeader = req.header('Host');
    const isSameHostOrigin =
      origin &&
      hostHeader &&
      (origin === `http://${hostHeader}` || origin === `https://${hostHeader}`);

    if (origin) {
      if (ALLOWED_ORIGINS.has(origin) || isSameHostOrigin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
        res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS);
        res.setHeader('Access-Control-Expose-Headers', EXPOSED_HEADERS);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Max-Age', '3600');
      } else if (req.method === 'OPTIONS') {
        res.status(403).send('Invalid CORS request');
        return;
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Malformed JSON error handler matching HttpMessageNotReadableException
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      sendError(
        res,
        400,
        'Bad Request',
        'MALFORMED_JSON',
        'Request body is missing or contains malformed JSON. Ensure Content-Type is application/json and the payload is valid JSON.',
        req.originalUrl
      );
      return;
    }
    next(err);
  });

  // Read-only source file inspector endpoint for the workbench UI
  app.get('/api/source-files', (_req: Request, res: Response) => {
    const files = SOURCE_FILE_ALLOWLIST.map((entry) => {
      const fullPath = path.resolve(process.cwd(), entry.path);
      const content = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf-8') : '';
      return {
        ...entry,
        content,
      };
    });
    res.json({ files });
  });

  // GET /api/v2/books
  app.get('/api/v2/books', (req: Request, res: Response) => {
    const rawQuery = req.query.query;
    const rawGenre = req.query.genre;
    const rawAvailableOnly = req.query.availableOnly;
    const rawPage = req.query.page;
    const rawSize = req.query.size;
    const rawSortBy = req.query.sortBy;
    const rawDirection = req.query.direction;

    // 1. Validate query
    let query: string | null = null;
    if (rawQuery !== undefined) {
      if (typeof rawQuery !== 'string') {
        sendError(
          res,
          400,
          'Bad Request',
          'INVALID_INPUT',
          "Query parameter 'query' must be a single string value.",
          req.path,
          [{ field: 'query', rejectedValue: rawQuery, reason: "Query parameter 'query' must be a single string value." }]
        );
        return;
      }
      if (rawQuery.trim().length === 0) {
        const msg =
          "Query parameter 'query' must not be empty or whitespace-only when provided; omit it to return all books.";
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'query', rejectedValue: rawQuery, reason: msg },
        ]);
        return;
      }
      if (rawQuery.trim().length > 100) {
        const msg = `Query parameter 'query' length (${rawQuery.trim().length}) exceeds the maximum allowed 100 characters.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'query', rejectedValue: rawQuery, reason: msg },
        ]);
        return;
      }
      query = rawQuery.trim();
    }

    // 2. Validate genre
    let genre: Genre | null = null;
    if (rawGenre !== undefined) {
      if (typeof rawGenre !== 'string' || rawGenre.trim().length === 0) {
        const msg = `Query parameter 'genre' cannot be blank when provided. Allowed values: ${ALLOWED_GENRES.join(', ')}`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'genre', rejectedValue: rawGenre, reason: msg },
        ]);
        return;
      }
      genre = parseGenre(rawGenre);
      if (!genre) {
        const msg = `Unsupported genre '${rawGenre}'. Allowed values are: ${ALLOWED_GENRES.join(', ')}.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'genre', rejectedValue: rawGenre, reason: msg },
        ]);
        return;
      }
    }

    // 3. Validate availableOnly
    let availableOnly: boolean | null = null;
    if (rawAvailableOnly !== undefined) {
      if (typeof rawAvailableOnly !== 'string') {
        const msg = `Parameter 'availableOnly' must be a boolean ('true' or 'false'), but received '${String(rawAvailableOnly)}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'availableOnly', rejectedValue: rawAvailableOnly, reason: msg },
        ]);
        return;
      }
      const lower = rawAvailableOnly.trim().toLowerCase();
      if (lower === 'true') {
        availableOnly = true;
      } else if (lower === 'false') {
        availableOnly = false;
      } else {
        const msg = `Parameter 'availableOnly' must be a boolean ('true' or 'false'), but received '${rawAvailableOnly}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'availableOnly', rejectedValue: rawAvailableOnly, reason: msg },
        ]);
        return;
      }
    }

    // 4. Validate page
    let page = 0;
    if (rawPage !== undefined) {
      if (typeof rawPage !== 'string') {
        const msg = `Parameter 'page' must be a 32-bit integer (e.g. 0, 10), but received '${String(rawPage)}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'page', rejectedValue: rawPage, reason: msg },
        ]);
        return;
      }
      const parsedPage = parseStrictInteger(rawPage);
      if (parsedPage === null) {
        const msg = `Parameter 'page' must be a 32-bit integer (e.g. 0, 10), but received '${rawPage}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'page', rejectedValue: rawPage, reason: msg },
        ]);
        return;
      }
      if (parsedPage < 0) {
        const msg = `Query parameter 'page' must be 0 or greater (0-based index), received ${parsedPage}.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'page', rejectedValue: parsedPage, reason: msg },
        ]);
        return;
      }
      page = parsedPage;
    }

    // 5. Validate size
    let size = 10;
    if (rawSize !== undefined) {
      if (typeof rawSize !== 'string') {
        const msg = `Parameter 'size' must be a 32-bit integer (e.g. 0, 10), but received '${String(rawSize)}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'size', rejectedValue: rawSize, reason: msg },
        ]);
        return;
      }
      const parsedSize = parseStrictInteger(rawSize);
      if (parsedSize === null) {
        const msg = `Parameter 'size' must be a 32-bit integer (e.g. 0, 10), but received '${rawSize}'.`;
        sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
          { field: 'size', rejectedValue: rawSize, reason: msg },
        ]);
        return;
      }
      if (parsedSize < 1 || parsedSize > 100) {
        const msg = `Query parameter 'size' must be between 1 and 100 inclusive, received ${parsedSize}.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'size', rejectedValue: parsedSize, reason: msg },
        ]);
        return;
      }
      size = parsedSize;
    }

    // 6. Validate sortBy
    let sortBy: SortField = 'id';
    if (rawSortBy !== undefined) {
      if (typeof rawSortBy !== 'string' || rawSortBy.trim().length === 0) {
        const msg = `Query parameter 'sortBy' cannot be blank when provided. Allowed values: ${ALLOWED_SORT_FIELDS.join(', ')}`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'sortBy', rejectedValue: rawSortBy, reason: msg },
        ]);
        return;
      }
      const parsedSort = parseSortField(rawSortBy);
      if (!parsedSort) {
        const msg = `Unsupported sortBy field '${rawSortBy}'. Allowed values are: ${ALLOWED_SORT_FIELDS.join(', ')}.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'sortBy', rejectedValue: rawSortBy, reason: msg },
        ]);
        return;
      }
      sortBy = parsedSort;
    }

    // 7. Validate direction
    let descending = false;
    if (rawDirection !== undefined) {
      if (typeof rawDirection !== 'string' || rawDirection.trim().length === 0) {
        const msg = "Query parameter 'direction' cannot be blank when provided. Allowed values: asc, desc.";
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'direction', rejectedValue: rawDirection, reason: msg },
        ]);
        return;
      }
      const dirLower = rawDirection.trim().toLowerCase();
      if (dirLower === 'asc') {
        descending = false;
      } else if (dirLower === 'desc') {
        descending = true;
      } else {
        const msg = `Unsupported sort direction '${rawDirection}'. Allowed values are: asc, desc.`;
        sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
          { field: 'direction', rejectedValue: rawDirection, reason: msg },
        ]);
        return;
      }
    }

    const normalizedQuery = query ? query.toLowerCase() : null;
    const filtered = booksCatalog
      .filter((book) => {
        if (normalizedQuery !== null) {
          const matchesTitle = book.title.toLowerCase().includes(normalizedQuery);
          const matchesAuthor = book.author.toLowerCase().includes(normalizedQuery);
          const matchesIsbn = normalizeIsbn(book.isbn).includes(normalizeIsbn(normalizedQuery));
          if (!matchesTitle && !matchesAuthor && !matchesIsbn) {
            return false;
          }
        }
        if (genre !== null && book.genre !== genre) {
          return false;
        }
        if (availableOnly === true && !book.available) {
          return false;
        }
        return true;
      })
      .sort((a, b) => compareBooks(a, b, sortBy, descending));

    const totalElements = filtered.length;
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
    const fromIndex = Math.min(page * size, filtered.length);
    const toIndex = Math.min(fromIndex + size, filtered.length);
    const items = filtered.slice(fromIndex, toIndex);

    res.setHeader('X-Total-Count', String(totalElements));
    res.json({
      items,
      page,
      size,
      totalElements,
      totalPages,
      first: page === 0,
      last: totalPages === 0 || page >= totalPages - 1,
      hasNext: page + 1 < totalPages,
      hasPrevious: page > 0 && totalPages > 0,
      sortBy,
      direction: descending ? 'DESC' : 'ASC',
      appliedFilters: {
        query,
        genre,
        availableOnly,
      },
    });
  });

  // GET /api/v2/books/:id
  app.get('/api/v2/books/:id', (req: Request, res: Response) => {
    const rawId = req.params.id;
    const id = parseStrictLong(rawId);
    if (id === null) {
      const msg = `Parameter 'id' must be a positive integer ID (e.g. 1), but received '${rawId}'.`;
      sendError(res, 400, 'Bad Request', 'TYPE_MISMATCH', msg, req.path, [
        { field: 'id', rejectedValue: rawId, reason: msg },
      ]);
      return;
    }
    if (id <= 0) {
      const msg = `Path parameter 'id' must be a positive integer greater than 0, received ${id}.`;
      sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
        { field: 'id', rejectedValue: id, reason: msg },
      ]);
      return;
    }
    const found = booksCatalog.find((b) => b.id === id);
    if (!found) {
      sendError(
        res,
        404,
        'Not Found',
        'RESOURCE_NOT_FOUND',
        `Book with id ${id} was not found in the library catalog.`,
        req.path
      );
      return;
    }
    res.json(found);
  });

  // POST /api/v2/books
  app.post('/api/v2/books', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendError(
        res,
        400,
        'Bad Request',
        'MALFORMED_JSON',
        'Request body must be a JSON object matching CreateBookRequest.',
        req.path
      );
      return;
    }

    // Check unknown properties (matching Jackson fail-on-unknown-properties: true)
    const unknownKey = Object.keys(body).find((key) => !ALLOWED_FIELDS.has(key));
    if (unknownKey) {
      const msg = `Unknown JSON field '${unknownKey}' is not accepted. Allowed fields: title, author, isbn, genre, publicationYear, totalCopies, availableCopies, description.`;
      sendError(res, 400, 'Bad Request', 'UNKNOWN_PROPERTY', msg, req.path, [
        { field: unknownKey, rejectedValue: null, reason: msg },
      ]);
      return;
    }

    // Check enum & numeric deserialization format errors first (matching Jackson)
    if (body.genre !== undefined && body.genre !== null) {
      if (typeof body.genre !== 'string' || !ALLOWED_GENRES.includes(body.genre as Genre)) {
        const msg = `Invalid genre '${String(body.genre)}'. Allowed values: ${ALLOWED_GENRES.join(', ')}.`;
        sendError(res, 400, 'Bad Request', 'INVALID_FIELD_FORMAT', msg, req.path, [
          { field: 'genre', rejectedValue: body.genre, reason: msg },
        ]);
        return;
      }
    }

    const numericFields = ['publicationYear', 'totalCopies', 'availableCopies'] as const;
    for (const field of numericFields) {
      const val = body[field];
      if (val !== undefined && val !== null && (typeof val !== 'number' || !Number.isInteger(val))) {
        const msg = `Field '${field}' could not parse value '${String(val)}' as Integer.`;
        sendError(res, 400, 'Bad Request', 'INVALID_FIELD_FORMAT', msg, req.path, [
          { field, rejectedValue: val, reason: msg },
        ]);
        return;
      }
    }

    // Bean Validation constraints (@Valid CreateBookRequest)
    const fieldErrors: FieldErrorDetail[] = [];

    if (typeof body.title !== 'string' || body.title.trim().length === 0) {
      fieldErrors.push({
        field: 'title',
        rejectedValue: body.title ?? null,
        reason: 'title is required and must not be blank',
      });
    } else if (body.title.length > 200) {
      fieldErrors.push({
        field: 'title',
        rejectedValue: body.title,
        reason: 'title must be between 1 and 200 characters',
      });
    }

    if (typeof body.author !== 'string' || body.author.trim().length === 0) {
      fieldErrors.push({
        field: 'author',
        rejectedValue: body.author ?? null,
        reason: 'author is required and must not be blank',
      });
    } else if (body.author.length < 2 || body.author.length > 120) {
      fieldErrors.push({
        field: 'author',
        rejectedValue: body.author,
        reason: 'author must be between 2 and 120 characters',
      });
    }

    if (typeof body.isbn !== 'string' || body.isbn.trim().length === 0) {
      fieldErrors.push({
        field: 'isbn',
        rejectedValue: body.isbn ?? null,
        reason: 'isbn is required and must not be blank',
      });
    } else if (!/^[0-9Xx\-\s]{10,17}$/.test(body.isbn)) {
      fieldErrors.push({
        field: 'isbn',
        rejectedValue: body.isbn,
        reason: 'isbn must be a valid ISBN-10 or ISBN-13 containing digits with optional hyphens',
      });
    }

    if (body.genre === undefined || body.genre === null) {
      fieldErrors.push({
        field: 'genre',
        rejectedValue: null,
        reason: 'genre is required',
      });
    }

    if (body.publicationYear === undefined || body.publicationYear === null) {
      fieldErrors.push({
        field: 'publicationYear',
        rejectedValue: null,
        reason: 'publicationYear is required',
      });
    } else if (body.publicationYear < 1450) {
      fieldErrors.push({
        field: 'publicationYear',
        rejectedValue: body.publicationYear,
        reason: 'publicationYear must be 1450 or later',
      });
    } else if (body.publicationYear > 2100) {
      fieldErrors.push({
        field: 'publicationYear',
        rejectedValue: body.publicationYear,
        reason: 'publicationYear must be 2100 or earlier',
      });
    }

    if (body.totalCopies === undefined || body.totalCopies === null) {
      fieldErrors.push({
        field: 'totalCopies',
        rejectedValue: null,
        reason: 'totalCopies is required',
      });
    } else if (body.totalCopies < 1) {
      fieldErrors.push({
        field: 'totalCopies',
        rejectedValue: body.totalCopies,
        reason: 'totalCopies must be at least 1',
      });
    } else if (body.totalCopies > 1000) {
      fieldErrors.push({
        field: 'totalCopies',
        rejectedValue: body.totalCopies,
        reason: 'totalCopies cannot exceed 1000',
      });
    }

    if (body.availableCopies !== undefined && body.availableCopies !== null && body.availableCopies < 0) {
      fieldErrors.push({
        field: 'availableCopies',
        rejectedValue: body.availableCopies,
        reason: 'availableCopies cannot be negative',
      });
    }

    if (typeof body.description === 'string' && body.description.length > 1000) {
      fieldErrors.push({
        field: 'description',
        rejectedValue: body.description,
        reason: 'description must not exceed 1000 characters',
      });
    }

    if (fieldErrors.length > 0) {
      const summary =
        fieldErrors.length === 1
          ? fieldErrors[0].reason
          : `Request validation failed on ${fieldErrors.length} field(s). Check fieldErrors for details.`;
      sendError(res, 400, 'Bad Request', 'VALIDATION_FAILED', summary, req.path, fieldErrors);
      return;
    }

    // Domain invariant checks (matching BookService.createBook)
    const normalizedIsbn = normalizeIsbn(body.isbn);
    if (normalizedIsbn.length !== 10 && normalizedIsbn.length !== 13) {
      const msg = `ISBN '${body.isbn}' has ${normalizedIsbn.length} characters after stripping hyphens/spaces, but must be a 10-digit ISBN-10 or 13-digit ISBN-13.`;
      sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
        { field: 'isbn', rejectedValue: body.isbn, reason: msg },
      ]);
      return;
    }

    const maxAllowedYear = new Date().getFullYear() + 1;
    if (body.publicationYear > maxAllowedYear) {
      const msg = `publicationYear (${body.publicationYear}) cannot be further in the future than ${maxAllowedYear}.`;
      sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
        { field: 'publicationYear', rejectedValue: body.publicationYear, reason: msg },
      ]);
      return;
    }

    const availableCopies =
      body.availableCopies !== undefined && body.availableCopies !== null
        ? body.availableCopies
        : body.totalCopies;

    if (availableCopies > body.totalCopies) {
      const msg = `availableCopies (${availableCopies}) cannot exceed totalCopies (${body.totalCopies}).`;
      sendError(res, 400, 'Bad Request', 'INVALID_INPUT', msg, req.path, [
        { field: 'availableCopies', rejectedValue: availableCopies, reason: msg },
      ]);
      return;
    }

    const duplicate = booksCatalog.some((existing) => normalizeIsbn(existing.isbn) === normalizedIsbn);
    if (duplicate) {
      const msg = `A book with ISBN '${body.isbn.trim()}' already exists in the catalog.`;
      sendError(res, 409, 'Conflict', 'DUPLICATE_ISBN', msg, req.path, [
        { field: 'isbn', rejectedValue: body.isbn.trim(), reason: msg },
      ]);
      return;
    }

    const now = new Date().toISOString();
    const created: BookRecord = {
      id: nextId++,
      title: body.title.trim(),
      author: body.author.trim(),
      isbn: body.isbn.trim(),
      genre: body.genre as Genre,
      publicationYear: body.publicationYear,
      totalCopies: body.totalCopies,
      availableCopies,
      available: availableCopies > 0,
      description: typeof body.description === 'string' ? body.description.trim() : null,
      createdAt: now,
      updatedAt: now,
    };

    booksCatalog.push(created);

    const protocol = req.protocol;
    const host = req.get('host');
    const location = `${protocol}://${host}/api/v2/books/${created.id}`;
    res.setHeader('Location', location);
    res.status(201).json(created);
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Library API v2 Workbench listening on http://localhost:${PORT}`);
  });
}

startServer();
