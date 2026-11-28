import { Injectable, inject, signal } from '@angular/core';
import { AccessService } from './access.service';

export type AuthModalMode = 'register' | 'login' | 'paid';

/** Lets any component open the shared create-profile / log-in modal. */
@Injectable({ providedIn: 'root' })
export class AuthModalService {
  private readonly accessService = inject(AccessService);
  readonly isOpen = signal(false);
  readonly mode = signal<AuthModalMode>('register');

  open(mode: AuthModalMode = 'register'): void {
    this.accessService.refreshRegistrationSettings();
    this.mode.set(mode);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
