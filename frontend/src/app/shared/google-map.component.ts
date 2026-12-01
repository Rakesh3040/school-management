import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Component({
  selector: 'app-google-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url()) {
      <iframe [src]="url()" [title]="title()" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
        allowfullscreen></iframe>
    } @else {
      <p class="map-message">{{ apiKey() ? 'Location is not available.' : 'Google Maps is not configured. Set GOOGLE_MAPS_API_KEY on the backend.' }}</p>
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    iframe { display: block; width: 100%; min-height: 220px; border: 0; border-radius: var(--radius-md); }
    .map-message { display: grid; min-height: 120px; place-items: center; padding: 14px; border: 1px dashed var(--color-border); border-radius: var(--radius-md); color: var(--color-text-secondary); text-align: center; }
  `],
})
export class GoogleMapComponent {
  latitude = input<number | string | null>(null);
  longitude = input<number | string | null>(null);
  apiKey = input('');
  title = input('Attendance location map');
  private readonly sanitizer = inject(DomSanitizer);
  readonly url = computed<SafeResourceUrl | null>(() => {
    const lat = Number(this.latitude());
    const lng = Number(this.longitude());
    const key = this.apiKey().trim();
    if (!key || !Number.isFinite(lat) || !Number.isFinite(lng)
        || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    const url = `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${lat},${lng}&zoom=16&maptype=roadmap`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });
}
