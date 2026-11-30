import { ApiService } from '../../core/api.service';

/** Files are protected by the API, so they are fetched with the auth header and saved from a blob. */
export function downloadFile(api: ApiService, url: string, name = 'attachment') {
  api.blob(url.replace(/^\/api\/v1/, '')).subscribe(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}
