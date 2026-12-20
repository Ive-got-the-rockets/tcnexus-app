import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthModalService } from '../../core/auth-modal.service';
import { AccessService } from '../../core/access.service';
import { CoursesService } from '../../core/courses.service';
import { MemberProfileService } from '../../core/member-profile.service';
import { Lesson } from '../../core/models';
import { VisitorService } from '../../core/visitor.service';
import { WatchProgressService } from '../../core/watch-progress.service';

@Component({ selector: 'app-profile', imports: [RouterLink], templateUrl: './profile.html', styleUrl: './profile.scss' })
export class ProfilePage {
  protected readonly visitor = inject(VisitorService);
  private readonly router = inject(Router);
  private readonly authModal = inject(AuthModalService);
  private readonly courses = inject(CoursesService);
  private readonly access = inject(AccessService);
  protected readonly memberProfile = inject(MemberProfileService);
  private readonly watchProgress = inject(WatchProgressService);
  protected readonly pauseConfirmationOpen = signal(false);
  protected readonly pauseRequested = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly avatarPickerOpen = signal(false);
  protected readonly changePasswordOpen = signal(false);
  protected readonly passwordVisible = signal(false);
  protected readonly passwordSubmitting = signal(false);
  protected readonly passwordSuccess = signal(false);
  protected readonly passwordError = signal<string | null>(null);
  protected readonly passwordStrength = signal(0);
  protected readonly passwordCopied = signal(false);
  protected readonly passwordStatus = signal<'idle' | 'updating' | 'updated' | 'sending' | 'sent'>('idle');
  protected readonly cropOpen = signal(false);
  protected readonly cropImage = signal<string | null>(null);
  protected readonly cropScale = signal(1);
  protected readonly cropOffsetX = signal(0);
  protected readonly cropOffsetY = signal(0);
  private cropSource: HTMLImageElement | null = null;
  private cropDragStart: { x: number; y: number; offsetX: number; offsetY: number } | null = null;
  private cropDragFrame: number | null = null;
  private pendingCropOffset: { x: number; y: number } | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly passwordInput = viewChild<ElementRef<HTMLInputElement>>('passwordInput');
  private readonly cropStage = viewChild<ElementRef<HTMLElement>>('cropStage');
  private readonly cropCanvas = viewChild<ElementRef<HTMLCanvasElement>>('cropCanvas');
  private readonly cropGuide = viewChild<ElementRef<HTMLElement>>('cropGuide');
  private readonly lessonsById = signal<Record<number, Lesson>>({});
  protected readonly displayName = computed(() => (this.visitor.getEmail()?.split('@')[0] || 'Member').replace(/[._-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()));
  protected readonly history = computed(() => this.watchProgress.history().map(entry => ({ ...entry, lesson: this.lessonsById()[entry.lessonId] })));
  protected readonly recentlyWatched = computed(() => this.history().slice(0, 3));
  constructor() {
    if (!this.visitor.isRegistered()) {
      void this.router.navigate(['/']);
      this.authModal.open('login');
    }
    effect(() => {
      const knownLessons = this.lessonsById();
      for (const entry of this.watchProgress.history()) {
        if (knownLessons[entry.lessonId]) continue;
        this.courses.getLesson(entry.lessonId).subscribe({
          next: lesson => this.lessonsById.update(lessons => ({ ...lessons, [lesson.id]: lesson })),
          error: () => undefined,
        });
      }
    });
    if (this.visitor.isRegistered()) this.loadPersistedAvatar();
  }
  protected requestPause(): void { this.pauseConfirmationOpen.set(true); }
  protected cancelPause(): void { this.pauseConfirmationOpen.set(false); }
  protected confirmPause(): void { this.pauseConfirmationOpen.set(false); this.pauseRequested.set(true); }
  protected openAvatarPicker(): void { this.uploadError.set(null); this.avatarPickerOpen.set(true); }
  protected closeAvatarPicker(): void { this.avatarPickerOpen.set(false); }
  protected openChangePassword(): void { this.passwordError.set(null); this.passwordSuccess.set(false); this.passwordStrength.set(0); this.passwordVisible.set(false); this.changePasswordOpen.set(true); }
  protected closeChangePassword(): void { if (this.passwordSubmitting()) return; this.changePasswordOpen.set(false); }
  protected chooseAvatar(url: string): void { this.memberProfile.chooseAvatar(url); this.closeAvatarPicker(); }
  protected onPhotoSelected(event: Event): void { const file = (event.target as HTMLInputElement).files?.[0]; this.uploadError.set(null); if (!file) return; if (!file.type.startsWith('image/')) { this.uploadError.set('Choose an image file.'); return; } if (file.size > 2 * 1024 * 1024) { this.uploadError.set('Choose an image under 2 MB.'); return; } const reader = new FileReader(); reader.onload = () => { const image = new Image(); image.onload = () => { this.cropSource = image; this.cropImage.set(String(reader.result)); this.cropScale.set(1); this.cropOffsetX.set(0); this.cropOffsetY.set(0); this.cropOpen.set(true); requestAnimationFrame(() => this.drawCropPreview()); }; image.src = String(reader.result); }; reader.readAsDataURL(file); }
  protected closeCrop(): void { this.cropOpen.set(false); this.cropImage.set(null); this.cropSource = null; }
  protected startCropDrag(event: PointerEvent): void { event.preventDefault(); (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); this.cropDragStart = { x: event.clientX, y: event.clientY, offsetX: this.cropOffsetX(), offsetY: this.cropOffsetY() }; }
  @HostListener('window:pointermove', ['$event'])
  protected moveCropDrag(event: PointerEvent): void { if (!this.cropDragStart) return; this.pendingCropOffset = { x: this.cropDragStart.offsetX + event.clientX - this.cropDragStart.x, y: this.cropDragStart.offsetY + event.clientY - this.cropDragStart.y }; if (this.cropDragFrame !== null) return; this.cropDragFrame = requestAnimationFrame(() => { const offset = this.pendingCropOffset; if (offset) { this.cropOffsetX.set(offset.x); this.cropOffsetY.set(offset.y); this.drawCropPreview(); } this.cropDragFrame = null; }); }
  @HostListener('window:pointerup')
  protected stopCropDrag(): void { this.cropDragStart = null; }
  protected zoomCrop(event: WheelEvent): void { event.preventDefault(); this.cropScale.set(Math.max(1, Math.min(3, this.cropScale() + (event.deltaY < 0 ? .1 : -.1)))); this.drawCropPreview(); }
  protected applyCrop(): void { const preview = this.cropCanvas()?.nativeElement; const stage = this.cropStage()?.nativeElement; const guide = this.cropGuide()?.nativeElement; if (!preview || !stage || !guide) return; const stageBounds = stage.getBoundingClientRect(); const guideBounds = guide.getBoundingClientRect(); const sourceScaleX = preview.width / stageBounds.width; const sourceScaleY = preview.height / stageBounds.height; const output = document.createElement('canvas'); output.width = output.height = 512; const context = output.getContext('2d'); if (!context) return; context.drawImage(preview, (guideBounds.left - stageBounds.left) * sourceScaleX, (guideBounds.top - stageBounds.top) * sourceScaleY, guideBounds.width * sourceScaleX, guideBounds.height * sourceScaleY, 0, 0, 512, 512); const avatar = output.toDataURL('image/jpeg', .92); this.memberProfile.setUploadedAvatar(avatar); this.access.saveProfileAvatar(avatar).subscribe({ next: () => { this.closeCrop(); this.closeAvatarPicker(); }, error: () => this.uploadError.set('We could not save your photo. Please try again.') }); }
  private drawCropPreview(): void { const image = this.cropSource; const stage = this.cropStage()?.nativeElement; const canvas = this.cropCanvas()?.nativeElement; if (!image || !stage || !canvas) return; const width = Math.round(stage.clientWidth); const height = Math.round(stage.clientHeight); if (!width || !height) return; canvas.width = width; canvas.height = height; const context = canvas.getContext('2d'); if (!context) return; context.fillStyle = '#0b0d0c'; context.fillRect(0, 0, width, height); const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight) * this.cropScale(); const drawWidth = image.naturalWidth * scale; const drawHeight = image.naturalHeight * scale; context.drawImage(image, width / 2 - drawWidth / 2 + this.cropOffsetX(), height / 2 - drawHeight / 2 + this.cropOffsetY(), drawWidth, drawHeight); }
  protected updatePasswordStrength(value: string): void { const score = [value.length >= 12, value.length >= 16, /[a-z]/.test(value) && /[A-Z]/.test(value), /\d/.test(value) && /[^A-Za-z0-9]/.test(value)].filter(Boolean).length; this.passwordStrength.set(score); }
  protected autoGeneratePassword(): void { const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*'; const values = crypto.getRandomValues(new Uint32Array(20)); const password = Array.from(values, value => characters[value % characters.length]).join(''); const input = this.passwordInput()?.nativeElement; if (!input) return; input.value = password; this.passwordVisible.set(true); this.updatePasswordStrength(password); input.focus(); }
  protected copyPassword(): void { const password = this.passwordInput()?.nativeElement.value ?? ''; if (!password) return; void navigator.clipboard.writeText(password).then(() => { this.passwordCopied.set(true); if (this.copyTimer) clearTimeout(this.copyTimer); this.copyTimer = setTimeout(() => this.passwordCopied.set(false), 1800); }); }
  protected submitPasswordChange(event: Event): void { event.preventDefault(); const password = this.passwordInput()?.nativeElement.value ?? ''; this.updatePasswordStrength(password); if (this.passwordStrength() < 3) { this.passwordError.set('Use at least 12 characters and a mix of letters, numbers, or symbols.'); return; } this.passwordSubmitting.set(true); this.passwordError.set(null); this.passwordStatus.set('updating'); this.access.changeProfilePassword(password).subscribe({ next: ({ email_sent }) => { this.passwordStatus.set('updated'); setTimeout(() => { this.passwordStatus.set('sending'); setTimeout(() => { if (!email_sent) { this.passwordSubmitting.set(false); this.passwordStatus.set('idle'); this.passwordError.set('Your password was updated, but we could not send the confirmation email.'); return; } this.passwordStatus.set('sent'); this.passwordSubmitting.set(false); this.passwordSuccess.set(true); }, 650); }, 650); }, error: (error: HttpErrorResponse) => { this.passwordSubmitting.set(false); this.passwordStatus.set('idle'); this.passwordError.set(error.status === 401 ? 'Your session has expired. Please sign in again.' : 'We could not update your password. Please try again.'); } }); }
  private loadPersistedAvatar(): void { this.access.profileAvatar().subscribe({ next: ({ avatar }) => { if (avatar) this.memberProfile.setUploadedAvatar(avatar); }, error: () => {} }); }
  protected progressPercent(currentTime: number, duration: number): number { return duration ? Math.round((currentTime / duration) * 100) : 0; }
  protected timeLabel(seconds: number): string { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
  protected watchedLabel(timestamp?: number): string { return timestamp ? new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently watched'; }
  protected lessonTitle(lessonId: number, lesson?: Lesson): string { return lesson?.title || `Lesson ${lessonId}`; }
  protected lessonImage(lesson?: Lesson): string | null { return lesson?.thumbnail || null; }
}
