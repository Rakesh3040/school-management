import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { TenantService } from './tenant.service';

const PUBLIC = ['/auth/login', '/auth/refresh', '/auth/logout'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const tenant = inject(TenantService);
  const tenantRequest = req.clone({ setHeaders: { 'X-Tenant-Domain': tenant.domainName() } });
  if (PUBLIC.some(p => req.url.includes(p)) || req.url.includes('/api/public/tenant-config')) {
    return next(tenantRequest);
  }
  const auth = inject(AuthService);
  const toast = inject(ToastService);

  return auth.token$().pipe(
    switchMap(token => next(token
      ? tenantRequest.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : tenantRequest)),
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) auth.logout();
      else if (err.status === 0) toast.error('Cannot reach the server. Check your connection.');
      else if (err.status === 403) toast.error('You do not have access to that.');
      else if (err.status >= 500) toast.error(err.error?.message ?? 'The server had a problem. Try again.');
      return throwError(() => err);
    }));
};
