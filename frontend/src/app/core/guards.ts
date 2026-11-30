import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.user() ? true : inject(Router).parseUrl('/login');
};

/** UI convenience only - the API enforces every permission again on the server. */
export const roleGuard: CanActivateFn = route => {
  const roles = (route.data?.['roles'] ?? []) as Role[];
  const auth = inject(AuthService);
  return roles.length === 0 || auth.has(...roles) ? true : inject(Router).parseUrl('/dashboard');
};
