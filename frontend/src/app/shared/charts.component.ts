import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Point { label: string; value: number; }

/** Small dependency-free SVG charts (bars + line) that scale with their container. */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data().length === 0) { <p class="muted small">No data yet.</p> }
    @else {
      <div class="bar-chart">
        <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" role="img" [attr.aria-label]="label()">
          @for (t of ticks(); track t) {
            <line [attr.x1]="pad" [attr.x2]="w - 8" [attr.y1]="y(t)" [attr.y2]="y(t)" class="grid-line" />
            <text [attr.x]="pad - 8" [attr.y]="y(t) + 4" text-anchor="end" class="tick">{{ t }}{{ unit() }}</text>
          }
          @for (d of data(); track d.label; let i = $index) {
            <rect [attr.x]="x(i)" [attr.y]="y(d.value)" [attr.width]="bw()" [attr.height]="h - 34 - y(d.value)" rx="6" [attr.fill]="color()" class="bar">
              <title>{{ d.label }}: {{ d.value }} students</title>
            </rect>
            <text [attr.x]="x(i) + bw() / 2" [attr.y]="y(d.value) - 8" text-anchor="middle" class="value">{{ d.value }}</text>
            <text [attr.x]="x(i) + bw() / 2" [attr.y]="h - 10" text-anchor="middle" class="axis-label">Class {{ d.label }}</text>
          }
        </svg>
      </div>
    }`,
  styles: [`
    :host { display: block; min-width: 0; }
    .bar-chart { width: 100%; min-width: 0; overflow: hidden; }
    svg { width: 100%; height: 220px; display: block; }
    .grid-line { stroke: var(--color-border); stroke-width: 1; }
    .tick, .axis-label, .value { fill: var(--color-text-secondary); font-family: var(--font-sans); }
    .tick { font-size: 10px; }
    .axis-label { font-size: 10px; font-weight: 650; }
    .value { fill: var(--color-primary); font-size: 11px; font-weight: 750; }
    .bar { filter: drop-shadow(0 3px 4px rgb(36 59 100 / 10%)); transition: opacity 140ms ease; }
    .bar:hover { opacity: 0.82; }
    @media (max-width: 480px) {
      svg { height: 190px; }
      .axis-label { font-size: 9px; }
    }
  `],
})
export class BarChartComponent {
  data = input<Point[]>([]);
  label = input('Bar chart');
  unit = input('');
  color = input('var(--color-secondary)');
  readonly w = 520; readonly h = 220; readonly pad = 40;
  private max = computed(() => Math.max(1, ...this.data().map(d => d.value)));
  ticks = computed(() => { const m = this.max(); const step = Math.pow(10, Math.floor(Math.log10(m))); const s = m / step > 5 ? step * 2 : step; const out: number[] = []; for (let v = 0; v <= m * 1.001; v += s) out.push(Math.round(v)); return out; });
  bw = computed(() => Math.min(46, (this.w - this.pad - 8) / Math.max(1, this.data().length) * 0.62));
  x(i: number) { const slot = (this.w - this.pad - 8) / this.data().length; return this.pad + slot * i + (slot - this.bw()) / 2; }
  y(v: number) { const top = this.ticks()[this.ticks().length - 1] || this.max(); return 12 + (this.h - 38) * (1 - v / top); }
}

@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data().length === 0) { <p class="muted small">No data yet.</p> }
    @else {
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" role="img" [attr.aria-label]="label()">
        @for (t of [0, 25, 50, 75, 100]; track t) {
          <line [attr.x1]="pad" [attr.x2]="w - 8" [attr.y1]="y(t)" [attr.y2]="y(t)" stroke="var(--color-border)" />
          <text [attr.x]="pad - 6" [attr.y]="y(t) + 4" text-anchor="end" class="tick">{{ t }}%</text>
        }
        <polyline [attr.points]="points()" fill="none" stroke="var(--color-secondary)" stroke-width="2.5" stroke-linejoin="round" />
        @for (d of data(); track d.label; let i = $index) {
          <circle [attr.cx]="x(i)" [attr.cy]="y(d.value)" r="4" fill="var(--color-surface)" stroke="var(--color-primary)" stroke-width="2">
            <title>{{ d.label }}: {{ d.value }}%</title>
          </circle>
          <text [attr.x]="x(i)" [attr.y]="h - 8" text-anchor="middle" class="tick">{{ d.label }}</text>
        }
      </svg>
    }`,
  styles: ['svg{width:100%;height:auto;display:block} .tick{font-size:10px;fill:var(--color-text-secondary)}'],
})
export class LineChartComponent {
  data = input<Point[]>([]);
  label = input('Line chart');
  readonly w = 520; readonly h = 220; readonly pad = 40;
  x(i: number) { const n = this.data().length; return n === 1 ? this.w / 2 : this.pad + ((this.w - this.pad - 20) * i) / (n - 1); }
  y(v: number) { return 12 + (this.h - 38) * (1 - v / 100); }
  points = computed(() => this.data().map((d, i) => `${this.x(i)},${this.y(d.value)}`).join(' '));
}
