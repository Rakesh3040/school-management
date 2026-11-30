import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const TONES: Record<string, string> = {
  ACTIVE: 'ok', PAID: 'ok', APPROVED: 'ok', PRESENT: 'ok', GRADED: 'ok', PUBLISHED: 'ok', SUBMITTED: 'info', SCHEDULED: 'info',
  PENDING: 'warn', PARTIAL: 'warn', LATE: 'warn', HALF_DAY: 'warn', DRAFT: 'warn', ASSIGNED: 'warn', RETURNED: 'info', LEAVE: 'info',
  REJECTED: 'danger', ABSENT: 'danger', INACTIVE: 'danger', UNPAID: 'danger', OVERDUE: 'danger', CANCELLED: 'danger', FAILED: 'danger',
};

@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="tone()">{{ label() }}</span>`,
})
export class BadgeComponent {
  value = input<string | null | undefined>('');
  tone = computed(() => TONES[(this.value() ?? '').toUpperCase()] ?? '');
  label = computed(() => (this.value() ?? '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()));
}
