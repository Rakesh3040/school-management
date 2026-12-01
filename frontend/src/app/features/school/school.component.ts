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
          <h2 class="settings-title">Teacher attendance settings</h2>
          <p class="muted small settings-help">Configure the shared school shift and campus geofence used when teachers punch IN or OUT.</p>
          <div class="form-grid">
            <div class="field"><label for="lat">Campus latitude</label><input id="lat" class="input" type="number" step="0.0000001" min="-90" max="90" formControlName="campusLatitude" /></div>
            <div class="field"><label for="lng">Campus longitude</label><input id="lng" class="input" type="number" step="0.0000001" min="-180" max="180" formControlName="campusLongitude" /></div>
            <div class="field"><label for="radius">Permitted radius (meters)</label><input id="radius" class="input" type="number" min="1" max="10000" formControlName="geofenceRadiusMeters" /></div>
            <div class="field"><label for="timezone">School timezone</label><input id="timezone" class="input" placeholder="Asia/Kolkata" formControlName="timezoneId" /></div>
            <div class="field"><label for="shiftStart">Shift start</label><input id="shiftStart" class="input" type="time" formControlName="shiftStart" /></div>
            <div class="field"><label for="shiftEnd">Shift end</label><input id="shiftEnd" class="input" type="time" formControlName="shiftEnd" /></div>
            <div class="field"><label for="grace">Late grace period (minutes)</label><input id="grace" class="input" type="number" min="0" max="240" formControlName="shiftGraceMinutes" /></div>
          </div>
          <button class="btn primary" type="submit" [disabled]="form.invalid || busy()">{{ busy() ? 'Saving…' : 'Save changes' }}</button>
        </form>
      </section>
    </div>`,
  styles: [`.narrow { max-width: 760px; } .settings-title { margin: 22px 0 4px; font-size: 1.05rem; } .settings-help { margin-bottom: 12px; }`],
})
export class SchoolComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly busy = signal(false);
  form = new FormGroup({
    name: new FormControl('', Validators.required),
    address: new FormControl(''),
    phone: new FormControl(''),
    email: new FormControl('', Validators.email),
    campusLatitude: new FormControl<number | null>(null),
    campusLongitude: new FormControl<number | null>(null),
    geofenceRadiusMeters: new FormControl<number | null>(250),
    shiftStart: new FormControl(''),
    shiftEnd: new FormControl(''),
    shiftGraceMinutes: new FormControl(10, [Validators.min(0), Validators.max(240)]),
    timezoneId: new FormControl('Asia/Kolkata', Validators.required),
  });
  private meta: any = {};

  constructor() {
    this.api.get<any>('/school').subscribe(s => {
      this.meta = s;
      this.form.patchValue({ ...s, shiftStart: s.shiftStart?.slice(0, 5) ?? '', shiftEnd: s.shiftEnd?.slice(0, 5) ?? '' });
    });
  }

  save() {
    this.busy.set(true);
    const values = this.form.getRawValue();
    this.api.put('/school', {
      ...this.meta,
      ...values,
      shiftStart: values.shiftStart || null,
      shiftEnd: values.shiftEnd || null,
    }).subscribe({
      next: r => { this.busy.set(false); this.toast.ok(r.message); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
}
