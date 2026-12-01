import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { ModalComponent } from './modal.component';
import { ToastService } from '../core/toast.service';

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly state = signal<{ message: string; confirmLabel: string; resolve: (v: boolean) => void } | null>(null);

  ask(message: string, confirmLabel = 'Delete'): Promise<boolean> {
    return new Promise(resolve => this.state.set({ message, confirmLabel, resolve }));
  }
  answer(v: boolean) { this.state()?.resolve(v); this.state.set(null); }
}

/** Mounted once in the app shell: confirm dialog + toast stack. */
@Component({
  selector: 'app-feedback-host',
  imports: [ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirm.state(); as c) {
      <app-modal title="Please confirm" (closed)="confirm.answer(false)">
        <p>{{ c.message }}</p>
        <ng-container footer>
          <button class="btn" type="button" (click)="confirm.answer(false)">Cancel</button>
          <button class="btn danger" type="button" (click)="confirm.answer(true)">{{ c.confirmLabel }}</button>
        </ng-container>
      </app-modal>
    }
    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="t.kind" (click)="toast.dismiss(t.id)">{{ t.text }}</div>
      }
    </div>`,
  styles: [`
    .toasts { position: fixed; z-index: 80; right: 16px; bottom: 16px; display: grid; gap: 8px; max-width: min(380px, calc(100vw - 32px)); padding-bottom: env(safe-area-inset-bottom); }
    .toast { padding: 12px 16px; border-radius: var(--radius-md); background: var(--color-primary-dark); color: #fff; box-shadow: var(--shadow-popover); cursor: pointer; }
    .toast.ok { background: #116B48; } .toast.error { background: #A63737; }
    @media (max-width: 767px) { .toasts { bottom: calc(76px + env(safe-area-inset-bottom)); left: 16px; right: 16px; } }
  `],
})
export class FeedbackHostComponent {
  confirm = inject(ConfirmService);
  toast = inject(ToastService);
}
