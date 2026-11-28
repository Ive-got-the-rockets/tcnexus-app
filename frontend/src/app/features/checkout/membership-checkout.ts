import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AccessService } from '../../core/access.service';
import { MembershipPeriodMonths, MembershipTierSettings, RegistrationSettings } from '../../core/models';
import { DEFAULT_REGISTRATION_SETTINGS, periodPrice } from '../../core/registration-settings';

@Component({
  selector: 'app-membership-checkout',
  imports: [RouterLink],
  templateUrl: './membership-checkout.html',
  styleUrl: './membership-checkout.scss',
})
export class MembershipCheckoutPage {
  private readonly route = inject(ActivatedRoute);
  private readonly accessService = inject(AccessService);

  protected readonly settings = signal<RegistrationSettings>(DEFAULT_REGISTRATION_SETTINGS);
  protected readonly selectedPlanName = signal('');
  protected readonly billingPeriodMonths = signal<MembershipPeriodMonths>(1);
  protected readonly visibleTiers = computed(() => this.settings().pricing.tiers.filter((tier) => tier.visible));
  protected readonly selectedPlan = computed<MembershipTierSettings | null>(() =>
    this.visibleTiers().find((tier) => tier.name.toLowerCase() === this.selectedPlanName().toLowerCase())
    ?? this.visibleTiers()[0]
    ?? null,
  );
  protected readonly billedToday = computed(() => {
    const plan = this.selectedPlan();
    const period = this.billingPeriodMonths();
    return plan ? periodPrice(plan.monthly_price, period, period === 1 ? 0 : this.settings().pricing.period_discounts[period]) : 0;
  });
  protected readonly billingLabel = computed(() => {
    const period = this.billingPeriodMonths();
    return period === 1 ? 'Monthly billing' : `Billed every ${period} months`;
  });
  protected readonly selectedPeriodDiscount = computed(() => {
    const period = this.billingPeriodMonths();
    return period === 1 ? 0 : this.settings().pricing.period_discounts[period];
  });

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.selectedPlanName.set(params.get('plan') ?? '');
      const requested = params.get('billing');
      const period = requested === 'annual' ? 12 : requested === 'monthly' ? 1 : Number(requested);
      this.billingPeriodMonths.set(([1, 3, 6, 9, 12] as number[]).includes(period) ? period as MembershipPeriodMonths : 1);
      this.syncSelectedPlanName();
    });
    this.accessService.registrationSettings$.subscribe((settings) => {
      this.settings.set(settings);
      this.syncSelectedPlanName();
    });
  }

  private syncSelectedPlanName(): void {
    const fallback = this.visibleTiers()[0];
    if (!fallback) return;
    const requestedPlan = this.selectedPlanName().trim().toLowerCase();
    const matchedPlan = this.visibleTiers().find((tier) => tier.name.toLowerCase() === requestedPlan);
    this.selectedPlanName.set((matchedPlan ?? fallback).name);
  }
}
