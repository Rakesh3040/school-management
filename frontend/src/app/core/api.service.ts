import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiEnvelope, Page } from './models';

export const API = '/api/v1';
type Params = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  private params(p?: Params): HttpParams {
    let hp = new HttpParams();
    for (const [k, v] of Object.entries(p ?? {})) {
      if (v !== null && v !== undefined && v !== '') hp = hp.set(k, String(v));
    }
    return hp;
  }

  get<T>(path: string, p?: Params): Observable<T> { return this.http.get<T>(API + path, { params: this.params(p) }); }
  page<T>(path: string, p?: Params): Observable<Page<T>> { return this.get<Page<T>>(path, p); }
  post<T = unknown>(path: string, body: unknown = {}, p?: Params): Observable<ApiEnvelope<T>> {
    return this.http.post<ApiEnvelope<T>>(API + path, body, { params: this.params(p) });
  }
  postMultipart<T = unknown>(path: string, body: FormData): Observable<ApiEnvelope<T>> {
    return this.http.post<ApiEnvelope<T>>(API + path, body);
  }
  put<T = unknown>(path: string, body: unknown): Observable<ApiEnvelope<T>> { return this.http.put<ApiEnvelope<T>>(API + path, body); }
  delete(path: string): Observable<ApiEnvelope> { return this.http.delete<ApiEnvelope>(API + path); }
  upload(path: string, file: File, p?: Params): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<any>(API + path, fd, { params: this.params(p) });
  }
  blob(path: string): Observable<Blob> { return this.http.get(API + path, { responseType: 'blob' }); }
}

export function errorMessage(err: any, fallback = 'Something went wrong. Try again.'): string {
  const e = err?.error;
  if (e?.errors?.length) return e.errors.map((x: any) => `${x.field}: ${x.message}`).join('. ');
  return e?.message ?? fallback;
}
