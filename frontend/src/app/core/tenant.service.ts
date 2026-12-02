import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

export interface TenantConfig {
  domainName: string;
  organizationName: string;
  logoUrl: string | null;
  applicationLogoUrl: string | null;
}

@Injectable({ providedIn: 'root' })
export class TenantService {
  private http = inject(HttpClient);
  readonly config = signal<TenantConfig | null>(null);

  readonly domainName = signal(this.resolveDomainName());

  load(): Observable<TenantConfig> {
    return this.http.get<TenantConfig>('/api/public/tenant-config').pipe(
      tap(config => this.config.set(config)),
    );
  }

  private resolveDomainName(): string {
    const override = localStorage.getItem('sms.tenantDomain');
    if (override) return override.toLowerCase();
    const hostname = window.location.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'schoola.com';
    }
    return hostname.replace(/^www\./, '');
  }
}
