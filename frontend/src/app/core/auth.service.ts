import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API } from './api.service';
import { LoginResponse, Role, UserInfo } from './models';

const USER_KEY = 'sms.user';
const REFRESH_KEY = 'sms.refresh';

/**
 * The access token lives only in memory. The refresh token is kept in sessionStorage (cleared when the
 * tab closes). For production, move the refresh token to an HttpOnly, Secure, SameSite cookie set by the API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly user = signal<UserInfo | null>(this.restoreUser());
  readonly role = computed<Role | null>(() => this.user()?.role ?? null);
  private accessToken: string | null = null;
  private expiresAt = 0;
  private inflight$: Observable<string> | null = null;

  login(username: string, password: string): Observable<UserInfo> {
    return this.http.post<LoginResponse>(`${API}/auth/login`, { username, password }).pipe(
      tap(r => this.store(r)), map(r => r.user));
  }

  /** Token for outgoing requests; refreshes transparently when missing/expired (e.g. after a page reload). */
  token$(): Observable<string | null> {
    if (this.accessToken && Date.now() < this.expiresAt - 10_000) return of(this.accessToken);
    if (!sessionStorage.getItem(REFRESH_KEY)) return of(null);
    return this.refresh();
  }

  private refresh(): Observable<string> {
    if (this.inflight$) return this.inflight$;
    const token = sessionStorage.getItem(REFRESH_KEY);
    this.inflight$ = this.http.post<LoginResponse>(`${API}/auth/refresh`, { refreshToken: token }).pipe(
      tap(r => this.store(r)),
      map(r => r.accessToken),
      catchError(err => { this.clear(); this.router.navigateByUrl('/login'); return throwError(() => err); }),
      finalize(() => (this.inflight$ = null)),
      shareReplay(1));
    return this.inflight$;
  }

  logout(redirect = true) {
    const token = sessionStorage.getItem(REFRESH_KEY);
    if (token) this.http.post(`${API}/auth/logout`, { refreshToken: token }).pipe(catchError(() => of(null))).subscribe();
    this.clear();
    if (redirect) this.router.navigateByUrl('/login');
  }

  has(...roles: Role[]): boolean { const r = this.role(); return !!r && roles.includes(r); }

  private store(r: LoginResponse) {
    this.accessToken = r.accessToken;
    this.expiresAt = Date.now() + r.expiresIn * 1000;
    sessionStorage.setItem(REFRESH_KEY, r.refreshToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(r.user));
    this.user.set(r.user);
  }

  private clear() {
    this.accessToken = null;
    this.expiresAt = 0;
    sessionStorage.removeItem(REFRESH_KEY);
    sessionStorage.removeItem(USER_KEY);
    this.user.set(null);
  }

  private restoreUser(): UserInfo | null {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY) ?? 'null'); } catch { return null; }
  }
}
