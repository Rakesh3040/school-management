import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-school',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>School profile</h1><p class="muted">Shown on receipts and reports.</p></div></header>
      <section class="card narrow">
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="field"><label for="n">School name *</label><input id="n" class="input" formControlName="name" /></div>
          <div class="field"><label for="a">Address</label><textarea id="a" class="input" formControlName="address"></textarea></div>
          <div class="form-grid"><div class="field"><label for="p">Phone</label><input id="p" class="input" formControlName="phone" /></div>
            <div class="field"><label for="e">Email</label><input id="e" type="email" class="input" formControlName="email" /></div></div>
          <button class="btn primary" type="submit" [disabled]="form.invalid || busy()">{{ busy() ? 'Saving…' : 'Save changes' }}</button>
        </form>
      </section>
    </div>`,
  styles: [`.narrow { max-width: 620px; }`],
})
export class SchoolComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly busy = signal(false);
  form = new FormGroup({ name: new FormControl('', Validators.required), address: new FormControl(''), phone: new FormControl(''), email: new FormControl('', Validators.email) });
  private meta: any = {};

  constructor() { this.api.get<any>('/school').subscribe(s => { this.meta = s; this.form.patchValue(s); }); }

  save() {
    this.busy.set(true);
    this.api.put('/school', { ...this.meta, ...this.form.getRawValue() }).subscribe({
      next: r => { this.busy.set(false); this.toast.ok(r.message); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
}
