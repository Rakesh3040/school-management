import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FeedbackHostComponent } from './shared/feedback';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FeedbackHostComponent],
  template: `<router-outlet /><app-feedback-host />`,
})
export class App {}
