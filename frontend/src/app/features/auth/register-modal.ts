import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, computed, inject, isDevMode, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { normalizePopupEditor, PopupEditorSettings } from '../../core/popup-editor-settings';

import { AccessService } from '../../core/access.service';
import { AuthModalService } from '../../core/auth-modal.service';
import { VisitorService } from '../../core/visitor.service';
import { TradeCheetahAuthService } from '../../core/tradecheetah-auth';
import { DEFAULT_REGISTRATION_SETTINGS, periodPrice } from '../../core/registration-settings';
import { MembershipPeriodMonths, MembershipTierSettings, RegistrationSettings } from '../../core/models';

type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error';

@Component({
  selector: 'app-register-modal',
  templateUrl: './register-modal.html',
  styleUrl: './register-modal.scss'
})
export class RegisterModal {
  protected readonly previewEpisodes = (() => {
    const count = isDevMode() ? Number(new URLSearchParams(window.location.search).get('episodes') ?? 15) : 15;
    return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 15;
  })();
  protected readonly authModal = inject(AuthModalService);
  protected readonly visitor = inject(VisitorService);
  protected readonly tradeCheetahAuth = inject(TradeCheetahAuthService);
  private readonly accessService = inject(AccessService);
  private readonly router = inject(Router);

  protected readonly settings = signal<RegistrationSettings>(DEFAULT_REGISTRATION_SETTINGS);
  protected readonly editor = computed(() => normalizePopupEditor(this.settings().editor));
  protected copy(key: keyof PopupEditorSettings): string {
    const data = this.editor();
    return String(data[key]).replace(/\{(episodes|annual|monthly|membership|store)\}/g, (_, token: keyof PopupEditorSettings) => String(data[token]));
  }
  protected savingsParts(): { text: string; discount: boolean }[] {
    return this.copy('savings').split(/(\d+%)/g).map(text => ({ text, discount: /^\d+%$/.test(text) }));
  }
  protected readonly popupStyles = computed(() => {
    const data = this.editor();
    return {
      '--popup-image': `url(${JSON.stringify(data.image)})`,
      '--popup-fit': data.fit,
      '--popup-width': `${data.width}px`,
      '--popup-overlay': String(data.firstOpacity / 100),
      '--popup-offer-overlay': String(data.offerOpacity / 100),
      '--popup-coverage': `${data.coverage}%`,
      '--popup-text': data.textColor,
      '--popup-cyan': data.cyan,
      '--popup-shine': data.shine,
      '--popup-shimmer': data.shimmer ? 'running' : 'paused',
      '--popup-body-size': `${data.bodySize}px`,
      '--popup-discount-size': `${data.discountSize}px`,
      '--popup-footer-size': `${data.footerSize}px`,
    };
  });

