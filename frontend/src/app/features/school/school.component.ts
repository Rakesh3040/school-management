import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-school',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './school.component.html',
  styleUrl: './school.component.css'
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
