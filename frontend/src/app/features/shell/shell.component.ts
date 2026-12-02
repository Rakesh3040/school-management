import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  Renderer2,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, filter, of, switchMap, timer } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { NAV, NavItem } from '../../core/nav';
import { IconComponent } from '../../shared/icon.component';
import { TenantService } from '../../core/tenant.service';

interface NavGroup {
  label: string;
  items: NavItem[];
}

interface Breadcrumb {
  label: string;
  path?: string;
  current?: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterOutlet, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  readonly auth = inject(AuthService);
  readonly kids = inject(ChildrenService);
  readonly tenant = inject(TenantService);

  readonly open = signal(false);
  readonly collapsed = signal(false);
  readonly profileOpen = signal(false);
  readonly unread = signal(0);
  readonly currentUrl = signal(this.router.url);
  readonly expandedSections = signal<Record<string, boolean>>({});
  readonly drawerCloseButton = viewChild<ElementRef<HTMLButtonElement>>('drawerCloseButton');
  readonly navigationToggle = viewChild<ElementRef<HTMLButtonElement>>('navigationToggle');
  readonly nav = computed(() => NAV.filter((item) => this.auth.has(...item.roles)));
  readonly navGroups = computed(() => {
    const groups: NavGroup[] = [];
    for (const item of this.nav()) {
      let group = groups.find((entry) => entry.label === item.section);
      if (!group) {
        group = { label: item.section, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  });
  readonly activeSection = computed(
    () => this.nav().find((item) => this.isActive(item))?.section ?? null,
  );
  readonly breadcrumbs = computed(() => this.createBreadcrumbs());
  readonly bottom = computed(() =>
    this.nav()
      .filter((item) => item.bottom)
      .slice(0, 4),
  );
  readonly canSearch = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly initials = computed(() =>
    (this.auth.user()?.name ?? '?')
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );

  ngOnInit() {
    if (!this.tenant.config()) this.tenant.load().subscribe();
    this.kids.load();
    this.expandActiveSection();
    timer(0, 60_000)
      .pipe(
        switchMap(() =>
          this.api
            .get<{ count: number }>('/notifications/unread-count')
            .pipe(catchError(() => of({ count: 0 }))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => this.unread.set(result.count));

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.setDrawerOpen(false);
        this.profileOpen.set(false);
        this.expandActiveSection();
      });
  }

  ngOnDestroy() {
    this.renderer.removeClass(this.document.body, 'navigation-drawer-open');
  }

  isCompactViewport(): boolean {
    return this.document.defaultView?.matchMedia('(max-width: 1023px)').matches ?? false;
  }

  isActive(item: NavItem): boolean {
    const path = this.currentUrl().split(/[?#]/, 1)[0] || '/';
    if (item.path === '/exams' && path.startsWith('/exam-schedules/')) return true;
    return path === item.path || path.startsWith(`${item.path}/`);
  }

  isSectionExpanded(section: string): boolean {
    return this.expandedSections()[section] ?? this.activeSection() === section;
  }

  sectionId(section: string): string {
    return `nav-section-${section.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  }

  toggleSection(section: string) {
    this.expandedSections.update((state) => ({
      ...state,
      [section]: !this.isSectionExpanded(section),
    }));
  }

  toggleNavigation() {
    if (this.isCompactViewport()) {
      if (this.open()) this.closeDrawer();
      else this.openDrawer();
    } else {
      this.collapsed.update((value) => !value);
    }
  }

  openDrawer() {
    this.setDrawerOpen(true);
    this.document.defaultView?.requestAnimationFrame(() =>
      this.drawerCloseButton()?.nativeElement.focus(),
    );
  }

  closeDrawer() {
    const wasOpen = this.open();
    this.setDrawerOpen(false);
    if (wasOpen && this.isCompactViewport()) {
      this.document.defaultView?.requestAnimationFrame(() =>
        this.navigationToggle()?.nativeElement.focus(),
      );
    }
  }

  toggleProfile(event: Event) {
    event.stopPropagation();
    this.profileOpen.update((value) => !value);
  }

  search(term: string) {
    const value = term.trim();
    if (value) this.router.navigate(['/students'], { queryParams: { search: value } });
  }

  pickChild(value: string) {
    this.kids.select(Number(value));
  }

  logout() {
    this.profileOpen.set(false);
    this.auth.logout();
  }

  @HostListener('document:click')
  closeProfile() {
    this.profileOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeOverlays() {
    this.closeDrawer();
    this.profileOpen.set(false);
  }

  @HostListener('window:resize')
  closeDrawerWhenExpanded() {
    if (!this.isCompactViewport() && this.open()) this.closeDrawer();
  }

  private setDrawerOpen(value: boolean) {
    this.open.set(value);
    if (value) this.renderer.addClass(this.document.body, 'navigation-drawer-open');
    else this.renderer.removeClass(this.document.body, 'navigation-drawer-open');
  }

  private expandActiveSection() {
    const section = this.activeSection();
    if (section) this.expandedSections.update((state) => ({ ...state, [section]: true }));
  }

  private createBreadcrumbs(): Breadcrumb[] {
    const path = this.currentUrl().split(/[?#]/, 1)[0] || '/';
    if (path === '/dashboard' || path === '/') return [{ label: 'Dashboard', current: true }];

    const crumbs: Breadcrumb[] = [{ label: 'Dashboard', path: '/dashboard' }];
    if (path.startsWith('/exam-schedules/')) {
      crumbs.push({ label: 'Exams', path: '/exams' });
      crumbs.push({
        label: path.endsWith('/marks') ? 'Marks entry' : 'Exam details',
        current: true,
      });
      return crumbs;
    }

    const item = this.nav()
      .filter((entry) => path === entry.path || path.startsWith(`${entry.path}/`))
      .sort((a, b) => b.path.length - a.path.length)[0];

    if (item) {
      crumbs.push({ label: item.label, path: item.path, current: path === item.path });
      if (path !== item.path) {
        crumbs[crumbs.length - 1].current = false;
        const suffix = path.slice(item.path.length).split('/').filter(Boolean);
        const last = suffix[suffix.length - 1];
        const label = last === 'import' ? 'Import' : last === 'marks' ? 'Marks entry' : 'Details';
        crumbs.push({ label, current: true });
      }
      return crumbs;
    }

    const segments = path.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    const label =
      last === 'import'
        ? 'Import'
        : /^\d+$/.test(last)
          ? 'Details'
          : last.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
    crumbs.push({ label, current: true });
    return crumbs;
  }
}
