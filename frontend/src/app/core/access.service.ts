import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Observable, Subject, catchError, map, of, shareReplay, startWith, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { AccessCheckResult, RegisterResult, RegistrationSettings } from './models';
import { DEFAULT_REGISTRATION_SETTINGS, normalizeRegistrationSettings } from './registration-settings';
import { VisitorService } from './visitor.service';

@Injectable({ providedIn: 'root' })
export class AccessService {
  private readonly baseUrl = environment.apiBaseUrl;
  private readonly registrationSettingsRefresh$ = new Subject<void>();
  readonly registrationSettings$: Observable<RegistrationSettings>;

  constructor(
    private http: HttpClient,
    private visitor: VisitorService
  ) {
    const onTokenChanged = () => {
      if (this.visitor.isRegistered()) this.validateSession().subscribe({ error: () => {} });
    };
    window.addEventListener('tcnexus-token-changed', onTokenChanged);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('tcnexus-token-changed', onTokenChanged));
    this.registrationSettings$ = this.registrationSettingsRefresh$.pipe(
      startWith(undefined),
      switchMap(() => this.http.get<RegistrationSettings>(`${this.baseUrl}/registration-settings`).pipe(
        map((settings) => normalizeRegistrationSettings(settings)),
        // Settings are public configuration; a failed request should never make auth unusable.
        catchError(() => of(DEFAULT_REGISTRATION_SETTINGS)),
      )),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }

  /** Fetch the latest public popup configuration when a modal is opened. */
  refreshRegistrationSettings(): void {
    this.registrationSettingsRefresh$.next();
  }

  checkAccess(lessonId: number): Observable<AccessCheckResult> {
    const token = this.visitor.getToken();
    return this.http.post<AccessCheckResult>(`${this.baseUrl}/access/check`, { lesson_id: lessonId }).pipe(
      tap((access) => {
        if (this.visitor.getToken() !== token) return;
        // A WordPress user may have been deleted while the browser still has
        // its old token. The API reports the actual viewer tier so this stale
        // local registration state is removed automatically.
        if (this.visitor.isRegistered() && (access.viewer_tier === 'anonymous' || access.reason === 'requires_registration')) {
          this.visitor.logout();
        } else {
          if (access.viewer_tier) this.visitor.setMembershipTier(access.viewer_tier);
          if ('user_id' in access) this.visitor.setLearnerId(access.user_id);
        }
      }),
      catchError((error) => {
        if (this.visitor.getToken() === token && (error.status === 401 || error.status === 403)) {
          this.visitor.logout();
        }
        return throwError(() => error);
      }),
    );
  }

  validateSession(): Observable<{ viewer_tier: 'anonymous' | 'registered' | 'paid'; user_id?: number | null }> {
    const token = this.visitor.getToken();
    return this.http.get<{ viewer_tier: 'anonymous' | 'registered' | 'paid'; user_id?: number | null }>(`${this.baseUrl}/session`).pipe(
      tap((session) => {
        if (this.visitor.getToken() !== token) return;
        if (!session || !['anonymous', 'registered', 'paid'].includes(session.viewer_tier)) throw new Error('Invalid Nexus session response');
        if (this.visitor.isRegistered() && session.viewer_tier === 'anonymous') {
          this.visitor.logout();
        } else {
          this.visitor.setMembershipTier(session.viewer_tier);
          this.visitor.setLearnerId(session.user_id);
        }
      }),
      catchError((error) => {
        // A security layer may return an HTML verification page with HTTP
        // 200. Angular reports that as a JSON parse error (also status 200),
        // so checking only 401/403 leaves a deleted account's token active.
        // Session validation must fail closed for every response that cannot
        // be confirmed as a valid JSON session.
        if (this.visitor.getToken() === token) this.visitor.logout();
        return throwError(() => error);
      }),
    );
  }

  register(email: string): Observable<RegisterResult> {
    return this.http.post<RegisterResult>(`${this.baseUrl}/register`, { email }).pipe(
      tap((result) => {
        if (result.success) {
          this.visitor.setToken(result.token);
          this.visitor.setMembershipTier('registered');
          this.visitor.setEmail(email);
          this.visitor.setLearnerId(result.user_id);
        }
      })
    );
  }

  login(email: string, password: string): Observable<RegisterResult> {
    return this.http.post<RegisterResult>(`${this.baseUrl}/login`, { email, password }).pipe(
      tap((result) => {
        if (result.success) {
          this.visitor.setToken(result.token);
          this.visitor.setMembershipTier('registered');
          this.visitor.setEmail(email);
          this.visitor.setLearnerId(result.user_id);
        }
      })
    );
  }

  requestPasswordReset(email: string): Observable<{ success: true; recovery_id: string }> {
    return this.http.post<{ success: true; recovery_id: string }>(`${this.baseUrl}/password-reset`, { email });
  }

  passwordResetStatus(recoveryId: string): Observable<{ status: 'awaiting' | 'verified' | 'expired' }> {
    return this.http.post<{ status: 'awaiting' | 'verified' | 'expired' }>(`${this.baseUrl}/password-reset-status`, { recovery_id: recoveryId });
  }

  passwordlessResetLogin(recoveryId: string): Observable<RegisterResult> {
    return this.http.post<RegisterResult>(`${this.baseUrl}/password-reset-login`, { recovery_id: recoveryId }).pipe(
      tap((result) => {
        if (!result.success) return;
        this.visitor.setToken(result.token);
        this.visitor.setMembershipTier('registered');
        this.visitor.setLearnerId(result.user_id);
      })
    );
  }

  changeProfilePassword(password: string): Observable<{ success: true; email_sent: boolean }> {
    return this.http.post<{ success: true; email_sent: boolean }>(`${this.baseUrl}/profile/change-password`, { password });
  }

  profileAvatar(): Observable<{ avatar: string | null }> {
    return this.http.get<{ avatar: string | null }>(`${this.baseUrl}/profile/avatar`);
  }

  saveProfileAvatar(avatar: string): Observable<{ success: true }> {
    return this.http.post<{ success: true }>(`${this.baseUrl}/profile/avatar`, { avatar });
  }
}
