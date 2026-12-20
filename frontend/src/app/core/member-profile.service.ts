import { Injectable, computed, signal } from '@angular/core';

import { PROFILE_PLACEHOLDER_URLS, profilePlaceholderUrl } from './profile-placeholders';
import { VisitorService } from './visitor.service';

interface MemberProfilePreference {
  selectedAvatar: string | null;
  uploadedAvatar: string | null;
}

const EMPTY_PREFERENCE: MemberProfilePreference = { selectedAvatar: null, uploadedAvatar: null };

@Injectable({ providedIn: 'root' })
export class MemberProfileService {
  private readonly preference;
  readonly avatars = PROFILE_PLACEHOLDER_URLS;
  readonly avatarUrl = computed(() => {
    const saved = this.preference();
    return saved.uploadedAvatar || saved.selectedAvatar || profilePlaceholderUrl(this.memberKey());
  });

  constructor(private readonly visitor: VisitorService) {
    this.preference = signal<MemberProfilePreference>(this.readPreference());
    window.addEventListener('tcnexus-identity-change', () => this.preference.set(this.readPreference()));
  }

  chooseAvatar(url: string): void {
    if (!PROFILE_PLACEHOLDER_URLS.includes(url)) return;
    this.save({ selectedAvatar: url, uploadedAvatar: null });
  }

  setUploadedAvatar(dataUrl: string): void {
    if (!dataUrl.startsWith('data:image/')) return;
    this.save({ selectedAvatar: null, uploadedAvatar: dataUrl });
  }

  private memberKey(): string {
    const email = this.visitor.getEmail();
    return email ? `email_${email.trim().toLowerCase()}` : this.visitor.getLearnerId() ?? this.visitor.getVisitorId();
  }

  private storageKey(): string {
    return `tcnexus_member_profile_${this.memberKey()}`;
  }

  private readPreference(): MemberProfilePreference {
    try {
      const parsed = JSON.parse(localStorage.getItem(this.storageKey()) ?? '{}') as Partial<MemberProfilePreference>;
      return {
        selectedAvatar: PROFILE_PLACEHOLDER_URLS.includes(parsed.selectedAvatar ?? '') ? parsed.selectedAvatar ?? null : null,
        uploadedAvatar: typeof parsed.uploadedAvatar === 'string' && parsed.uploadedAvatar.startsWith('data:image/') ? parsed.uploadedAvatar : null,
      };
    } catch {
      return EMPTY_PREFERENCE;
    }
  }

  private save(preference: MemberProfilePreference): void {
    this.preference.set(preference);
    localStorage.setItem(this.storageKey(), JSON.stringify(preference));
  }
}
