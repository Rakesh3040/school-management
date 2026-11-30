import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

const PUBLIC = ['/auth/login', '/auth/refresh', '/auth/logout'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || PUBLIC.some(p => req.url.includes(p))) return next(req);
  const auth = inject(AuthService);
  const toast = inject(ToastService);

  return auth.token$().pipe(
    switchMap(token => next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req)),
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) auth.logout();
      else if (err.status === 0) toast.error('Cannot reach the server. Check your connection.');
      else if (err.status === 403) toast.error('You do not have access to that.');
      else if (err.status >= 500) toast.error(err.error?.message ?? 'The server had a problem. Try again.');
      return throwError(() => err);
    }));
};
