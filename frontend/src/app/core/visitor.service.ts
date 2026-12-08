import { Injectable, signal } from '@angular/core';

const VISITOR_ID_KEY = 'tcnexus_visitor_id';
const TOKEN_KEY = 'tcnexus_token';
const EMAIL_KEY = 'tcnexus_email';
const LOCAL_PROFILE_PREVIEW_KEY = 'tcnexus_local_profile_preview';
export type MembershipTier = 'anonymous' | 'registered' | 'paid';

@Injectable({ providedIn: 'root' })
export class VisitorService {
  private readonly registered = signal<boolean>(!!localStorage.getItem(TOKEN_KEY));
  private readonly membershipTier = signal<MembershipTier>('anonymous');
  private readonly learnerId = signal<string | null>(null);
  private readonly localProfilePreview = signal<boolean>(localStorage.getItem(LOCAL_PROFILE_PREVIEW_KEY) === '1');
  private readonly onStorage = (event: StorageEvent): void => {
    if (event.key !== TOKEN_KEY && event.key !== null) return;
    this.registered.set(!!localStorage.getItem(TOKEN_KEY));
    this.email.set(localStorage.getItem(EMAIL_KEY));
    this.setLearnerId(null);
    window.dispatchEvent(new Event('tcnexus-token-changed'));
  };

  constructor() { window.addEventListener('storage', this.onStorage); }
  ngOnDestroy(): void { window.removeEventListener('storage', this.onStorage); }
  getLearnerId(): string | null { return this.learnerId(); }
  /** Only set from the authenticated API response, never from persisted email or DOM. */
  setLearnerId(id: number | null | undefined): void {
    this.learnerId.set(typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? String(id) : null);
    window.dispatchEvent(new Event('tcnexus-identity-change'));
  }
  /** Only trusted API responses may set this; a stored token alone never proves paid access. */
  setMembershipTier(tier: MembershipTier): void { this.membershipTier.set(tier); }
  /** Reads a signal internally, so list lock state updates as soon as the server confirms payment. */
  isPaidMember(): boolean { return this.membershipTier() === 'paid'; }
  /** No display name to work with (registration is email-only) — the header icon uses this letter instead of an avatar. */
  private readonly email = signal<string | null>(localStorage.getItem(EMAIL_KEY));

  getVisitorId(): string {
    let id = localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getEmail(): string | null {
    return this.email() ?? (this.localProfilePreview() ? 'member@tcnexus.local' : null);
  }

  hasLocalProfilePreview(): boolean { return this.localProfilePreview(); }
  enableLocalProfilePreview(): void { localStorage.setItem(LOCAL_PROFILE_PREVIEW_KEY, '1'); this.localProfilePreview.set(true); }

  setToken(token: string): void {
    if (this.getToken() !== token) {
      this.setLearnerId(null);
      this.setMembershipTier('anonymous');
    }
    localStorage.setItem(TOKEN_KEY, token);
    this.registered.set(true);
  }

  setEmail(email: string): void {
    localStorage.setItem(EMAIL_KEY, email);
    this.email.set(email);
  }

  /** Drops the account token but keeps the anonymous visitor id (free-view tracking). */
  logout(): void {
    this.setLearnerId(null);
    this.setMembershipTier('anonymous');
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EMAIL_KEY);
    this.registered.set(false);
    this.email.set(null);
  }

  /** Clears the browser-side session when the admin reset link is opened. */
  resetTestSession(): void {
    localStorage.removeItem(VISITOR_ID_KEY);
    this.logout();
  }

  /** Reads a signal internally, so calling this inside a computed() tracks it reactively. */
  isRegistered(): boolean {
    return this.registered() || this.localProfilePreview();
  }

  /** Uppercased first letter of the registered email, or null if not registered — drives the header's profile icon. */
  initial(): string | null {
    const email = this.email();
    return email ? email.charAt(0).toUpperCase() : null;
  }
}
