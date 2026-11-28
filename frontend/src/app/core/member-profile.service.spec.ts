// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { PROFILE_PLACEHOLDER_URLS, profilePlaceholderUrl } from './profile-placeholders';
import { MemberProfileService } from './member-profile.service';
import { VisitorService } from './visitor.service';

describe('MemberProfileService', () => {
  let visitor: VisitorService;

  beforeEach(() => {
    localStorage.clear();
    visitor = new VisitorService();
    visitor.setToken('member-token');
    visitor.setLearnerId(7);
  });

  it('uses a stable generated avatar until a member selects one', () => {
    const service = new MemberProfileService(visitor);
    expect(service.avatarUrl()).toBe(profilePlaceholderUrl('7'));
    service.chooseAvatar(PROFILE_PLACEHOLDER_URLS[3]);
    expect(service.avatarUrl()).toBe(PROFILE_PLACEHOLDER_URLS[3]);
  });

  it('uses an uploaded image and rejects a non-image data URL', () => {
    const service = new MemberProfileService(visitor);
    service.setUploadedAvatar('data:image/png;base64,test');
    expect(service.avatarUrl()).toBe('data:image/png;base64,test');
    service.setUploadedAvatar('data:text/plain;base64,test');
    expect(service.avatarUrl()).toBe('data:image/png;base64,test');
  });
});
