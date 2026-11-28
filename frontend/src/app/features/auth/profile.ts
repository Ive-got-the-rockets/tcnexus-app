import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthModalService } from '../../core/auth-modal.service';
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
  protected readonly memberProfile = inject(MemberProfileService);
  private readonly watchProgress = inject(WatchProgressService);
  protected readonly pauseConfirmationOpen = signal(false);
  protected readonly pauseRequested = signal(false);
  protected readonly uploadError = signal<string | null>(null);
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
  }
  protected requestPause(): void { this.pauseConfirmationOpen.set(true); }
  protected cancelPause(): void { this.pauseConfirmationOpen.set(false); }
  protected confirmPause(): void { this.pauseConfirmationOpen.set(false); this.pauseRequested.set(true); }
  protected onPhotoSelected(event: Event): void { const file = (event.target as HTMLInputElement).files?.[0]; this.uploadError.set(null); if (!file) return; if (!file.type.startsWith('image/')) { this.uploadError.set('Choose an image file.'); return; } if (file.size > 2 * 1024 * 1024) { this.uploadError.set('Choose an image under 2 MB.'); return; } const reader = new FileReader(); reader.onload = () => this.memberProfile.setUploadedAvatar(String(reader.result)); reader.readAsDataURL(file); }
  protected progressPercent(currentTime: number, duration: number): number { return duration ? Math.round((currentTime / duration) * 100) : 0; }
  protected timeLabel(seconds: number): string { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
  protected watchedLabel(timestamp?: number): string { return timestamp ? new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently watched'; }
  protected lessonTitle(lessonId: number, lesson?: Lesson): string { return lesson?.title || `Lesson ${lessonId}`; }
  protected lessonImage(lesson?: Lesson): string | null { return lesson?.thumbnail || null; }
}
