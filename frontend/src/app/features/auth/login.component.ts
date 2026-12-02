import { ChangeDetectionStrategy, Component, inject, isDevMode, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Role } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { TenantService } from '../../core/tenant.service';

const ROLES: { role: Role; label: string; demo: [string, string] }[] = [
  { role: 'STUDENT', label: 'Student', demo: ['adm1001', 'Welcome@123'] },
  { role: 'TEACHER', label: 'Teacher', demo: ['t001', 'Welcome@123'] },
  { role: 'PARENT', label: 'Parent', demo: ['p1001', 'Welcome@123'] },
  { role: 'ADMIN', label: 'Admin', demo: ['admin', 'Admin@123'] },
];

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly tenant = inject(TenantService);

  readonly roles = ROLES;
  readonly dev = isDevMode();
  readonly picked = signal<Role | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor() {
    this.tenant.load().subscribe({
      error: err => this.error.set(err.status === 404
        ? 'This tenant domain is not registered.'
        : 'Unable to load tenant configuration.'),
    });
  }

  bad(k: 'username' | 'password') { const c = this.form.controls[k]; return c.invalid && c.touched; }
  pick(r: (typeof ROLES)[number]) {
    this.picked.set(r.role);
    if (this.dev) this.form.setValue({ username: r.demo[0], password: r.demo[1] });
  }
  forgot() { this.toast.info('Ask your school administrator to reset your password.'); }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set('');
    const { username, password } = this.form.getRawValue();
    this.auth.login(username, password).subscribe({
      next: () => this.router.navigateByUrl('/dashboard'),
      error: err => { this.busy.set(false); this.error.set(err.status === 401 || err.status === 400 ? errorMessage(err, 'Invalid username or password') : errorMessage(err, 'Cannot sign in right now. Try again.')); },
    });
  }
}