  protected readonly status = signal<SubmitStatus>('idle');
  protected readonly membershipRevealed = signal(false);
  protected readonly oneMoreThing = signal(false);
  protected readonly passwordRecovery = signal(false);
  protected readonly recoveryFlow = signal<string | null>(sessionStorage.getItem('tcnexus-password-recovery-flow'));
  protected readonly recoveryEmail = signal(sessionStorage.getItem('tcnexus-password-recovery-email') ?? '');
  protected readonly recoveryVerified = signal(false);
  private membershipTimers: ReturnType<typeof setTimeout>[] = [];
  private recoveryPollTimer: ReturnType<typeof setInterval> | null = null;
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly annualBilling = signal(false);
  protected readonly billingPeriodMonths = signal<MembershipPeriodMonths>(1);
  protected readonly priceVersion = signal(0);
  private successCloseTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly passwordInput = viewChild<ElementRef<HTMLInputElement>>('passwordInput');

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.clearMembershipTimers(); this.stopRecoveryPolling(); });
    this.accessService.registrationSettings$.subscribe((settings) => this.settings.set(settings));
    if (this.recoveryFlow()) this.startRecoveryPolling();
  }

  protected close(): void {
    this.clearMembershipTimers();
    this.oneMoreThing.set(false);
    if (this.successCloseTimer) {
      clearTimeout(this.successCloseTimer);
      this.successCloseTimer = null;
    }
    this.authModal.close();
    this.passwordRecovery.set(false);
    this.membershipRevealed.set(false);
    this.annualBilling.set(false);
    this.billingPeriodMonths.set(1);
    this.priceVersion.update((version) => version + 1);
    // Reset so reopening later starts fresh instead of showing stale success/error state.
    this.status.set('idle');
    this.errorMessage.set(null);
  }
  protected async signInWithTradeCheetah(): Promise<void> {
    this.errorMessage.set(null);
    try { await this.tradeCheetahAuth.start(); }
    catch { this.errorMessage.set('Unable to start TradeCheetah sign-in. Please try again.'); }
  }

  protected openRegister(): void {
    this.status.set('idle');
    this.errorMessage.set(null);
    this.authModal.open('register');
  }

  protected openPasswordRecovery(): void {
    this.clearRecoveryFlow();
    this.passwordRecovery.set(true);
    this.status.set('idle');
    this.errorMessage.set(null);
  }

  protected setBilling(annual: boolean): void {
    if (this.annualBilling() === annual && this.billingPeriodMonths() === (annual ? 12 : 1)) return;
    this.annualBilling.set(annual);
    this.billingPeriodMonths.set(annual ? 12 : 1);
    this.priceVersion.update((version) => version + 1);
  }

  protected setBillingPeriod(months: MembershipPeriodMonths): void {
    if (months === 1 || months === 12) {
      this.setBilling(months === 12);
      return;
    }
    const periodMonths = months;
    if (!this.annualBilling() && this.billingPeriodMonths() === periodMonths) return;
    this.annualBilling.set(false);
    this.billingPeriodMonths.set(periodMonths);
    this.priceVersion.update((version) => version + 1);
  }

  protected tierPrice(monthly: number): number {
    const period = this.billingPeriodMonths();
    return periodPrice(monthly, period, period === 1 ? 0 : this.settings().pricing.period_discounts[period]);
  }

  protected billingIntervalLabel(): string {
    const period = this.billingPeriodMonths();
    return period === 1 ? 'month' : `${period} months`;
  }

  protected selectedPeriodDiscount(): number {
    const period = this.billingPeriodMonths();
    return period === 1 ? 0 : this.settings().pricing.period_discounts[period];
  }

  protected monthlyYearTotal(monthly: number): number {
    return Math.max(0, monthly) * 12;
  }

  protected annualYearTotal(monthly: number): number {
    return periodPrice(monthly, 12, this.settings().pricing.save_percent);
  }

  protected priceDigits(monthly: number): string[] {
    return Array.from(String(this.tierPrice(monthly)));
  }

  protected openCheckout(tier: MembershipTierSettings): void {
    const billing = String(this.billingPeriodMonths());
    this.close();
    void this.router.navigate(['/checkout'], {
      queryParams: { plan: tier.name.toLowerCase(), billing },
    });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const email = this.emailInput()?.nativeElement.value.trim();
    if (!email) return;

    this.status.set('submitting');
    this.errorMessage.set(null);

    this.accessService.register(email).subscribe({
      next: () => {
        this.status.set('success');
        this.scheduleSuccessClose();
      },
      error: (err: HttpErrorResponse) => {
        this.status.set('error');
        this.errorMessage.set(err.status === 409 ? 'This email is already registered. Use Log In instead.' : 'Something went wrong — try again.');
      }
    });
  }

  protected revealMembership(event: Event): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    if (!form.reportValidity()) return;
    if (this.status() === 'submitting' || this.status() === 'success') return;
    const email = this.emailInput()?.nativeElement.value.trim();
    if (!email) return;
    this.status.set('submitting');
    this.errorMessage.set(null);
    this.accessService.register(email).subscribe({
      next: () => {
        this.status.set('success');
        const { successMs, transitionMs } = this.editor();
        this.membershipTimers.push(setTimeout(() => this.oneMoreThing.set(true), successMs));
        this.membershipTimers.push(setTimeout(() => this.membershipRevealed.set(true), successMs + transitionMs));
      },
      error: (err: HttpErrorResponse) => {
        this.status.set('error');
        this.errorMessage.set(err.status === 409 ? 'This email is already registered. Use Log In instead.' : 'Something went wrong — try again.');
      }
    });
  }

  private clearMembershipTimers(): void {
    this.membershipTimers.forEach(clearTimeout);
    this.membershipTimers = [];
  }

  protected submitLogin(event: Event): void {
    event.preventDefault();
    if (this.passwordRecovery()) {
      this.submitPasswordReset();
      return;
    }
    if (this.recoveryFlow()) {
      this.completePasswordlessLogin();
      return;
    }
    const email = this.emailInput()?.nativeElement.value.trim();
    const password = this.passwordInput()?.nativeElement.value ?? '';
    if (!email || !password) return;

    this.status.set('submitting');
    this.errorMessage.set(null);

    this.accessService.login(email, password).subscribe({
      next: () => {
        this.status.set('success');
        // The shared success state displays the password-security reminder.
        // Keep it visible long enough to read for every successful login,
        // not only the passwordless recovery route.
        this.scheduleSuccessClose(6000);
      },
      error: (err: HttpErrorResponse) => {
        this.status.set('error');
        this.errorMessage.set(err.status === 401 ? 'Email or password is incorrect.' : 'Something went wrong — try again.');
      }
    });
  }

  protected submitPasswordReset(): void {
    const email = this.emailInput()?.nativeElement.value.trim();
    if (!email || this.status() === 'submitting' || this.status() === 'success') return;
    this.status.set('submitting');
    this.errorMessage.set(null);
    this.accessService.requestPasswordReset(email).subscribe({
      next: (result) => {
        this.recoveryFlow.set(result.recovery_id);
        this.recoveryEmail.set(email);
        this.recoveryVerified.set(false);
        sessionStorage.setItem('tcnexus-password-recovery-flow', result.recovery_id);
        sessionStorage.setItem('tcnexus-password-recovery-email', email);
        this.passwordRecovery.set(false);
        this.status.set('idle');
        this.startRecoveryPolling();
      },
      error: (err: HttpErrorResponse) => {
        this.status.set('error');
        this.errorMessage.set(err.status === 404 ? 'Email does not exist. try again.' : 'Something went wrong — try again.');
      }
    });
  }

  protected resendPasswordReset(): void {
    this.passwordRecovery.set(true);
    this.clearRecoveryFlow();
    this.status.set('idle');
  }

  private startRecoveryPolling(): void {
    this.stopRecoveryPolling();
    const check = () => {
      const flow = this.recoveryFlow();
      if (!flow || this.recoveryVerified()) return;
      this.accessService.passwordResetStatus(flow).subscribe({
        next: ({ status }) => {
          if (status === 'verified') { this.recoveryVerified.set(true); this.stopRecoveryPolling(); }
          if (status === 'expired') { this.clearRecoveryFlow(); this.errorMessage.set('That recovery link expired. Please request a new one.'); }
        },
        error: () => {},
      });
    };
    check();
    this.recoveryPollTimer = setInterval(check, 2000);
  }

  private stopRecoveryPolling(): void {
    if (this.recoveryPollTimer) clearInterval(this.recoveryPollTimer);
    this.recoveryPollTimer = null;
  }

  private clearRecoveryFlow(): void {
    this.stopRecoveryPolling();
    this.recoveryFlow.set(null);
    this.recoveryEmail.set('');
    this.recoveryVerified.set(false);
    sessionStorage.removeItem('tcnexus-password-recovery-flow');
    sessionStorage.removeItem('tcnexus-password-recovery-email');
  }

  private completePasswordlessLogin(): void {
    const flow = this.recoveryFlow();
    if (!flow || !this.recoveryVerified() || this.status() === 'submitting') return;
    this.status.set('submitting');
    this.accessService.passwordlessResetLogin(flow).subscribe({
      next: () => { this.clearRecoveryFlow(); this.status.set('success'); this.scheduleSuccessClose(6000); },
      error: () => { this.status.set('error'); this.errorMessage.set('That recovery session is no longer available. Please request a new link.'); },
    });
  }

  private scheduleSuccessClose(delay = 1200): void {
    if (this.successCloseTimer) clearTimeout(this.successCloseTimer);
    this.successCloseTimer = setTimeout(() => this.close(), delay);
  }
}
