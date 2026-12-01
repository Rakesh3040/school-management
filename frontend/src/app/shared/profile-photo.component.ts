import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ApiService } from '../core/api.service';

@Component({
  selector: 'app-profile-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="photo" [style.width.px]="diameter()" [style.height.px]="diameter()" [title]="name()">
      @if (previewUrl()) {
        <img [src]="previewUrl()" [alt]="name()" />
      } @else if (loadedUrl()) {
        <img [src]="loadedUrl()" [alt]="name()" />
      } @else {
        <span aria-hidden="true">{{ initials() }}</span>
      }
    </span>`,
  styles: [`
    :host { display: inline-flex; flex: 0 0 auto; vertical-align: middle; }
    .photo { display: inline-grid; place-items: center; overflow: hidden; border-radius: 50%; background: var(--color-primary-light); color: var(--color-primary); font-size: .82rem; font-weight: 700; }
    img { width: 100%; height: 100%; object-fit: cover; }
  `],
})
export class ProfilePhotoComponent {
  private readonly api = inject(ApiService);
  readonly resourcePath = input.required<string>();
  readonly recordId = input<number | null>(null);
  readonly hasPhoto = input(false);
  readonly name = input('');
  readonly previewUrl = input<string | null>(null);
  readonly diameter = input(36);
  readonly loadedUrl = signal<string | null>(null);
  readonly initials = computed(() => this.name().trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part.charAt(0).toUpperCase()).join('') || '?');

  constructor() {
    effect(onCleanup => {
      this.loadedUrl.set(null);
      const id = this.recordId();
      if (!id || !this.hasPhoto() || this.previewUrl()) return;

      let objectUrl: string | null = null;
      const request = this.api.blob(`${this.resourcePath()}/${id}/photo`).subscribe({
        next: blob => {
          objectUrl = URL.createObjectURL(blob);
          this.loadedUrl.set(objectUrl);
        },
        error: () => this.loadedUrl.set(null),
      });
      onCleanup(() => {
        request.unsubscribe();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      });
    });
  }
}
