import { ChangeDetectionStrategy, Component, inject, isDevMode, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Role } from '../../core/models';
import { ToastService } from '../../core/toast.service';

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
  template: `
    <main class="login">
      <section class="panel">
        <div class="brand">
          <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="var(--color-primary)"/><path d="M24 11l14 7-14 7-14-7 14-7z" fill="var(--color-primary-light)"/><path d="M15 23v7c0 2.5 4 5 9 5s9-2.5 9-5v-7l-9 4.5L15 23z" fill="var(--color-secondary)"/></svg>
          <h1>School Management System</h1>
          <p class="muted">Sign in with the username your school gave you.</p>
        </div>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="u">Email / Username</label>
            <input id="u" class="input" formControlName="username" autocomplete="username" autocapitalize="none" [class.invalid]="bad('username')" />
            @if (bad('username')) { <span class="error-text">Enter your username</span> }
          </div>
          <div class="field">
            <label for="p">Password</label>
            <input id="p" class="input" type="password" formControlName="password" autocomplete="current-password" [class.invalid]="bad('password')" />
            @if (bad('password')) { <span class="error-text">Enter your password</span> }
          </div>
          @if (error()) { <p class="error-text" role="alert">{{ error() }}</p> }
          <button class="btn primary block" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
          <button class="link" type="button" (click)="forgot()">Forgot password?</button>
        </form>
        <div class="roles" aria-label="Account types">
          @for (r of roles; track r.role) {
            <button type="button" class="chip" [class.on]="picked() === r.role" (click)="pick(r)">{{ r.label }}</button>
          }
        </div>
        @if (dev) { <p class="muted small">Development build: choosing an account type fills in its demo login.</p> }
      </section>
    </main>`,
  styles: [`
    .login { min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: var(--bg); }
    .panel { width: min(440px, 100%); background: #fff; border: 1px solid var(--border); border-radius: 18px; padding: 34px 32px; box-shadow: 0 18px 48px rgba(30,58,95,.10); }
    .brand { display: grid; gap: 8px; justify-items: center; text-align: center; margin-bottom: 26px; }
    .brand h1 { font-size: 1.45rem; }
    .brand p { max-width: 290px; }
    .block { width: 100%; }
    .link { display: block; margin: 12px auto 0; background: none; border: 0; color: var(--navy-2); cursor: pointer; text-decoration: none; font-weight: 550; }
    .link:hover { text-decoration: underline; }
    .roles { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border); }
    .chip { border: 1px solid var(--border); background: #fff; border-radius: 9px; padding: 7px 14px; cursor: pointer; color: var(--navy); transition: background .16s ease, border-color .16s ease; }
    .chip:hover { background: #F8FAFC; }
    .chip.on { background: var(--navy-soft); border-color: #B7CBE0; font-weight: 600; }
    .small { text-align: center; margin-top: 10px; }
    @media (max-width: 520px) { .login { padding: 16px; } .panel { border-radius: 16px; padding: 28px 22px; } }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly roles = ROLES;
  readonly dev = isDevMode();
  readonly picked = signal<Role | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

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
