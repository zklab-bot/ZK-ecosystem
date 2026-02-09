const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface ApiResponse<T = unknown> {
  data: T;
  status: number;
  ok: boolean;
}

interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

interface LoginResponse {
  user: User;
  tokens: AuthTokens;
}

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
}

interface Worker {
  id: string;
  name: string;
  description: string;
  type: string;
  config: Record<string, unknown>;
  status: 'active' | 'inactive' | 'error';
  createdAt: string;
  updatedAt: string;
}

interface Execution {
  id: string;
  workerId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

interface Lead {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source: string;
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';
  score?: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

type QueryParams = Record<string, string | number | boolean | undefined>;

class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  /**
   * Set the authentication token.
   */
  setToken(token: string | null): void {
    this.token = token;
  }

  /**
   * Get the current authentication token.
   */
  getToken(): string | null {
    return this.token;
  }

  /**
   * Check if the client has a valid token set.
   */
  isAuthenticated(): boolean {
    return this.token !== null;
  }

  /**
   * Build a URL with query parameters.
   */
  private buildUrl(path: string, params?: QueryParams): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          url.searchParams.append(key, String(value));
        }
      });
    }
    return url.toString();
  }

  /**
   * Build request headers.
   */
  private buildHeaders(customHeaders?: Record<string, string>): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    return headers;
  }

  /**
   * Execute a fetch request and handle the response.
   */
  private async request<T>(
    method: string,
    path: string,
    options: {
      body?: unknown;
      params?: QueryParams;
      headers?: Record<string, string>;
    } = {}
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, options.params);
    const headers = this.buildHeaders(options.headers);

    const config: RequestInit = {
      method,
      headers,
    };

    if (options.body !== undefined) {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);
      let data: T;

      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = (await response.text()) as unknown as T;
      }

      if (!response.ok) {
        const errorMessage =
          typeof data === 'object' && data !== null && 'message' in data
            ? String((data as Record<string, unknown>).message)
            : `Request failed with status ${response.status}`;
        throw new ApiError(errorMessage, response.status, data);
      }

      return { data, status: response.status, ok: true };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Network error',
        0
      );
    }
  }

  // ── HTTP Methods ──────────────────────────────────────────────────────

  async get<T>(path: string, params?: QueryParams): Promise<ApiResponse<T>> {
    return this.request<T>('GET', path, { params });
  }

  async post<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>('POST', path, { body });
  }

  async patch<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', path, { body });
  }

  async delete<T>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', path);
  }

  // ── Auth Methods ──────────────────────────────────────────────────────

  async login(email: string, password: string): Promise<LoginResponse> {
    const { data } = await this.post<LoginResponse>('/auth/login', {
      email,
      password,
    });
    this.setToken(data.tokens.accessToken);
    return data;
  }

  async register(
    email: string,
    password: string,
    name: string
  ): Promise<LoginResponse> {
    const { data } = await this.post<LoginResponse>('/auth/register', {
      email,
      password,
      name,
    });
    this.setToken(data.tokens.accessToken);
    return data;
  }

  async getMe(): Promise<User> {
    const { data } = await this.get<User>('/auth/me');
    return data;
  }

  async logout(): Promise<void> {
    try {
      await this.post('/auth/logout');
    } finally {
      this.setToken(null);
    }
  }

  // ── Worker Methods ────────────────────────────────────────────────────

  async getWorkers(
    params?: QueryParams
  ): Promise<PaginatedResponse<Worker>> {
    const { data } = await this.get<PaginatedResponse<Worker>>(
      '/workers',
      params
    );
    return data;
  }

  async getWorker(id: string): Promise<Worker> {
    const { data } = await this.get<Worker>(`/workers/${id}`);
    return data;
  }

  async createWorker(
    worker: Omit<Worker, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): Promise<Worker> {
    const { data } = await this.post<Worker>('/workers', worker);
    return data;
  }

  async updateWorker(
    id: string,
    updates: Partial<Worker>
  ): Promise<Worker> {
    const { data } = await this.patch<Worker>(`/workers/${id}`, updates);
    return data;
  }

  async deleteWorker(id: string): Promise<void> {
    await this.delete(`/workers/${id}`);
  }

  // ── Execution Methods ─────────────────────────────────────────────────

  async executeWorker(
    workerId: string,
    input: Record<string, unknown> = {}
  ): Promise<Execution> {
    const { data } = await this.post<Execution>(
      `/workers/${workerId}/execute`,
      { input }
    );
    return data;
  }

  async getExecutions(
    params?: QueryParams
  ): Promise<PaginatedResponse<Execution>> {
    const { data } = await this.get<PaginatedResponse<Execution>>(
      '/executions',
      params
    );
    return data;
  }

  async getExecution(id: string): Promise<Execution> {
    const { data } = await this.get<Execution>(`/executions/${id}`);
    return data;
  }

  async cancelExecution(id: string): Promise<Execution> {
    const { data } = await this.post<Execution>(
      `/executions/${id}/cancel`
    );
    return data;
  }

  // ── Lead Methods ──────────────────────────────────────────────────────

  async getLeads(
    params?: QueryParams
  ): Promise<PaginatedResponse<Lead>> {
    const { data } = await this.get<PaginatedResponse<Lead>>(
      '/leads',
      params
    );
    return data;
  }

  async getLead(id: string): Promise<Lead> {
    const { data } = await this.get<Lead>(`/leads/${id}`);
    return data;
  }

  async updateLead(id: string, updates: Partial<Lead>): Promise<Lead> {
    const { data } = await this.patch<Lead>(`/leads/${id}`, updates);
    return data;
  }

  async deleteLead(id: string): Promise<void> {
    await this.delete(`/leads/${id}`);
  }

  async exportLeads(
    params?: QueryParams
  ): Promise<Blob> {
    const url = this.buildUrl('/leads/export', params);
    const headers = this.buildHeaders();
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new ApiError('Export failed', response.status);
    }
    return response.blob();
  }

  // ── Dashboard / Stats ─────────────────────────────────────────────────

  async getDashboardStats(): Promise<Record<string, unknown>> {
    const { data } = await this.get<Record<string, unknown>>(
      '/dashboard/stats'
    );
    return data;
  }
}

// Singleton instance
export const api = new ApiClient();

// Export types and class for external use
export type {
  ApiResponse,
  AuthTokens,
  LoginResponse,
  User,
  Worker,
  Execution,
  Lead,
  PaginatedResponse,
  QueryParams,
};
export { ApiClient, ApiError };
