import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';

type TabKey = 'catalog' | 'create' | 'checks' | 'source';

interface BookResponse {
  id: number;
  title: string;
  author: string;
  isbn: string;
  genre: string;
  publicationYear: number;
  totalCopies: number;
  availableCopies: number;
  available: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PagedResponse {
  items: BookResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
  sortBy: string;
  direction: string;
  appliedFilters: {
    query: string | null;
    genre: string | null;
    availableOnly: boolean | null;
  };
}

interface FieldErrorDetail {
  field: string;
  rejectedValue: unknown;
  reason: string;
}

interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  fieldErrors: FieldErrorDetail[];
}

interface SourceFileEntry {
  id: string;
  label: string;
  path: string;
  language: string;
  content: string;
}

const GENRE_OPTIONS = [
  'FICTION',
  'NON_FICTION',
  'SCIENCE',
  'TECHNOLOGY',
  'HISTORY',
  'BIOGRAPHY',
  'MYSTERY',
  'FANTASY',
];

const SORT_FIELD_OPTIONS = [
  'id',
  'title',
  'author',
  'publicationYear',
  'availableCopies',
  'genre',
];

const VALID_POST_TEMPLATE = JSON.stringify(
  {
    title: 'Refactoring',
    author: 'Martin Fowler',
    isbn: '978-0-13-475759-9',
    genre: 'TECHNOLOGY',
    publicationYear: 2018,
    totalCopies: 4,
    availableCopies: 4,
    description: 'Improving the design of existing code with safe, incremental transformations.',
  },
  null,
  2
);

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('catalog');

  // GET /api/v2/books state
  const [queryInput, setQueryInput] = useState('');
  const [genreInput, setGenreInput] = useState('');
  const [availableInput, setAvailableInput] = useState('');
  const [pageInput, setPageInput] = useState('0');
  const [sizeInput, setSizeInput] = useState('6');
  const [sortByInput, setSortByInput] = useState('id');
  const [directionInput, setDirectionInput] = useState('asc');
  const [catalogViewMode, setCatalogViewMode] = useState<'table' | 'json'>('table');

  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogStatus, setCatalogStatus] = useState<number | null>(null);
  const [catalogHeaders, setCatalogHeaders] = useState<Record<string, string>>({});
  const [catalogData, setCatalogData] = useState<PagedResponse | null>(null);
  const [catalogError, setCatalogError] = useState<ApiErrorResponse | null>(null);
  const [selectedBook, setSelectedBook] = useState<BookResponse | null>(null);

  // POST /api/v2/books state
  const [postBody, setPostBody] = useState(VALID_POST_TEMPLATE);
  const [postLoading, setPostLoading] = useState(false);
  const [postStatus, setPostStatus] = useState<number | null>(null);
  const [postLocation, setPostLocation] = useState<string | null>(null);
  const [postResult, setPostResult] = useState<BookResponse | ApiErrorResponse | null>(null);

  // Upfront checks & CORS tab state
  const [idLookupInput, setIdLookupInput] = useState('1');
  const [idLookupLoading, setIdLookupLoading] = useState(false);
  const [idLookupStatus, setIdLookupStatus] = useState<number | null>(null);
  const [idLookupResult, setIdLookupResult] = useState<BookResponse | ApiErrorResponse | null>(null);

  const [corsLoading, setCorsLoading] = useState(false);
  const [corsStatus, setCorsStatus] = useState<number | null>(null);
  const [corsResultHeaders, setCorsResultHeaders] = useState<Record<string, string>>({});

  // Source inspector state
  const [sourceFiles, setSourceFiles] = useState<SourceFileEntry[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState('controller');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const builtQueryUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (queryInput !== '') params.set('query', queryInput);
    if (genreInput !== '') params.set('genre', genreInput);
    if (availableInput !== '') params.set('availableOnly', availableInput);
    if (pageInput !== '') params.set('page', pageInput);
    if (sizeInput !== '') params.set('size', sizeInput);
    if (sortByInput !== '') params.set('sortBy', sortByInput);
    if (directionInput !== '') params.set('direction', directionInput);
    const qs = params.toString();
    return qs ? `/api/v2/books?${qs}` : '/api/v2/books';
  }, [queryInput, genreInput, availableInput, pageInput, sizeInput, sortByInput, directionInput]);

  const executeGetBooks = useCallback(
    async (overrideUrl?: string) => {
      const targetUrl = overrideUrl ?? builtQueryUrl;
      setCatalogLoading(true);
      try {
        const response = await fetch(targetUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        const totalCount = response.headers.get('X-Total-Count');
        const allowOrigin = response.headers.get('Access-Control-Allow-Origin');
        setCatalogHeaders({
          ...(totalCount ? { 'X-Total-Count': totalCount } : {}),
          ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
        });
        setCatalogStatus(response.status);
        const payload = await response.json();
        if (response.ok) {
          setCatalogData(payload as PagedResponse);
          setCatalogError(null);
        } else {
          setCatalogData(null);
          setCatalogError(payload as ApiErrorResponse);
        }
      } catch (err) {
        setCatalogStatus(500);
        setCatalogData(null);
        setCatalogError({
          timestamp: new Date().toISOString(),
          status: 500,
          error: 'Network Error',
          code: 'CLIENT_ERROR',
          message: err instanceof Error ? err.message : 'Failed to reach /api/v2/books',
          path: targetUrl,
          fieldErrors: [],
        });
      } finally {
        setCatalogLoading(false);
      }
    },
    [builtQueryUrl]
  );

  useEffect(() => {
    executeGetBooks('/api/v2/books?page=0&size=6');
  }, []);

  useEffect(() => {
    fetch('/api/source-files')
      .then((res) => res.json())
      .then((data: { files: SourceFileEntry[] }) => {
        if (Array.isArray(data.files)) {
          setSourceFiles(data.files);
        }
      })
      .catch(() => {
        // Keep empty list if unavailable
      });
  }, []);

  const handleResetFilters = () => {
    setQueryInput('');
    setGenreInput('');
    setAvailableInput('');
    setPageInput('0');
    setSizeInput('6');
    setSortByInput('id');
    setDirectionInput('asc');
    setSelectedBook(null);
    executeGetBooks('/api/v2/books?page=0&size=6&sortBy=id&direction=asc');
  };

  const handlePageShift = (nextPage: number) => {
    const nextStr = String(nextPage);
    setPageInput(nextStr);
    const params = new URLSearchParams();
    if (queryInput !== '') params.set('query', queryInput);
    if (genreInput !== '') params.set('genre', genreInput);
    if (availableInput !== '') params.set('availableOnly', availableInput);
    params.set('page', nextStr);
    if (sizeInput !== '') params.set('size', sizeInput);
    if (sortByInput !== '') params.set('sortBy', sortByInput);
    if (directionInput !== '') params.set('direction', directionInput);
    executeGetBooks(`/api/v2/books?${params.toString()}`);
  };

  const applyInvalidQueryScenario = (scenario: {
    query?: string;
    genre?: string;
    availableOnly?: string;
    page?: string;
    size?: string;
    sortBy?: string;
    direction?: string;
  }) => {
    const q = scenario.query ?? '';
    const g = scenario.genre ?? '';
    const a = scenario.availableOnly ?? '';
    const p = scenario.page ?? '0';
    const s = scenario.size ?? '6';
    const sb = scenario.sortBy ?? 'id';
    const dir = scenario.direction ?? 'asc';
    setQueryInput(q);
    setGenreInput(g);
    setAvailableInput(a);
    setPageInput(p);
    setSizeInput(s);
    setSortByInput(sb);
    setDirectionInput(dir);
    const params = new URLSearchParams();
    if (q !== '') params.set('query', q);
    if (g !== '') params.set('genre', g);
    if (a !== '') params.set('availableOnly', a);
    if (p !== '') params.set('page', p);
    if (s !== '') params.set('size', s);
    if (sb !== '') params.set('sortBy', sb);
    if (dir !== '') params.set('direction', dir);
    executeGetBooks(`/api/v2/books?${params.toString()}`);
  };

  const handlePostSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPostLoading(true);
    setPostLocation(null);
    try {
      const response = await fetch('/api/v2/books', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: postBody,
      });
      setPostStatus(response.status);
      setPostLocation(response.headers.get('Location'));
      const data = await response.json();
      setPostResult(data);
      if (response.status === 201) {
        executeGetBooks();
      }
    } catch (err) {
      setPostStatus(500);
      setPostResult({
        timestamp: new Date().toISOString(),
        status: 500,
        error: 'Network Error',
        code: 'CLIENT_ERROR',
        message: err instanceof Error ? err.message : 'Request failed',
        path: '/api/v2/books',
        fieldErrors: [],
      });
    } finally {
      setPostLoading(false);
    }
  };

  const handleIdLookup = async (overrideId?: string) => {
    const idVal = overrideId ?? idLookupInput;
    if (overrideId !== undefined) setIdLookupInput(overrideId);
    setIdLookupLoading(true);
    try {
      const response = await fetch(`/api/v2/books/${encodeURIComponent(idVal)}`, {
        headers: { Accept: 'application/json' },
      });
      setIdLookupStatus(response.status);
      const data = await response.json();
      setIdLookupResult(data);
    } finally {
      setIdLookupLoading(false);
    }
  };

  const handleCorsPreflight = async () => {
    setCorsLoading(true);
    try {
      const response = await fetch('/api/v2/books', {
        method: 'OPTIONS',
        headers: {
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Authorization, Content-Type',
        },
      });
      setCorsStatus(response.status);
      const collected: Record<string, string> = {};
      [
        'Access-Control-Allow-Origin',
        'Access-Control-Allow-Methods',
        'Access-Control-Allow-Headers',
        'Access-Control-Expose-Headers',
        'Access-Control-Allow-Credentials',
        'Access-Control-Max-Age',
      ].forEach((header) => {
        const val = response.headers.get(header);
        if (val) collected[header] = val;
      });
      setCorsResultHeaders(collected);
    } finally {
      setCorsLoading(false);
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const activeSourceFile = useMemo(
    () => sourceFiles.find((f) => f.id === selectedSourceId) ?? sourceFiles[0] ?? null,
    [sourceFiles, selectedSourceId]
  );

  const curlForGet = `curl -i "http://localhost:8080${builtQueryUrl}" -H "Origin: http://localhost:3000"`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — Nav links — Primary action */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('catalog');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Library API v2
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'catalog', label: 'Catalog & Filter' },
                { id: 'create', label: 'Create Book' },
                { id: 'checks', label: 'Validation & CORS' },
                { id: 'source', label: 'Java Source & README' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-blue-700 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'catalog') {
                  executeGetBooks();
                } else if (activeTab === 'create') {
                  handlePostSubmit();
                } else if (activeTab === 'checks') {
                  handleCorsPreflight();
                } else if (activeSourceFile) {
                  copyText('header-source', activeSourceFile.content);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {activeTab === 'catalog'
                  ? 'Run GET Query'
                  : activeTab === 'create'
                    ? 'Send POST Request'
                    : activeTab === 'checks'
                      ? 'Verify CORS Preflight'
                      : copiedKey === 'header-source'
                        ? 'Copied File'
                        : 'Copy Active File'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] mx-auto px-6 py-8">
        {/* Intro Strip */}
        <section className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Spring Boot 3.4 · BookV2Controller · /api/v2/books
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Level 2 Library Management REST API Workbench
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Test query filtering, zero-based pagination, Jakarta <code className="text-slate-900">@Valid</code> constraints,
              explicit CORS headers, and upfront <code className="text-slate-900">400 Bad Request</code> diagnostics against
              a live mirror of the Spring Boot controller.
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs text-slate-600 shrink-0">
            <div>
              <span className="block text-slate-400">Spring Endpoint</span>
              <span className="font-mono font-medium text-slate-900">localhost:8080/api/v2/books</span>
            </div>
            <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <span className="block text-slate-400">Allowed Origins</span>
              <span className="font-mono font-medium text-slate-900">3 configured</span>
            </div>
          </div>
        </section>

        {/* TAB 1: CATALOG & FILTER (GET /api/v2/books) */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {/* Query Builder */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Query Parameters & Pagination
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter valid filters or intentionally test invalid types and bounds to inspect 400 Bad Request behavior.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText('curl-get', curlForGet)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'curl-get' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'curl-get' ? 'Copied' : 'Copy cURL'}</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeGetBooks();
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-4"
              >
                <div className="lg:col-span-2">
                  <label htmlFor="query-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    query (title, author, or ISBN)
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="query-input"
                      type="text"
                      value={queryInput}
                      onChange={(e) => setQueryInput(e.target.value)}
                      placeholder="e.g. Java, Bloch, 978-0-13"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="genre-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    genre
                  </label>
                  <input
                    id="genre-input"
                    list="genre-datalist"
                    value={genreInput}
                    onChange={(e) => setGenreInput(e.target.value)}
                    placeholder="All genres"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                  <datalist id="genre-datalist">
                    {GENRE_OPTIONS.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="available-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    availableOnly
                  </label>
                  <input
                    id="available-input"
                    list="boolean-datalist"
                    value={availableInput}
                    onChange={(e) => setAvailableInput(e.target.value)}
                    placeholder="Any"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                  <datalist id="boolean-datalist">
                    <option value="true" />
                    <option value="false" />
                  </datalist>
                </div>

                <div>
                  <label htmlFor="sortby-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    sortBy
                  </label>
                  <input
                    id="sortby-input"
                    list="sortby-datalist"
                    value={sortByInput}
                    onChange={(e) => setSortByInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                  <datalist id="sortby-datalist">
                    {SORT_FIELD_OPTIONS.map((field) => (
                      <option key={field} value={field} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="direction-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    direction
                  </label>
                  <input
                    id="direction-input"
                    list="direction-datalist"
                    value={directionInput}
                    onChange={(e) => setDirectionInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                  <datalist id="direction-datalist">
                    <option value="asc" />
                    <option value="desc" />
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="page-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                      page
                    </label>
                    <input
                      id="page-input"
                      type="text"
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="size-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                      size
                    </label>
                    <input
                      id="size-input"
                      type="text"
                      value={sizeInput}
                      onChange={(e) => setSizeInput(e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                    />
                  </div>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={catalogLoading}
                    className="w-full px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {catalogLoading ? 'Fetching...' : 'Apply Filters'}
                  </button>
                </div>
              </form>

              {/* Quick Validation Triggers */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 mr-1">Test 400 upfront checks:</span>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ genre: 'ROMANCE' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  genre=ROMANCE
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ sortBy: 'price' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  sortBy=price
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ direction: 'sideways' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  direction=sideways
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ page: '-1' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  page=-1
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ size: '250' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  size=250
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ availableOnly: 'maybe' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  availableOnly=maybe
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ page: 'abc' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  page=abc
                </button>
                <button
                  type="button"
                  onClick={() => applyInvalidQueryScenario({ query: '   ' })}
                  className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  query=whitespace
                </button>
              </div>
            </section>

            {/* Request & Status Bar */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/70">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold text-blue-700 shrink-0">GET</span>
                  <code className="font-mono text-xs text-slate-800 truncate">{builtQueryUrl}</code>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {catalogStatus !== null && (
                    <span
                      className={`font-mono text-xs font-semibold ${
                        catalogStatus >= 200 && catalogStatus < 300 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      HTTP {catalogStatus} {catalogStatus === 200 ? 'OK' : 'Bad Request'}
                    </span>
                  )}

                  {catalogHeaders['X-Total-Count'] !== undefined && (
                    <span className="font-mono text-xs text-slate-600">
                      X-Total-Count: {catalogHeaders['X-Total-Count']}
                    </span>
                  )}

                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setCatalogViewMode('table')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        catalogViewMode === 'table'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Table
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatalogViewMode('json')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        catalogViewMode === 'json'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      JSON
                    </button>
                  </div>
                </div>
              </div>

              {/* Error State (400 Bad Request) */}
              {catalogError && (
                <div className="p-6">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-red-700 mb-1">
                        <span className="font-semibold">{catalogError.status} {catalogError.error}</span>
                        <span aria-hidden="true">·</span>
                        <span>{catalogError.code}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900">{catalogError.message}</p>

                      {catalogError.fieldErrors.length > 0 && (
                        <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <tr>
                                <th className="px-3 py-2 font-medium">Parameter</th>
                                <th className="px-3 py-2 font-medium">Rejected Value</th>
                                <th className="px-3 py-2 font-medium">Actionable Guidance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {catalogError.fieldErrors.map((fe, idx) => (
                                <tr key={`${fe.field}-${idx}`}>
                                  <td className="px-3 py-2 font-mono font-medium text-slate-900">{fe.field}</td>
                                  <td className="px-3 py-2 font-mono text-red-700">
                                    {JSON.stringify(fe.rejectedValue)}
                                  </td>
                                  <td className="px-3 py-2 text-slate-700">{fe.reason}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <pre className="mt-4 p-4 bg-slate-950 text-slate-100 rounded-lg text-xs overflow-x-auto">
                        {JSON.stringify(catalogError, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              )}

              {/* Success State: Table or Raw JSON */}
              {catalogData && catalogViewMode === 'json' && (
                <div className="p-6">
                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg text-xs overflow-x-auto max-h-[540px]">
                    {JSON.stringify(catalogData, null, 2)}
                  </pre>
                </div>
              )}

              {catalogData && catalogViewMode === 'table' && (
                <>
                  {catalogData.items.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="text-sm font-medium text-slate-900">No books match the current filters</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Try clearing your search query or switching off the availability filter.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                      >
                        Reset Catalog Filters
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-500">
                            <th className="py-3 pl-6 pr-3 w-14">ID</th>
                            <th className="py-3 px-3">Title & Author</th>
                            <th className="py-3 px-3">ISBN</th>
                            <th className="py-3 px-3">Genre</th>
                            <th className="py-3 px-3 text-right">Year</th>
                            <th className="py-3 pl-3 pr-6 text-right">Availability</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {catalogData.items.map((book) => {
                            const isSelected = selectedBook?.id === book.id;
                            return (
                              <tr
                                key={book.id}
                                onClick={() => setSelectedBook(isSelected ? null : book)}
                                className={`cursor-pointer transition-colors ${
                                  isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-3 pl-6 pr-3 font-mono text-xs text-slate-500">
                                  #{book.id}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-medium text-slate-900">{book.title}</div>
                                  <div className="text-xs text-slate-500">{book.author}</div>
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                                  {book.isbn}
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                                  {book.genre}
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-700 text-right">
                                  {book.publicationYear}
                                </td>
                                <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                                  <span
                                    className={`font-mono text-xs font-medium ${
                                      book.available ? 'text-emerald-700' : 'text-amber-700'
                                    }`}
                                  >
                                    {book.availableCopies}/{book.totalCopies}{' '}
                                    {book.available ? 'Available' : 'Checked Out'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Selected Row Detail Drawer */}
                  {selectedBook && (
                    <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="max-w-2xl">
                        <div className="text-xs font-mono text-slate-500 mb-1">
                          GET /api/v2/books/{selectedBook.id} · Updated {selectedBook.updatedAt}
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{selectedBook.title}</p>
                        <p className="text-xs text-slate-600 mt-1">
                          {selectedBook.description || 'No catalog description provided.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('checks');
                          handleIdLookup(String(selectedBook.id));
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Inspect Resource JSON
                      </button>
                    </div>
                  )}

                  {/* Pagination Footer */}
                  <div className="px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
                    <div className="font-mono">
                      Page {catalogData.totalPages === 0 ? 0 : catalogData.page + 1} of {catalogData.totalPages} ·{' '}
                      {catalogData.totalElements} total matching book(s)
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!catalogData.hasPrevious || catalogLoading}
                        onClick={() => handlePageShift(catalogData.page - 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        disabled={!catalogData.hasNext || catalogLoading}
                        onClick={() => handlePageShift(catalogData.page + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: CREATE BOOK (POST /api/v2/books) */}
        {activeTab === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    POST /api/v2/books Payload
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Validated with <code className="text-slate-700">@Valid CreateBookRequest</code> and Jackson strict property checks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handlePostSubmit()}
                  disabled={postLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{postLoading ? 'Sending...' : 'Send POST'}</span>
                </button>
              </div>

              {/* Presets */}
              <div className="mb-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPostBody(VALID_POST_TEMPLATE)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Valid Book (201)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPostBody(
                      JSON.stringify(
                        {
                          title: '',
                          author: 'A',
                          isbn: 'bad-isbn',
                          genre: 'TECHNOLOGY',
                          publicationYear: 1200,
                          totalCopies: 0,
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  @Valid Violations (400)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPostBody(
                      JSON.stringify(
                        {
                          title: 'Inventory Mismatch Book',
                          author: 'Grace Hopper',
                          isbn: '978-0-13-110362-7',
                          genre: 'TECHNOLOGY',
                          publicationYear: 2020,
                          totalCopies: 2,
                          availableCopies: 5,
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  availableCopies &gt; total (400)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPostBody(
                      JSON.stringify(
                        {
                          title: 'Unknown Field Test',
                          author: 'Alan Turing',
                          isbn: '978-0-262-03384-8',
                          genre: 'SCIENCE',
                          publicationYear: 2021,
                          totalCopies: 3,
                          unexpectedField: true,
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Unknown Field (400)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPostBody(
                      JSON.stringify(
                        {
                          title: 'Effective Java Duplicate',
                          author: 'Joshua Bloch',
                          isbn: '978-0-13-468599-1',
                          genre: 'TECHNOLOGY',
                          publicationYear: 2018,
                          totalCopies: 3,
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Duplicate ISBN (409)
                </button>
                <button
                  type="button"
                  onClick={() => setPostBody('{ "title": "Broken JSON", ')}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Malformed JSON (400)
                </button>
              </div>

              <textarea
                aria-label="POST request JSON body"
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                rows={15}
                spellCheck={false}
                className="w-full p-4 bg-slate-950 text-slate-100 font-mono text-xs rounded-lg border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">Server Response</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Includes HTTP status, <code className="text-slate-700">Location</code> header on 201, and structured field errors.
                  </p>
                </div>

                {postStatus !== null && (
                  <span
                    className={`font-mono text-xs font-semibold ${
                      postStatus === 201
                        ? 'text-emerald-700'
                        : postStatus === 409
                          ? 'text-amber-700'
                          : 'text-red-600'
                    }`}
                  >
                    HTTP {postStatus}{' '}
                    {postStatus === 201 ? 'Created' : postStatus === 409 ? 'Conflict' : 'Bad Request'}
                  </span>
                )}
              </div>

              {!postResult ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  Select a preset or edit the JSON body on the left, then click <strong>Send POST</strong>.
                </div>
              ) : (
                <div className="space-y-4">
                  {postLocation && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-mono text-emerald-900 break-all">
                      Location: {postLocation}
                    </div>
                  )}

                  {'fieldErrors' in postResult && postResult.fieldErrors.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 font-medium">Field</th>
                            <th className="px-3 py-2 font-medium">Constraint Failure</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {postResult.fieldErrors.map((fe, idx) => (
                            <tr key={`${fe.field}-${idx}`}>
                              <td className="px-3 py-2 font-mono font-medium text-slate-900">{fe.field}</td>
                              <td className="px-3 py-2 text-slate-700">{fe.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg text-xs overflow-x-auto max-h-[420px]">
                    {JSON.stringify(postResult, null, 2)}
                  </pre>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: VALIDATION & CORS */}
        {activeTab === 'checks' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Path Param Lookup */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Path Parameter Upfront Check (GET /api/v2/books/{'{id}'})
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Tests numeric parsing (<code className="text-slate-700">TYPE_MISMATCH</code>), positive ID bounds (
                <code className="text-slate-700">INVALID_INPUT</code>), and missing catalog records (
                <code className="text-slate-700">404 Not Found</code>).
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleIdLookup();
                }}
                className="flex gap-3 mb-4"
              >
                <input
                  aria-label="Book ID"
                  type="text"
                  value={idLookupInput}
                  onChange={(e) => setIdLookupInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                <button
                  type="submit"
                  disabled={idLookupLoading}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {idLookupLoading ? 'Checking...' : 'Fetch by ID'}
                </button>
              </form>

              <div className="flex flex-wrap gap-2 mb-5">
                {[
                  { label: 'id=1 (200 OK)', val: '1' },
                  { label: 'id=0 (400 <= 0)', val: '0' },
                  { label: 'id=abc (400 Type)', val: 'abc' },
                  { label: 'id=9999 (404)', val: '9999' },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => handleIdLookup(preset.val)}
                    className="px-2.5 py-1 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {idLookupResult && (
                <div>
                  <div className="text-xs font-mono mb-2">
                    <span className={idLookupStatus === 200 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      HTTP {idLookupStatus}
                    </span>
                  </div>
                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg text-xs overflow-x-auto max-h-[340px]">
                    {JSON.stringify(idLookupResult, null, 2)}
                  </pre>
                </div>
              )}
            </section>

            {/* CORS Configuration & Live Preflight */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-700" />
                    <span>CORS Policy & Preflight Verifier</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Mirrors <code className="text-slate-700">CorsConfig.java</code> and{' '}
                    <code className="text-slate-700">@CrossOrigin</code> on <code className="text-slate-700">BookV2Controller</code>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCorsPreflight}
                  disabled={corsLoading}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {corsLoading ? 'Probing...' : 'Run OPTIONS Preflight'}
                </button>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs mb-5">
                <div className="p-3 flex justify-between gap-4">
                  <span className="font-medium text-slate-600">Approved Origins</span>
                  <span className="font-mono text-slate-900 text-right">
                    http://localhost:3000, http://localhost:5173, https://library-portal.example.com
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-4">
                  <span className="font-medium text-slate-600">Allowed Methods</span>
                  <span className="font-mono text-slate-900 text-right">GET, POST, PUT, PATCH, DELETE, OPTIONS</span>
                </div>
                <div className="p-3 flex justify-between gap-4">
                  <span className="font-medium text-slate-600">Allowed Headers</span>
                  <span className="font-mono text-slate-900 text-right">
                    Authorization, Content-Type, Accept, Origin, X-Requested-With
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-4">
                  <span className="font-medium text-slate-600">Exposed Headers</span>
                  <span className="font-mono text-slate-900 text-right">X-Total-Count, Location</span>
                </div>
                <div className="p-3 flex justify-between gap-4">
                  <span className="font-medium text-slate-600">Credentials & Max-Age</span>
                  <span className="font-mono text-slate-900 text-right">allowCredentials=true · maxAge=3600s</span>
                </div>
              </div>

              {corsStatus !== null && (
                <div>
                  <div className="text-xs font-mono font-semibold text-emerald-700 mb-2">
                    OPTIONS /api/v2/books → HTTP {corsStatus}
                  </div>
                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-lg text-xs overflow-x-auto">
                    {JSON.stringify(corsResultHeaders, null, 2)}
                  </pre>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: JAVA SOURCE & README */}
        {activeTab === 'source' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Spring Boot Project Files
              </div>
              <div className="divide-y divide-slate-100">
                {sourceFiles.map((file) => {
                  const isActive = activeSourceFile?.id === file.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedSourceId(file.id)}
                      className={`w-full px-4 py-2.5 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-blue-50 text-blue-800 font-medium' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {file.language === 'markdown' ? (
                        <FileText className="w-4 h-4 shrink-0" />
                      ) : (
                        <Code2 className="w-4 h-4 shrink-0" />
                      )}
                      <span className="font-mono text-xs truncate">{file.label}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="lg:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
              {activeSourceFile ? (
                <>
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                        {activeSourceFile.path}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(activeSourceFile.id, activeSourceFile.content)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedKey === activeSourceFile.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === activeSourceFile.id ? 'Copied' : 'Copy File'}</span>
                    </button>
                  </div>
                  <pre className="p-5 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto max-h-[680px]">
                    {activeSourceFile.content}
                  </pre>
                </>
              ) : (
                <div className="p-12 text-center text-xs text-slate-500">Loading project source files...</div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
