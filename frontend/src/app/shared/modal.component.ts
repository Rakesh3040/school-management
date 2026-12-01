import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-modal',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <section class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="title()" [class.wide]="wide()">
      <header>
        <h2>{{ title() }}</h2>
        <button class="icon-btn" type="button" (click)="closed.emit()" aria-label="Close"><app-icon name="close" /></button>
      </header>
      <div class="body"><ng-content /></div>
      <footer><ng-content select="[footer]" /></footer>
    </section>`,
  styles: [`
    .backdrop { position: fixed; inset: 0; background: rgb(25 43 74 / 48%); z-index: 60; }
    .dialog { position: fixed; z-index: 61; top: 50%; left: 50%; transform: translate(-50%, -50%); width: min(560px, calc(100vw - 24px));
      max-height: calc(100vh - 24px); max-height: calc(100dvh - 24px); display: flex; flex-direction: column; background: var(--color-surface); border: 1px solid var(--color-border-light); border-radius: var(--radius-lg); box-shadow: var(--shadow-modal); }
    .dialog.wide { width: min(860px, calc(100vw - 24px)); }
    header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 10px 20px; border-bottom: 1px solid var(--border); }
    header .icon-btn { color: var(--text-2); }
    header .icon-btn:hover { background: var(--navy-soft); }
    .body { padding: 18px 20px; overflow-y: auto; }
    footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--border); }
    footer:empty { display: none; }
    @media (max-width: 767px) { .dialog { top: auto; bottom: 0; left: 0; transform: none; width: 100%; border-radius: var(--radius-xl) var(--radius-xl) 0 0; max-height: 92vh; max-height: calc(92dvh + env(safe-area-inset-bottom)); padding-bottom: env(safe-area-inset-bottom); } }
  `],
})
export class ModalComponent {
  title = input('');
  wide = input(false);
  closed = output<void>();

  @HostListener('document:keydown.escape') onEsc() { this.closed.emit(); }
}
