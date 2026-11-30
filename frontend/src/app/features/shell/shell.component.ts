import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter, timer, switchMap, catchError, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { NAV } from '../../core/nav';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
})
export class ShellComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly kids = inject(ChildrenService);

  readonly open = signal(false);
  readonly unread = signal(0);
  readonly nav = computed(() => NAV.filter(n => this.auth.has(...n.roles)));
  readonly bottom = computed(() => this.nav().filter(n => n.bottom).slice(0, 4));
  readonly canSearch = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly initials = computed(() => (this.auth.user()?.name ?? '?').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase());

  ngOnInit() {
    this.kids.load();
    timer(0, 60_000).pipe(
      switchMap(() => this.api.get<{ count: number }>('/notifications/unread-count').pipe(catchError(() => of({ count: 0 })))),
      takeUntilDestroyed(this.destroyRef)).subscribe(r => this.unread.set(r.count));
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.open.set(false));
  }

  search(term: string) {
    const t = term.trim();
    if (t) this.router.navigate(['/students'], { queryParams: { search: t } });
  }
  pickChild(value: string) { this.kids.select(Number(value)); }
  logout() { this.auth.logout(); }
}
