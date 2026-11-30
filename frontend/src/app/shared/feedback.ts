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
    .toasts { position: fixed; z-index: 80; right: 16px; bottom: 16px; display: grid; gap: 8px; max-width: min(380px, calc(100vw - 32px)); }
    .toast { padding: 12px 16px; border-radius: 8px; background: var(--navy); color: #fff; box-shadow: 0 8px 24px rgba(0,0,0,.2); cursor: pointer; }
    .toast.ok { background: #11663D; } .toast.error { background: #A71D2A; }
    @media (max-width: 700px) { .toasts { bottom: 76px; left: 16px; right: 16px; } }
  `],
})
export class FeedbackHostComponent {
  confirm = inject(ConfirmService);
  toast = inject(ToastService);
}
