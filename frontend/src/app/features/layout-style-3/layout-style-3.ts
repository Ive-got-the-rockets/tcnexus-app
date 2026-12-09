import { MagazineService, MagazineIssue } from '../../core/magazine.service';
import { CourseOverview } from '../../core/course-overview';
import { AfterViewInit, Component, ElementRef, HostListener, Injector, OnChanges, OnDestroy, SimpleChanges, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, merge, Observable, of, scan, timeout } from 'rxjs';
import { Course, CourseDetail, CourseLevelSlug, Lesson, Person } from '../../core/models';
import { VisitorService } from '../../core/visitor.service';
import { profilePlaceholderUrl } from '../../core/profile-placeholders';
import { CoursesService } from '../../core/courses.service';
import { CatalogScrollService } from '../../core/catalog-scroll.service';
import { MorphRect, TransitionService } from '../../core/transition.service';
import { RowScrollDirective, ScrollEdges } from '../catalog/row-scroll.directive';
import { trailerEmbedUrl } from './trailer-embed-url';
import { nextFeaturedIndex } from './featured-pagination';
import { environment } from '../../../environments/environment';
import { LiveShow } from '../../core/live-shows';
import { liveShowOnDay, liveShowScheduleLabel, liveShowStart, localScheduleTime } from '../../core/live-show-schedule';

const EMPTY_EDGES: ScrollEdges = { atStart: true, atEnd: true };
type CarouselKind = 'shows' | 'live' | 'trading' | 'platform';
type LandingMode = 'home' | 'trading' | 'platform' | 'shows' | 'live' | 'magazine';
const PAGE_EXIT_DURATION = 280;
const STYLE2_SCROLL_STORAGE_KEY = 'tcnexus-style2-trading-scroll';
const STYLE2_FEATURED_KIND_STORAGE_KEY = 'tcnexus-style2-featured-kind';
const STYLE3_FEATURED_IMAGE_URL = '/shows/the-primer-BG-ratio-8by3.jpg';
const SCHEDULE_LABEL_WIDTH = 92;
const SCHEDULE_COLUMN_WIDTH = 250;

interface ReturnOverlayState {
  thumbnailUrl: string;
}

interface ScheduleEvent {
  id: string | number;
  title: string;
  start: string;
  duration: number;
  tone: 'cyan' | 'red';
}

interface LandingFeedState {
  courses: Course[];
  shows: Course[];
  liveShows: Course[];
}

type LandingFeedUpdate = Partial<LandingFeedState>;

function sortComingSoonLast(items: readonly Course[]): Course[] {
  return [...items].sort((a, b) => Number(Boolean(a.coming_soon)) - Number(Boolean(b.coming_soon)));
}

@Component({
  selector: 'app-layout-style-3',
  imports: [RowScrollDirective, CourseOverview],
  templateUrl: './layout-style-3.html',
  styleUrl: './layout-style-3.scss'
})
export class LayoutStyle3Page implements AfterViewInit, OnChanges, OnDestroy {
  protected readonly magazineIssues = signal<MagazineIssue[]>([]);
  readonly featuredImageOverrides = input<Readonly<Record<string, string>>>({});
  readonly featuredTitleImageOverrides = input<Readonly<Record<string, string>>>({});
  readonly preferMobileMedia = input(false);
  readonly hideFeaturedTitleImage = input(false);
  readonly hideFeaturedTitle = input(false);
  readonly mobileDetailRoute = input(false);
  readonly stackFeaturedLevelBadges = input(false);
  /** Lets the mobile shell explicitly retain the category selected in its menu. */
  readonly landingModeFilter = input<LandingMode | null>(null);
  private readonly coursesService = inject(CoursesService);
  private readonly visitor = inject(VisitorService);
  private readonly catalogScroll = inject(CatalogScrollService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly transition = inject(TransitionService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly carousel = viewChild<ElementRef<HTMLElement>>('carousel');
  private readonly platformTrack = viewChild<ElementRef<HTMLElement>>('platformTrack');
  private readonly platformCarousel = viewChild<ElementRef<HTMLElement>>('platformCarousel');
  private readonly showsTrack = viewChild<ElementRef<HTMLElement>>('showsTrack');
  private readonly showsCarousel = viewChild<ElementRef<HTMLElement>>('showsCarousel');
  private readonly liveTrack = viewChild<ElementRef<HTMLElement>>('liveTrack');
  private readonly liveCarousel = viewChild<ElementRef<HTMLElement>>('liveCarousel');
  private readonly scheduleViewport = viewChild<ElementRef<HTMLElement>>('scheduleViewport');
  private readonly overviewDialog = viewChild(CourseOverview);
  private resizeObserver?: ResizeObserver;
  private pageExitTimer?: ReturnType<typeof setTimeout>;
  private descriptionCloseTimer?: ReturnType<typeof setTimeout>;
  private coursePreviewCloseTimer?: ReturnType<typeof setTimeout>;
  private overviewCloseTimer?: ReturnType<typeof setTimeout>;
  private trailerCloseTimer?: ReturnType<typeof setTimeout>;
  private liveCountdownTimer?: ReturnType<typeof setInterval>;
  private readonly scrollSettledTimers: Partial<Record<CarouselKind, ReturnType<typeof setTimeout>>> = {};
  private featuredWheelLockUntil = 0;
  private featuredTouchStartX: number | null = null;
  private featuredTouchLastX: number | null = null;
  private featuredTouchLastAt = 0;
  private featuredSwipeSettleTimer?: ReturnType<typeof setTimeout>;
  private scheduleDragStartX = 0;
  private scheduleScrollStart = 0;
  private scheduleDragging = false;
  protected readonly featuredSwipeOffset = signal(0);
  protected readonly featuredSwipeDragging = signal(false);
  private readonly onScroll = () => {
    this.markCarouselScrolling('trading');
    this.measureEdges();
  };
  private readonly onPlatformScroll = () => {
    this.markCarouselScrolling('platform');
    this.measureEdges('platform');
  };
  private readonly onShowsScroll = () => {
    this.markCarouselScrolling('shows');
    this.measureEdges('shows');
  };
  private readonly onLiveScroll = () => {
    this.markCarouselScrolling('live');
    this.measureEdges('live');
  };

  protected readonly courses = signal<Course[]>([]);
  protected readonly shows = signal<Course[]>([]);
  protected readonly contentReady = signal(false);
  protected readonly landingMode = signal<LandingMode>('home');
  protected readonly tradingOnly = computed(() => this.landingMode() === 'trading');
  protected readonly platformOnly = computed(() => this.landingMode() === 'platform');
  protected readonly showsOnly = computed(() => this.landingMode() === 'shows');
  protected readonly liveOnly = computed(() => this.landingMode() === 'live');
  protected readonly magazineOnly = computed(() => this.landingMode() === 'magazine');
  protected readonly liveShows = signal<LiveShow[]>([]);
  protected readonly liveShowCourses = signal<Course[]>([]);
  protected readonly activeOrUpcomingLiveShowCourses = computed(() => {
    const now = this.countdownNow();
    return this.liveShowCourses().filter(show => !this.hasLiveShowEnded(show, now));
  });
  protected readonly currentLiveShows = computed(() => {
    const activeIds = new Set(this.activeOrUpcomingLiveShowCourses().map(show => show.id));
    return this.liveShows().filter(show => activeIds.has(Number(show.id)));
  });
  protected readonly pastLiveShowCourses = computed(() => {
    const now = this.countdownNow();
    return this.liveShowCourses()
      .filter(show => this.hasLiveShowEnded(show, now))
      .sort((a, b) => (this.liveShowStartTimestamp(b) ?? 0) - (this.liveShowStartTimestamp(a) ?? 0));
  });

  protected scheduleDays(): Date[] {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + index));
  }

  protected scheduleSlots(): string[] {
    return Array.from({ length: 48 }, (_, index) => this.formatScheduleTime(index * 30));
  }

  protected scheduleDayLabel(day: Date): string { return day.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(); }
  protected scheduleDateLabel(day: Date): string { return String(day.getDate()).padStart(2, '0'); }
  protected isScheduleToday(day: Date): boolean { return this.scheduleDateKey(day) === this.scheduleDateKey(new Date()); }
  protected scheduleDateKey(day: Date): string { return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`; }
  protected scheduleShowsForDay(day: Date): ScheduleEvent[] {
    this.countdownNow();
    const realShows = this.liveShowCourses().filter(show => liveShowOnDay(show, day)).map(show => ({ id: show.id, title: show.title, start: this.scheduleEventTime(show), duration: Number(show.live_duration || 60), tone: this.scheduleEventIsLive(show) ? 'red' as const : 'cyan' as const }));
    return realShows;
  }
  protected scheduleEventStyle(show: ScheduleEvent): string { const start = this.scheduleMinutes(show.start); return `left: ${Math.max(start - this.scheduleStartMinutes(), 0) / 30 * SCHEDULE_COLUMN_WIDTH}px; width: ${Math.max(show.duration / 30 * SCHEDULE_COLUMN_WIDTH - 8, 84)}px;`; }
  protected scheduleEventClass(show: ScheduleEvent): string { return `live-schedule__event--${show.tone}`; }
  protected scheduleNowOffset(): number { const minutes = new Date().getHours() * 60 + new Date().getMinutes(); return SCHEDULE_LABEL_WIDTH + Math.max(minutes - this.scheduleStartMinutes(), 0) / 30 * SCHEDULE_COLUMN_WIDTH; }
  protected scheduleNowVisible(): boolean { return true; }
  protected scheduleEventIsLive(show: Course): boolean { return this.isLiveNow(show, this.countdownNow()); }
  protected scheduleEventTime(show: Course): string {
    const start = liveShowStart(show);
    return start ? localScheduleTime(start) : show.live_start_time || 'LIVE';
  }
  protected scheduleEventRange(show: ScheduleEvent): string { const end = this.scheduleMinutes(show.start) + show.duration; return `${show.start} – ${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`; }
  protected openScheduleEvent(show: ScheduleEvent, pointerEvent?: Event): void {
    this.cancelScheduleEventClose();
    if (pointerEvent instanceof MouseEvent) {
      const popupWidth = 300;
      const popupHeight = 400;
      this.schedulePopupPosition.set({
        x: Math.min(pointerEvent.clientX + 20, Math.max(16, window.innerWidth - popupWidth - 16)),
        y: Math.min(Math.max(pointerEvent.clientY - popupHeight / 2, 16), Math.max(16, window.innerHeight - popupHeight - 16)),
      });
    }
    const course = this.liveShowCourses().find(item => String(item.id) === String(show.id)) ?? {
      id: Number(show.id) || 0,
      title: show.title,
      excerpt: 'Join us live on TC Nexus.',
      thumbnail: null,
      image: null,
      course_types: ['Live Shows'],
      lesson_count: 0,
      overview_link: null,
      live_start_time: show.start,
      live_duration: String(show.duration),
      hosts: [],
      guests: [],
    } as Course;
    this.scheduleEventClosing.set(false);
    this.selectedScheduleEvent.set(course);
  }
  protected closeScheduleEvent(): void { if (!this.selectedScheduleEvent() || this.scheduleEventClosing()) return; this.cancelScheduleEventClose(); this.scheduleEventCloseTimer = setTimeout(() => { this.scheduleEventClosing.set(true); setTimeout(() => { this.selectedScheduleEvent.set(null); this.scheduleEventClosing.set(false); }, 220); }, 120); }
  protected cancelScheduleEventClose(): void { if (this.scheduleEventCloseTimer) { clearTimeout(this.scheduleEventCloseTimer); this.scheduleEventCloseTimer = undefined; } this.scheduleEventClosing.set(false); }
  protected playScheduleEvent(show: ScheduleEvent, event: Event): void { event.stopPropagation(); void this.router.navigate(['/live-stream-layout'], { queryParams: { liveTitle: show.title } }); }
  protected scheduleEventHostPhoto(host: Person | null): string { return host?.photo || profilePlaceholderUrl(host?.id || 0); }
  protected profilePlaceholderUrl(id: number): string { return profilePlaceholderUrl(id); }
  protected scheduleEventDuration(show: Course): string { const minutes = Number(show.live_duration || 0); return minutes >= 60 ? `${Math.floor(minutes / 60)}${minutes % 60 ? ` hr ${minutes % 60} min` : ' hr'}` : `${minutes || 0} min`; }
  protected beginScheduleDrag(event: PointerEvent): void { if ((event.target as HTMLElement).closest('.live-schedule__event')) return; const viewport = event.currentTarget as HTMLElement; this.scheduleDragging = true; this.scheduleDragStartX = event.clientX; this.scheduleScrollStart = viewport.scrollLeft; viewport.setPointerCapture(event.pointerId); }
  protected dragSchedule(event: PointerEvent): void { if (!this.scheduleDragging) return; const viewport = event.currentTarget as HTMLElement; viewport.scrollLeft = this.scheduleScrollStart - (event.clientX - this.scheduleDragStartX); }
  protected endScheduleDrag(): void { this.scheduleDragging = false; }
  private scheduleStartMinutes(): number { return 0; }
  private formatScheduleTime(minutes: number): string { const normalized = Math.min(Math.max(minutes, 0), 1439); return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`; }
  private scheduleMinutes(value: string | null | undefined): number { const match = String(value || '').match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i); if (!match) return this.scheduleStartMinutes(); let hour = Number(match[1]); const minute = Number(match[2] || 0); const meridiem = match[3]?.toUpperCase(); if (meridiem === 'PM' && hour < 12) hour += 12; if (meridiem === 'AM' && hour === 12) hour = 0; return hour * 60 + minute; }

  protected openLiveShow(id: string | number): void {
    const showId = String(id);
    const show = this.liveShowCourses().find(course => String(course.id) === showId);
    if (show) {
      this.openLiveShowDestination(show);
      return;
    }
    void this.router.navigate(['/live', showId]);
  }

  protected openMagazineIssue(issue: { route: string | null }, event?: Event): void {
    event?.stopPropagation();
    if (issue.route) {
      void this.router.navigateByUrl(issue.route);
    }
  }

  protected selectMagazineFeatured(index: number): void {
    if (index >= 0 && index < this.magazineFeaturedItems().length) this.magazineFeaturedIndex.set(index);
  }

  protected readonly tradingCourseItems = computed(() => sortComingSoonLast(this.courses().filter(course =>
    !this.isPlatformCourse(course) && !course.course_types.includes('Shows'))));
  protected readonly platformCourseItems = computed(() => sortComingSoonLast(this.courses().filter(course =>
    this.isPlatformCourse(course))));
  protected readonly featured = signal<Course | null>(null);
  protected readonly magazineFeaturedIndex = signal(0);
  protected readonly magazineFeaturedItems = computed(() => this.magazineIssues());
  protected readonly magazineFeatured = computed(() => this.magazineFeaturedItems()[this.magazineFeaturedIndex()] ?? null);
  protected readonly countdownNow = signal(Date.now());
  protected readonly selectedScheduleEvent = signal<Course | null>(null);
  protected readonly scheduleEventClosing = signal(false);
  protected readonly schedulePopupPosition = signal({ x: 24, y: 24 });
  private scheduleEventCloseTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly featuredItems = computed(() => {
    const available = this.tradingOnly()
      ? this.tradingCourseItems()
      : this.platformOnly()
        ? this.platformCourseItems()
        : this.showsOnly()
          ? this.shows()
          : this.liveOnly()
            ? this.liveShowCourses()
            : [...this.tradingCourseItems(), ...this.platformCourseItems(), ...this.shows(), ...this.liveShowCourses()];
    return this.filterFeaturedItems(available);
  });
  protected readonly featuredIndex = signal(0);
  protected readonly featuredSlideMotion = signal<'next' | 'previous' | null>(null);
  protected readonly featuredPaginationItems = computed(() => {
    const items = this.featuredItems();
    const activeIndex = this.featuredIndex();
    const visibleCount = Math.min(7, items.length);

    const centerOffset = Math.floor(visibleCount / 2);

    return Array.from({ length: visibleCount }, (_, offset) => {
      const distance = offset - centerOffset;
      const index = (activeIndex + distance + items.length) % items.length;
      return { item: items[index], index, distance };
    });
  });

  protected featuredPaginationOffset(distance: number): number {
    if (distance > 0) return 18 + (distance - 1) * 15.6;
    if (distance < 0) return -18 + (distance + 1) * 15.6;
    return 0;
  }

  protected featuredAdjacent(direction: -1 | 1): Course | null {
    const items = this.featuredItems();
    if (items.length < 2) return null;
    return items[(this.featuredIndex() + direction + items.length) % items.length] ?? null;
  }
  protected readonly descriptionExpanded = signal(false);
  protected readonly cardDescriptionExpanded = signal<ReadonlySet<string | number>>(new Set());
  protected readonly descriptionMotion = signal<'closed' | 'opening' | 'open' | 'closing'>('closed');
  protected readonly descriptionOpen = computed(() => this.descriptionMotion() !== 'closed');
  protected readonly featuredDetail = signal<CourseDetail | null>(null);
  protected readonly lessonsOpen = signal(false);
  protected readonly lessonsRevealed = signal(false);
  protected readonly coursePreviewDetail = signal<CourseDetail | null>(null);
  protected readonly coursePreviewOpen = signal(false);
  protected readonly coursePreviewClosing = signal(false);
  protected readonly coursePreviewLevel = signal<CourseLevelSlug | null>(null);
  protected readonly coursePreviewLevelMenuOpen = signal(false);
  protected readonly overviewUrl = signal<string | null>(null);
  protected readonly overviewOpen = signal(false);
  protected readonly overviewClosing = signal(false);
  protected readonly overviewPdfLoading = signal(true);
  protected readonly trailerOpen = signal(false);
  protected readonly trailerClosing = signal(false);
  protected readonly trailerCourse = signal<Course | null>(null);
  protected readonly trailerEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const url = trailerEmbedUrl(this.trailerCourse()?.trailer_link);
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  protected readonly trailerVideoUrl = computed(() => {
    const url = this.trailerCourse()?.trailer_link?.trim();
    return url && !/vimeo\.com/i.test(url) ? url : null;
  });
  protected readonly languageMenuOpen = signal(false);
  protected readonly charactersOpen = signal(false);
  protected readonly charactersExpanded = signal(false);
  protected readonly instructorOpen = signal(false);
  protected readonly selectedLanguage = signal('en');
  protected readonly carouselCourses = computed(() => {
    return this.platformOnly() || this.showsOnly()
      ? []
      : this.tradingCourseItems();
  });
  protected readonly carouselShows = computed(() => {
    return this.tradingOnly() || this.platformOnly()
      ? []
      : sortComingSoonLast(this.shows());
  });
  protected readonly carouselPlatformCourses = computed(() => {
    return this.platformCourseItems();
  });
  protected readonly edges = signal<ScrollEdges>(EMPTY_EDGES);
  protected readonly platformEdges = signal<ScrollEdges>(EMPTY_EDGES);
  protected readonly showsEdges = signal<ScrollEdges>(EMPTY_EDGES);
  protected readonly liveEdges = signal<ScrollEdges>(EMPTY_EDGES);
  protected readonly pageIndex = {
    shows: signal(0),
    live: signal(0),
    trading: signal(0),
    platform: signal(0),
  };
  protected readonly scrolling = {
    shows: signal(false),
    live: signal(false),
    trading: signal(false),
    platform: signal(false),
  };
  protected readonly leaving = signal(false);
  protected readonly returning = signal(false);
  protected readonly returnRevealed = signal(false);
  protected readonly returnOverlay = signal<ReturnOverlayState | null>(null);
  protected readonly returnRect = signal<MorphRect | null>(null);
  protected readonly returnSettled = signal(false);
  private readonly pendingReturn = this.transition.consumeReturn();
  private returnAnimationStarted = false;
  protected readonly featuredCharacters: Person[] = [
    { id: 901, name: 'Mara Voss', photo: null },
    { id: 902, name: 'Julian Cross', photo: null },
    { id: 903, name: 'Nadia Vale', photo: null },
    { id: 904, name: 'Theo Grant', photo: null },
    { id: 905, name: 'Elise Hart', photo: null },
    { id: 906, name: 'Jonas Reed', photo: null },
  ];

  protected openCharacters(): void {
    this.charactersOpen.set(true);
    document.body.style.overflow = 'hidden';
  }

  protected closeCharacters(): void {
    this.charactersOpen.set(false);
    document.body.style.overflow = '';
  }

  protected toggleCharacters(): void {
    this.charactersExpanded.update(open => !open);
  }

  protected toggleInstructor(): void {
    this.instructorOpen.update(open => !open);
  }

  protected descriptionText(value: string): string {
    return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  protected descriptionNeedsMore(value: string): boolean {
    return this.descriptionText(value).split(' ').filter(Boolean).length > 28;
  }

  protected shortDescription(value: string): string {
    const words = this.descriptionText(value).split(' ').filter(Boolean);
    return words.length > 28 ? `${words.slice(0, 28).join(' ')}…` : words.join(' ');
  }

  protected instructorLabel(detail: CourseDetail): string {
    const instructorCount = detail.instructor?.length ?? 0;
    const guestCount = detail.guest?.length ?? 0;
    const instructorLabel = instructorCount === 1 ? 'Instructor' : 'Instructors';
    const guestLabel = guestCount === 1 ? 'Guest' : 'Guests';
    if (instructorCount === 0) return guestLabel;
    if (guestCount === 0) return instructorLabel;
    return `${instructorLabel} and ${guestLabel}`;
  }

  protected guestLabel(value: Person | Person[]): string {
    return this.people(value).length === 1 ? 'Guest' : 'Guests';
  }

  protected pageCount(kind: CarouselKind): number {
    const length = kind === 'live'
      ? this.liveShows().length
      : kind === 'shows'
      ? this.carouselShows().length
      : kind === 'platform'
        ? this.carouselPlatformCourses().length
        : this.carouselCourses().length;
    const track = this.carouselTrack(kind);
    return Math.max(1, Math.ceil(length / this.cardsPerPage(track)));
  }

  protected pageRange(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index);
  }

  protected carouselPageDistance(page: number, activePage: number): number {
    return Math.abs(page - activePage);
  }

  protected goToPage(kind: CarouselKind, page: number): void {
    const track = this.carouselTrack(kind);
    if (!track) return;
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.style-card'));
    const cardsPerPage = this.cardsPerPage(track);
    const pageTargets = this.carouselPageTargets(track, cards, cardsPerPage);
    const target = pageTargets[page];
    if (target === undefined) return;
    this.pageIndex[kind].set(page);
    this.markCarouselScrolling(kind);
    track.scrollTo({
      left: target,
      behavior: 'smooth'
    });
  }

  protected selectFeatured(direction: number): void {
    const items = this.featuredItems();
    const index = nextFeaturedIndex(this.featuredIndex(), items.length, direction);
    const item = items[index];
    if (!item || item.id === this.featured()?.id) return;

    this.featuredIndex.set(index);
    this.featuredSlideMotion.set(direction > 0 ? 'next' : 'previous');
    this.featured.set(item);
    this.featuredDetail.set(null);
    this.charactersExpanded.set(false);
    this.instructorOpen.set(false);
    this.descriptionExpanded.set(false);
    this.descriptionMotion.set('closed');
    this.selectedLanguage.set(this.courseLanguages(item)[0]?.slug ?? 'en');
    if (!this.isLiveShow(item)) {
      this.coursesService.getCourse(item.id).subscribe({
        next: detail => {
          if (this.featured()?.id === detail.id) this.featuredDetail.set(detail);
        }
      });
    }
    window.setTimeout(() => {
      this.featuredSlideMotion.set(null);
    }, 540);
  }

  protected onFeaturedPaginationWheel(event: WheelEvent): void {
    event.preventDefault();
    if (Math.abs(event.deltaY) < 1) return;

    const now = performance.now();
    if (now < this.featuredWheelLockUntil) return;
    this.featuredWheelLockUntil = now + 320;
    this.selectFeatured(event.deltaY > 0 ? 1 : -1);
  }

  protected onFeaturedTouchStart(event: TouchEvent): void {
    const startX = event.touches[0]?.clientX ?? null;
    if (this.featuredSwipeSettleTimer !== undefined) {
      clearTimeout(this.featuredSwipeSettleTimer);
      this.featuredSwipeSettleTimer = undefined;
    }
    this.featuredTouchStartX = startX;
    this.featuredTouchLastX = startX;
    this.featuredTouchLastAt = performance.now();
    this.featuredSwipeOffset.set(0);
    this.featuredSwipeDragging.set(true);
  }

  protected onFeaturedTouchMove(event: TouchEvent): void {
    const startX = this.featuredTouchStartX;
    const currentX = event.touches[0]?.clientX;
    if (startX === null || currentX === undefined) return;

    const deltaX = currentX - startX;
    const maxOffset = Math.max(window.innerWidth, 1);
    this.featuredSwipeOffset.set(Math.max(-maxOffset, Math.min(maxOffset, deltaX)));
    this.featuredTouchLastX = currentX;
    this.featuredTouchLastAt = performance.now();
    if (Math.abs(deltaX) > 8) event.preventDefault();
  }

  protected onFeaturedTouchEnd(event: TouchEvent): void {
    const startX = this.featuredTouchStartX;
    this.featuredTouchStartX = null;
    const endX = event.changedTouches[0]?.clientX;
    if (startX === null || endX === undefined) {
      this.resetFeaturedSwipe();
      return;
    }

    const deltaX = endX - startX;
    const slideWidth = Math.max((event.currentTarget as HTMLElement | null)?.clientWidth ?? window.innerWidth, 1);
    const elapsed = Math.max(performance.now() - this.featuredTouchLastAt, 1);
    const velocity = Math.abs(endX - (this.featuredTouchLastX ?? endX)) / elapsed;
    const crossedSlide = Math.abs(deltaX) >= slideWidth * 0.2;
    const flicked = Math.abs(deltaX) >= 24 && velocity >= 0.35;
    const direction = crossedSlide || flicked ? (deltaX < 0 ? 1 : -1) : 0;
    this.featuredSwipeOffset.set(direction > 0 ? -slideWidth : direction < 0 ? slideWidth : 0);
    this.featuredSwipeDragging.set(false);
    if (!direction) return;
    this.featuredSwipeSettleTimer = window.setTimeout(() => {
      // The whole new frame is committed while transitions are disabled, so
      // the user never sees the strip jump back through the old image.
      this.featuredSwipeDragging.set(true);
      this.selectFeatured(direction);
      this.featuredSwipeOffset.set(0);
      requestAnimationFrame(() => this.featuredSwipeDragging.set(false));
      this.featuredSwipeSettleTimer = undefined;
    }, 260);
  }

  protected onFeaturedTouchCancel(): void {
    this.resetFeaturedSwipe();
  }

  private resetFeaturedSwipe(): void {
    this.featuredTouchStartX = null;
    this.featuredTouchLastX = null;
    this.featuredSwipeDragging.set(false);
    this.featuredSwipeOffset.set(0);
  }

  protected courseLanguages(course: Course): Array<{ slug: string; label: string }> {
    const configured = Object.entries(course.languages ?? {}).map(([slug, language]) => ({ slug, label: language.label }));
    const defaults = [
      { slug: 'en', label: 'English' },
      { slug: 'es', label: 'Spanish' },
      { slug: 'ko', label: 'Korean' },
    ];
    const options = [...configured, ...defaults];
    return options.filter((language, index, all) => all.findIndex(item => item.slug === language.slug) === index);
  }

  protected selectedLanguageLabel(course: Course): string {
    return this.courseLanguages(course).find(language => language.slug === this.selectedLanguage())?.label
      ?? this.courseLanguages(course)[0]?.label
      ?? 'English';
  }

  protected toggleLanguageMenu(): void {
    this.languageMenuOpen.update(open => !open);
  }

  protected closeLanguageMenu(): void {
    this.languageMenuOpen.set(false);
  }

  protected chooseLanguage(language: { slug: string; label: string }): void {
    this.selectedLanguage.set(language.slug);
    this.languageMenuOpen.set(false);
  }

  constructor() {
    inject(MagazineService).list().subscribe({
      next: issues => {
        this.magazineIssues.set(issues);
        if (this.magazineOnly()) this.contentReady.set(true);
      },
      error: () => {
        this.magazineIssues.set([]);
        if (this.magazineOnly()) this.contentReady.set(true);
      }
    });
    const requestedLandingMode = this.landingModeFilter() ?? this.route.snapshot.data['landingMode'];
    this.landingMode.set(
      requestedLandingMode === 'trading' || requestedLandingMode === 'platform' || requestedLandingMode === 'shows' || requestedLandingMode === 'live' || requestedLandingMode === 'magazine'
        ? requestedLandingMode
        : 'home'
    );

    if (this.pendingReturn) {
      this.returning.set(true);
      this.returnRect.set({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight });
      this.returnOverlay.set({ thumbnailUrl: this.pendingReturn.thumbnailUrl });
    }

    // Keep the loading surface in place while the normal API responses are
    // arriving, but always release it as a safe fallback if a feed stalls.
    window.setTimeout(() => this.contentReady.set(true), 4_000);

    const loadingLiveRoute = this.liveOnly();
    // Do not make visible content wait on the slowest catalog endpoint. Each
    // response updates the page as it arrives; the Live route still requests
    // only its own feed.
    const feeds: Observable<LandingFeedUpdate>[] = [
      this.coursesService.getLiveShows().pipe(
        timeout(8_000),
        catchError(() => of([] as Course[])),
        map(liveShows => ({ liveShows })),
      ),
    ];
    if (!loadingLiveRoute) {
      feeds.push(
        this.coursesService.getCourses().pipe(
          timeout(8_000),
          catchError(() => of([] as Course[])),
          map(courses => ({ courses })),
        ),
        this.coursesService.getShows().pipe(
          timeout(8_000),
          catchError(() => of([] as Course[])),
          map(shows => ({ shows })),
        ),
      );
    }

    merge(...feeds).pipe(
      scan(
        (state: LandingFeedState, update: LandingFeedUpdate): LandingFeedState => ({ ...state, ...update }),
        { courses: [], shows: [], liveShows: [] } as LandingFeedState,
      ),
    ).subscribe({
      next: ({ courses, shows, liveShows }) => {
        const scheduledLiveShows = liveShows.filter(show => this.hasLiveShowSchedule(show));
        const orderedLiveShows = [...scheduledLiveShows].sort((a, b) => this.compareLiveShowSchedule(a, b));
        const activeOrUpcomingLiveShows = orderedLiveShows.filter(show => !this.hasLiveShowEnded(show));
        this.liveShowCourses.set(orderedLiveShows);
        setTimeout(() => this.positionScheduleAtCurrentHour(), 0);
        this.liveShows.set(activeOrUpcomingLiveShows.map(show => ({
          id: String(show.id),
          title: show.title,
          status: 'LIVE SOON',
          scheduleLabel: liveShowScheduleLabel(show),
          description: show.excerpt || '',
          hosts: show.hosts?.length ? show.hosts : [{ id: 0, name: 'TC Nexus', photo: null }],
          guests: show.guests || [],
          thumbnailUrl: show.thumbnail || show.image || '/shows/the-primer-BG-ratio-8by3.jpg',
          embedUrl: '/live-stream-layout',
        })));
        const showItems = environment.production ? shows.slice(0, 12) : shows;
        this.shows.set(showItems);
        const allCourseCandidates = courses.filter(course => !course.course_types.includes('Shows'));
        const courseCandidates = allCourseCandidates.filter(course => !this.isPlatformCourse(course));
        const showCandidates = this.showsOnly() ? showItems : shows;
        const available = this.tradingOnly()
          ? [...courseCandidates]
          : this.platformOnly()
            ? courses.filter(course => this.isPlatformCourse(course))
            : this.showsOnly()
              ? [...showCandidates]
              : this.liveOnly()
                ? [...activeOrUpcomingLiveShows]
                : [...allCourseCandidates, ...showCandidates, ...activeOrUpcomingLiveShows];
        const featuredItems = this.filterFeaturedItems(available);
        const queryFeaturedId = this.readQueryNumber('style2Featured');
        // A return transition or an explicit query parameter may pin the
        // hero, but normal refreshes must use the alternating type rotation.
        const savedFeaturedId = this.pendingReturn?.courseId ?? this.pendingReturn?.style2State?.featuredId ?? queryFeaturedId;
        const savedFeatured = featuredItems.find(course => course.id === savedFeaturedId);
        const previousKind = this.readSessionValue(STYLE2_FEATURED_KIND_STORAGE_KEY);
        const alternatingCandidates = this.filterFeaturedItems(this.tradingOnly()
          ? courseCandidates
          : this.platformOnly()
            ? courses.filter(course => this.isPlatformCourse(course))
            : this.showsOnly()
              ? showCandidates
              : this.liveOnly()
                ? activeOrUpcomingLiveShows
              : previousKind === 'show'
                ? allCourseCandidates
                : previousKind === 'course'
                  ? showCandidates
                  : previousKind === 'live'
                    ? [...allCourseCandidates, ...showCandidates]
                  : available);
        const nextUpcomingLiveShow = featuredItems.find(item =>
          this.isLiveShow(item) && (this.liveShowStartTimestamp(item) ?? 0) > Date.now()
        );
        const currentLiveShow = featuredItems.find(item => this.isLiveNow(item));
        // The catalog feeds arrive independently. Preserve the first visible
        // choice for this visit so the hero does not flash to a second image
        // as later feeds finish, while still letting an active broadcast lead.
        const initialFeatured = this.featured();
        const featured = currentLiveShow
          ?? initialFeatured
          ?? nextUpcomingLiveShow
          ?? savedFeatured
          ?? alternatingCandidates[Math.floor(Math.random() * alternatingCandidates.length)]
          ?? available[0]
          ?? null;
        this.featured.set(featured);
        const initialFeaturedIndex = featuredItems.findIndex(item => item.id === featured?.id);
        this.featuredIndex.set(Math.max(0, initialFeaturedIndex));
        this.writeSessionValue(
          STYLE2_FEATURED_KIND_STORAGE_KEY,
          featured && this.isLiveShow(featured) ? 'live' : featured && showCandidates.some(show => show.id === featured.id) ? 'show' : 'course',
        );
        this.selectedLanguage.set(this.courseLanguages(featured)[0]?.slug ?? 'en');
        this.courses.set(this.showsOnly() ? [] : environment.production ? courses.slice(0, 12) : courses);
        // A populated primary catalog feed can reveal the homepage immediately.
        // Live must also reveal its intentional empty state when no show exists.
        if (this.liveOnly() || courses.length > 0 || shows.length > 0) this.contentReady.set(true);
        if (this.pendingReturn) {
          // Wait for Angular to commit the async course list to the DOM. The
          // track exists before the cards do, so restoring from rAF alone can
          // still run against an empty track and leave the row at slide one.
          afterNextRender(() => {
            this.restoreTradingCarouselPosition();
            this.startReturnAnimation(this.pendingReturn!.courseId);
          }, { injector: this.injector });
        }
        if (featured && featured.id > 0 && !this.isLiveShow(featured)) {
          this.coursesService.getCourse(featured.id).subscribe({
            next: detail => {
              if (this.featured()?.id === detail.id) this.featuredDetail.set(detail);
            }
          });
        }
      },
      error: () => this.contentReady.set(true),
    });
    this.liveCountdownTimer = window.setInterval(() => {
      this.countdownNow.set(Date.now());
      this.refreshFeaturedAfterLiveShowEnd();
    }, 1_000);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['landingModeFilter']) return;
    const requested = this.landingModeFilter();
    if (requested !== 'trading' && requested !== 'platform' && requested !== 'shows' && requested !== 'live' && requested !== 'magazine' && requested !== 'home') return;
    if (requested === this.landingMode()) return;
    this.landingMode.set(requested);
    this.syncFeaturedForLandingMode();
  }

  private syncFeaturedForLandingMode(): void {
    const available = this.tradingOnly()
      ? this.tradingCourseItems()
      : this.platformOnly()
        ? this.platformCourseItems()
        : this.showsOnly()
          ? this.shows()
          : this.liveOnly()
            ? this.activeOrUpcomingLiveShowCourses()
            : [...this.tradingCourseItems(), ...this.platformCourseItems(), ...this.shows(), ...this.activeOrUpcomingLiveShowCourses()];
    const featured = this.filterFeaturedItems(available)[0] ?? null;
    this.featured.set(featured);
    this.featuredIndex.set(0);
    this.featuredDetail.set(null);
    if (featured && !this.isLiveShow(featured)) {
      this.coursesService.getCourse(featured.id).subscribe(detail => {
        if (this.featured()?.id === detail.id) this.featuredDetail.set(detail);
      });
    }
  }

  ngAfterViewInit(): void {
    const track = this.track()?.nativeElement;
    const platformTrack = this.platformTrack()?.nativeElement;
    const showsTrack = this.showsTrack()?.nativeElement;
    const liveTrack = this.liveTrack()?.nativeElement;
    if (!track && !platformTrack && !showsTrack && !liveTrack) return;
    track?.addEventListener('scroll', this.onScroll, { passive: true });
    platformTrack?.addEventListener('scroll', this.onPlatformScroll, { passive: true });
    showsTrack?.addEventListener('scroll', this.onShowsScroll, { passive: true });
    liveTrack?.addEventListener('scroll', this.onLiveScroll, { passive: true });
    this.resizeObserver = new ResizeObserver(() => {
      this.measureEdges('trading');
      this.measureEdges('platform');
      this.measureEdges('shows');
      this.measureEdges('live');
    });
    if (track) this.resizeObserver.observe(track);
    if (platformTrack) this.resizeObserver.observe(platformTrack);
    if (showsTrack) this.resizeObserver.observe(showsTrack);
    if (liveTrack) this.resizeObserver.observe(liveTrack);
    this.updateArtworkHeight('shows');
    this.updateArtworkHeight('live');
    this.updateArtworkHeight('trading');
    this.updateArtworkHeight('platform');
    this.measureEdges('shows');
    this.measureEdges('live');
    this.measureEdges();
    this.measureEdges('platform');
    setTimeout(() => this.positionScheduleAtCurrentHour(), 0);
  }

  private positionScheduleAtCurrentHour(): void { const viewport = this.scheduleViewport()?.nativeElement; if (!viewport) return; viewport.scrollLeft = Math.max(0, this.scheduleNowOffset() - viewport.clientWidth / 2); }

  ngOnDestroy(): void {
    if (this.liveCountdownTimer !== undefined) clearInterval(this.liveCountdownTimer);
    const track = this.track()?.nativeElement;
    const platformTrack = this.platformTrack()?.nativeElement;
    const showsTrack = this.showsTrack()?.nativeElement;
    const liveTrack = this.liveTrack()?.nativeElement;
    track?.removeEventListener('scroll', this.onScroll);
    platformTrack?.removeEventListener('scroll', this.onPlatformScroll);
    showsTrack?.removeEventListener('scroll', this.onShowsScroll);
    liveTrack?.removeEventListener('scroll', this.onLiveScroll);
    this.resizeObserver?.disconnect();
    if (this.pageExitTimer !== undefined) {
      clearTimeout(this.pageExitTimer);
    }
    if (this.descriptionCloseTimer !== undefined) {
      clearTimeout(this.descriptionCloseTimer);
    }
    if (this.coursePreviewCloseTimer !== undefined) {
      clearTimeout(this.coursePreviewCloseTimer);
    }
    if (this.overviewCloseTimer !== undefined) {
      clearTimeout(this.overviewCloseTimer);
    }
    if (this.trailerCloseTimer !== undefined) {
      clearTimeout(this.trailerCloseTimer);
    }
    if (this.featuredSwipeSettleTimer !== undefined) {
      clearTimeout(this.featuredSwipeSettleTimer);
    }
    for (const timer of Object.values(this.scrollSettledTimers)) {
      if (timer !== undefined) clearTimeout(timer);
    }
    this.overviewDialog()?.close();
    document.body.style.overflow = '';
  }

  protected scroll(direction: -1 | 1, kind: CarouselKind = 'trading'): void {
    const track = this.carouselTrack(kind);
    if (!track) return;

    // Calculate page positions from the actual cards. Browser snapping can
    // otherwise land between card groups, leaving too much of the previous
    // card visible beside the navigation arrow.
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.style-card'));
    const cardsPerPage = this.cardsPerPage(track);
    const pageTargets = this.carouselPageTargets(track, cards, cardsPerPage);
    if (pageTargets.length < 2) return;

    let currentPage = 0;
    pageTargets.forEach((target, index) => {
      if (target <= track.scrollLeft + 2) currentPage = index;
    });
    const nextPage = Math.max(0, Math.min(pageTargets.length - 1, currentPage + direction));
    this.markCarouselScrolling(kind);
    track.scrollTo({
      left: pageTargets[nextPage],
      behavior: 'smooth'
    });
  }

  private carouselTrack(kind: CarouselKind): HTMLElement | undefined {
    return (kind === 'live' ? this.liveTrack() : kind === 'shows' ? this.showsTrack() : kind === 'platform' ? this.platformTrack() : this.track())?.nativeElement;
  }

  protected onCarouselEdgesChange(kind: CarouselKind, edges: ScrollEdges): void {
    (kind === 'live' ? this.liveEdges : kind === 'shows' ? this.showsEdges : kind === 'platform' ? this.platformEdges : this.edges).set(edges);
    this.updateNavigationOverlay(kind);
    this.updateArtworkHeight(kind);
    if (this.carouselTrack(kind)?.scrollLeft && !edges.atStart) {
      this.markCarouselScrolling(kind);
    }
  }

  protected onCarouselScrollSettled(kind: CarouselKind): void {
    const timer = this.scrollSettledTimers[kind];
    if (timer !== undefined) clearTimeout(timer);
    delete this.scrollSettledTimers[kind];
    // Mobile carousels are free-scrolling: preserve the exact point where
    // the user released their swipe rather than centering partial cards.
    if (!this.preferMobileMedia()) this.balanceCarouselPartials(kind);
    this.scrolling[kind].set(false);
    this.measureEdges(kind);
    this.updateNavigationOverlay(kind);
  }

  private balanceCarouselPartials(kind: CarouselKind): void {
    const carousel = (kind === 'live' ? this.liveCarousel() : kind === 'shows' ? this.showsCarousel() : kind === 'platform' ? this.platformCarousel() : this.carousel())?.nativeElement;
    const track = this.carouselTrack(kind);
    if (!carousel || !track) return;

    const leftWidth = Number.parseFloat(carousel.style.getPropertyValue('--nav-prev-width'));
    const rightWidth = Number.parseFloat(carousel.style.getPropertyValue('--nav-partial-width'));
    if (!Number.isFinite(leftWidth) || !Number.isFinite(rightWidth)) return;

    const difference = rightWidth - leftWidth;
    if (Math.abs(difference) < 0.5) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    track.scrollLeft = Math.min(maxScroll, Math.max(0, track.scrollLeft - (difference / 2)));
    this.updateNavigationOverlay(kind);
  }

  private markCarouselScrolling(kind: CarouselKind): void {
    this.scrolling[kind].set(true);
    const previousTimer = this.scrollSettledTimers[kind];
    if (previousTimer !== undefined) clearTimeout(previousTimer);
    this.scrollSettledTimers[kind] = setTimeout(() => {
      this.onCarouselScrollSettled(kind);
    }, 240);
  }

  private cardsPerPage(track?: HTMLElement): number {
    const configured = track
      ? Number.parseInt(getComputedStyle(track).getPropertyValue('--cards-per-page'), 10)
      : Number.NaN;
    if (Number.isFinite(configured) && configured > 0) return configured;
    if (typeof window === 'undefined') return 5;
    if (window.innerWidth >= 1600) return 6;
    if (window.innerWidth >= 1200) return 5;
    if (window.innerWidth >= 600) return 4;
    return 2;
  }

  private carouselPageTargets(track: HTMLElement, cards: HTMLElement[], cardsPerPage: number): number[] {
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const edgeInset = this.carouselEdgeInset(track, cardsPerPage, cards);
    return cards
      .filter((_, index) => index % cardsPerPage === 0)
      .map(card => Math.min(maxScroll, Math.max(0, card.offsetLeft - edgeInset)));
  }

  private carouselEdgeInset(track: HTMLElement, cardsPerPage: number, cards: HTMLElement[]): number {
    const firstCard = cards[0];
    if (!firstCard || cardsPerPage < 1) return 0;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
    const fullPageWidth = (firstCard.getBoundingClientRect().width * cardsPerPage) + (gap * Math.max(0, cardsPerPage - 1));
    return Math.max(0, (track.clientWidth - fullPageWidth) / 2);
  }

  protected courseTypeLabel(course: Course): string {
    if (this.isLiveShow(course)) return 'Live Show';
    if (this.isShow(course)) return 'Show';
    return this.isPlatformCourse(course) ? 'Platform Course' : 'Trading Course';
  }

  protected featuredLabel(course: Course): string {
    if (this.isLiveShow(course)) return 'Live Show';
    return this.isShow(course) ? 'Shows' : 'Featured Course';
  }

  protected isLiveShow(course: Course): boolean {
    return this.liveShowCourses().some(show => show.id === course.id);
  }

  protected liveCountdown(course: Course): { days: string; hours: string; minutes: string; seconds: string; showSeconds: boolean; isLive: boolean } | null {
    const target = this.liveShowStartTimestamp(course);
    if (target === null) return null;
    const now = this.countdownNow();
    const totalSeconds = Math.max(0, Math.floor((target - now) / 1_000));
    return {
      days: String(Math.floor(totalSeconds / 86_400)).padStart(2, '0'),
      hours: String(Math.floor((totalSeconds % 86_400) / 3_600)).padStart(2, '0'),
      minutes: String(Math.floor((totalSeconds % 3_600) / 60)).padStart(2, '0'),
      seconds: String(totalSeconds % 60).padStart(2, '0'),
      showSeconds: target - now <= 10 * 60_000,
      isLive: target <= now,
    };
  }

  protected countdownDigits(value: string): string[] {
    return Array.from(value);
  }

  protected liveShowCardCountdown(showId: string): { days: string; hours: string; minutes: string; seconds: string; showSeconds: boolean; isLive: boolean } | null {
    const show = this.liveShowCourses().find(item => String(item.id) === showId);
    if (!show) return null;
    const target = this.liveShowStartTimestamp(show);
    if (target === null) return null;
    const durationMinutes = Number(show.live_duration);
    const now = this.countdownNow();
    const stillLive = durationMinutes > 0 && now <= target + durationMinutes * 60_000;
    if (target <= now && !stillLive) return null;
    return this.liveCountdown(show);
  }

  protected isLiveShowLive(showId: string): boolean {
    const show = this.liveShowCourses().find(item => String(item.id) === showId);
    return Boolean(show && this.isLiveNow(show));
  }

  private liveShowStartTimestamp(course: Course): number | null {
    return liveShowStart(course)?.getTime() ?? null;
  }

  private isLiveNow(course: Course, now = Date.now()): boolean {
    const start = this.liveShowStartTimestamp(course);
    const durationMinutes = Number(course.live_duration);
    return start !== null && durationMinutes > 0 && now >= start && now <= start + durationMinutes * 60_000;
  }

  private hasLiveShowEnded(course: Course, now = Date.now()): boolean {
    const start = this.liveShowStartTimestamp(course);
    const durationMinutes = Number(course.live_duration);
    return start !== null && durationMinutes > 0 && now > start + durationMinutes * 60_000;
  }

  private hasLiveShowSchedule(course: Course): boolean {
    return this.liveShowStartTimestamp(course) !== null && Number(course.live_duration) > 0;
  }

  private compareLiveShowSchedule(a: Course, b: Course): number {
    const aLive = this.isLiveNow(a);
    const bLive = this.isLiveNow(b);
    if (aLive !== bLive) return aLive ? -1 : 1;
    const aStart = this.liveShowStartTimestamp(a);
    const bStart = this.liveShowStartTimestamp(b);
    if (aStart === null || bStart === null) {
      if (aStart === null && bStart === null) return 0;
      return aStart === null ? 1 : -1;
    }
    const now = Date.now();
    const aUpcoming = aStart >= now;
    const bUpcoming = bStart >= now;
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    return aUpcoming ? aStart - bStart : bStart - aStart;
  }

  protected isShow(course: Course): boolean {
    return course.course_types.includes('Shows') || this.shows().some(show => show.id === course.id);
  }

  protected playActionLabel(course: Course): string {
    if (this.isLiveShow(course)) return 'Watch Live';
    return this.isShow(course) ? 'Play Show' : 'Play Course';
  }

  protected featuredPlayTooltip(course: Course): string {
    return this.playActionLabel(course);
  }

  protected featuredListTooltip(course: Course): string {
    return this.isShow(course) ? 'List of Episodes' : 'List of Lessons';
  }

  protected viewActionLabel(course: Course): string {
    return this.isShow(course) ? 'View Show' : 'View Course';
  }

  /**
   * The API returns taxonomy display names, which may be "Platform" or
   * "Platform Course" depending on how the WordPress term was named.
   * Normalize the label so either value stays in the platform carousel.
   */
  protected isPlatformCourse(course: { course_types: string[] }): boolean {
    return course.course_types.some(type =>
      type.toLowerCase().replace(/[^a-z]/g, '').includes('platform'));
  }

  protected lessonListLabel(detail: CourseDetail | null = this.featuredDetail()): 'Episodes' | 'Lessons' {
    if (!detail) return 'Lessons';
    return detail.course_types.includes('Shows') || this.shows().some(show => show.id === detail.id)
      ? 'Episodes'
      : 'Lessons';
  }

  protected courseLevelBadges(course: Course | CourseDetail): string[] {
    const labels: Record<CourseLevelSlug, string> = {
      beginner: 'Beginner',
      intermediate: 'Intermediate',
      advanced: 'Advanced',
    };
    const levelSlugs = (Object.keys(labels) as CourseLevelSlug[]).filter(level => {
      const levelData = course.levels?.[level];
      const configured = course.configured_levels ?? [];
      return Boolean(levelData?.enabled)
        || configured.some(slug => slug === level || slug.endsWith(`-${level}`));
    });
    return levelSlugs.map(level => course.levels?.[level]?.label ?? labels[level]);
  }

  protected toggleDescription(): void {
    this.descriptionExpanded.update(open => !open);
    this.syncDescriptionMotion();
  }

  protected isCardDescriptionExpanded(id: string | number): boolean {
    return this.cardDescriptionExpanded().has(id);
  }

  protected toggleCardDescription(id: string | number, event: Event): void {
    event.stopPropagation();
    this.cardDescriptionExpanded.update(expanded => {
      const next = new Set(expanded);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  private syncDescriptionMotion(): void {
    const requested = this.descriptionExpanded();
    if (requested) {
      if (this.descriptionCloseTimer !== undefined) {
        clearTimeout(this.descriptionCloseTimer);
        this.descriptionCloseTimer = undefined;
      }
      if (this.descriptionMotion() === 'closed' || this.descriptionMotion() === 'closing') {
        this.descriptionMotion.set('opening');
        requestAnimationFrame(() => {
          if (this.descriptionExpanded()) {
            this.descriptionMotion.set('open');
          }
        });
      }
      return;
    }

    if (this.descriptionMotion() === 'closed' || this.descriptionMotion() === 'closing') return;
    this.descriptionMotion.set('closing');
    this.descriptionCloseTimer = setTimeout(() => {
      this.descriptionCloseTimer = undefined;
      if (!this.descriptionExpanded()) {
        this.descriptionMotion.set('closed');
      }
    }, 600);
  }

  protected startWatching(course: Course): void {
    if (this.isLiveShow(course)) {
      this.openLiveShowDestination(course);
      return;
    }
    this.router.navigate(['/courses', course.id]);
  }

  protected openTrailer(course: Course | null = this.featured(), event?: Event): void {
    event?.stopPropagation();
    if (!course?.trailer_link) return;
    if (this.trailerCloseTimer !== undefined) {
      clearTimeout(this.trailerCloseTimer);
      this.trailerCloseTimer = undefined;
    }
    this.trailerClosing.set(false);
    this.trailerCourse.set(course);
    document.body.style.overflow = 'hidden';
    this.trailerOpen.set(false);
    requestAnimationFrame(() => requestAnimationFrame(() => this.trailerOpen.set(true)));
  }

  protected closeTrailer(): void {
    if (!this.trailerOpen()) return;
    this.trailerClosing.set(true);
    this.trailerOpen.set(false);
    this.trailerCloseTimer = setTimeout(() => {
      this.trailerClosing.set(false);
      this.trailerCourse.set(null);
      this.trailerCloseTimer = undefined;
      document.body.style.overflow = '';
    }, 650);
  }

  protected openCourse(course: Course, event?: Event): void {
    if (this.isLiveShow(course)) {
      this.openLiveShowDestination(course);
      return;
    }
    const source = event?.currentTarget instanceof HTMLElement
      ? event.currentTarget.closest('.style-card') as HTMLElement | null
      : null;
    this.navigateToCourse(course, source?.getBoundingClientRect());
  }

  private openLiveShowDestination(course: Course): void {
    if (this.isLiveNow(course)) {
      void this.router.navigate(['/live-stream-layout'], {
        queryParams: {
          liveTitle: course.title,
          liveShowId: String(course.id),
          vimeoLiveEventId: course.vimeo_live_event_id || undefined,
        },
      });
      return;
    }
    void this.router.navigate(['/live', String(course.id)]);
  }

  protected openCoursePreview(course: Course, event: Event): void {
    event.stopPropagation();
    if (this.coursePreviewCloseTimer !== undefined) {
      clearTimeout(this.coursePreviewCloseTimer);
      this.coursePreviewCloseTimer = undefined;
    }
    this.coursePreviewClosing.set(false);

    if (course.id < 0) {
      this.presentCoursePreview(this.syntheticCourseDetail(course));
      return;
    }

    this.coursesService.getCourse(course.id).subscribe({
      next: detail => this.presentCoursePreview(detail)
    });
  }

  private presentCoursePreview(detail: CourseDetail): void {
    this.coursePreviewDetail.set(detail);
    this.coursePreviewLevel.set(this.coursePreviewLevelOptions(detail)[0]?.slug ?? null);
    this.coursePreviewLevelMenuOpen.set(false);
    this.coursePreviewOpen.set(false);
    document.body.style.overflow = 'hidden';

    // Let the browser paint the mounted sheet in its closed position first.
    // Activating the open state in the next frame makes the transform animate
    // instead of appearing at its final position on insertion.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.coursePreviewDetail() === detail) {
        this.coursePreviewOpen.set(true);
      }
    }));
  }

  protected closeCoursePreview(): void {
    if (!this.coursePreviewDetail()) return;
    this.coursePreviewClosing.set(true);
    this.coursePreviewOpen.set(false);
    this.coursePreviewCloseTimer = setTimeout(() => {
      this.coursePreviewDetail.set(null);
      this.coursePreviewLevel.set(null);
      this.coursePreviewLevelMenuOpen.set(false);
      this.coursePreviewClosing.set(false);
      this.coursePreviewCloseTimer = undefined;
      document.body.style.overflow = '';
    }, 650);
  }

  protected openPreviewLesson(course: CourseDetail, lesson: Lesson, event: Event): void {
    event.stopPropagation();
    this.closeCoursePreview();
    this.router.navigate(['/courses', course.id, 'lessons', lesson.id]);
  }

  protected coursePreviewImageUrl(detail: CourseDetail): string {
    return detail.image
      ?? detail.landing_background
      ?? detail.thumbnail
      ?? `https://picsum.photos/seed/tcnexus-preview-${detail.id}/1200/675`;
  }

  protected coursePreviewLevelOptions(detail: CourseDetail): Array<{ slug: CourseLevelSlug; label: string }> {
    const labels: Record<CourseLevelSlug, string> = {
      beginner: 'Beginner',
      intermediate: 'Intermediate',
      advanced: 'Advanced',
    };
    const configured = detail.configured_levels ?? [];
    return (Object.keys(labels) as CourseLevelSlug[])
      .filter(slug => {
        const level = detail.levels?.[slug];
        return Boolean(level?.enabled)
          || configured.some(item => item === slug || item.endsWith(`-${slug}`));
      })
      .map(slug => ({ slug, label: detail.levels?.[slug]?.label ?? labels[slug] }));
  }

  protected coursePreviewSelectedLevel(detail: CourseDetail): CourseLevelSlug | null {
    const options = this.coursePreviewLevelOptions(detail);
    const selected = this.coursePreviewLevel();
    return options.some(option => option.slug === selected) ? selected : options[0]?.slug ?? null;
  }

  protected coursePreviewHeadingLabel(detail: CourseDetail): string {
    const selected = this.coursePreviewSelectedLevel(detail);
    return this.coursePreviewLevelOptions(detail).find(option => option.slug === selected)?.label
      ?? this.lessonListLabel(detail);
  }

  protected coursePreviewLessons(detail: CourseDetail): Lesson[] {
    const level = this.coursePreviewSelectedLevel(detail);
    return level ? detail.levels?.[level]?.lessons ?? detail.lessons : detail.lessons;
  }

  protected isPreviewLessonLocked(lesson: Lesson): boolean {
    return lesson.locked && !this.visitor.isPaidMember();
  }

  protected toggleCoursePreviewLevelMenu(): void {
    this.coursePreviewLevelMenuOpen.update(open => !open);
  }

  protected closeCoursePreviewLevelMenu(): void {
    this.coursePreviewLevelMenuOpen.set(false);
  }

  protected chooseCoursePreviewLevel(level: CourseLevelSlug): void {
    this.coursePreviewLevel.set(level);
    this.coursePreviewLevelMenuOpen.set(false);
  }

  protected courseTypeLabelForDetail(detail: CourseDetail): string {
    return this.isPlatformCourse(detail) ? 'Platform Course' : 'Trading Course';
  }

  private syntheticCourseDetail(course: Course): CourseDetail {
    const lessons: Lesson[] = Array.from({ length: 4 }, (_, index) => ({
      id: course.id * 100 - index,
      title: `${course.title} · Lesson ${index + 1}`,
      order: index + 1,
      tier: index === 0 ? 'free' : 'registered',
      course_id: course.id,
      thumbnail: this.thumbnailUrl(course, index),
      locked: false,
      excerpt: 'A guided platform lesson for this course.',
      video_url: null,
      tc_lens_timeline: [],
    }));

    return {
      id: course.id,
      title: course.title,
      content: course.excerpt,
      thumbnail: course.thumbnail,
      image: course.image,
      course_types: course.course_types,
      overview_link: course.overview_link,
      instructor: null,
      guest: null,
      lessons,
    };
  }

  /** Starts playback at the course's first lesson instead of opening the detail page. */
  protected playCourse(course: Course, event: Event): void {
    event.stopPropagation();

    this.coursesService.getCourse(course.id).subscribe({
      next: detail => {
        const firstLesson = detail.lessons[0];
        if (firstLesson) {
          this.router.navigate(['/courses', course.id, 'lessons', firstLesson.id], {
            queryParams: { restart: '1' }
          });
        }
      }
    });
  }

  protected toggleLessons(course: Course): void {
    if (this.lessonsOpen()) {
      this.closeLessons();
      return;
    }

    this.lessonsOpen.set(true);
    this.lessonsRevealed.set(false);
    const existing = this.featuredDetail();
    if (existing?.id === course.id) {
      this.revealLessons();
      return;
    }

    this.coursesService.getCourse(course.id).subscribe({
      next: detail => {
        if (this.featured()?.id !== detail.id || !this.lessonsOpen()) return;
        this.featuredDetail.set(detail);
        this.revealLessons();
      }
    });
  }

  protected closeLessons(): void {
    this.lessonsOpen.set(false);
    this.lessonsRevealed.set(false);
  }

  protected openLesson(lesson: Lesson): void {
    const course = this.featuredDetail();
    if (!course) return;
    this.router.navigate(['/courses', course.id, 'lessons', lesson.id]);
  }

  protected restartLesson(lesson: Lesson, event: Event): void {
    event.stopPropagation();
    const course = this.featuredDetail();
    if (!course) return;
    this.router.navigate(['/courses', course.id, 'lessons', lesson.id], {
      queryParams: { restart: '1' }
    });
  }

  protected lessonThumbnailUrl(lesson: Lesson): string {
    return lesson.thumbnail ?? `https://picsum.photos/seed/tcnexus-lesson-${lesson.id}/640/360`;
  }

  private revealLessons(): void {
    requestAnimationFrame(() => requestAnimationFrame(() => this.lessonsRevealed.set(true)));
  }

  protected openOverview(course: Course, event?: Event): void {
    event?.stopPropagation();
    this.overviewDialog()?.show(course.overview_link);
  }

  protected closeOverview(): void { this.overviewDialog()?.close(); }

  private navigateToCourse(course: Course, rect?: DOMRect): void {
    const track = this.track()?.nativeElement;
    if (track) {
      this.catalogScroll.save('animation-style-2', track.scrollLeft);
      this.writeSessionNumber(STYLE2_SCROLL_STORAGE_KEY, track.scrollLeft);
    }
    const featuredId = this.featured()?.id;
    if (featuredId !== undefined) {
      this.catalogScroll.save('animation-style-2-featured', featuredId);
    }
    if (rect) {
      this.transition.stage(
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        course.thumbnail ?? course.image ?? `https://picsum.photos/seed/tcnexus-style2-${course.id}/640/360`,
        'Trading Courses',
        'catalog',
        { scrollLeft: track?.scrollLeft ?? 0, featuredId: this.featured()?.id ?? 0 }
      );
    }
    this.leaving.set(true);
    this.pageExitTimer = setTimeout(() => this.router.navigate(this.mobileDetailRoute()
      ? ['/mobile-layout-1/courses', course.id]
      : ['/courses', course.id]), PAGE_EXIT_DURATION);
  }

  private restoreTradingCarouselPosition(): void {
    const track = this.track()?.nativeElement;
    const saved = this.pendingReturn?.style2State?.scrollLeft
      ?? this.readQueryNumber('style2Scroll')
      ?? this.readSessionNumber(STYLE2_SCROLL_STORAGE_KEY)
      ?? this.catalogScroll.get('animation-style-2');
    if (!track || saved === undefined) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    if (maxScroll > 0) {
      track.scrollLeft = Math.min(saved, maxScroll);
    }
  }

  private readSessionNumber(key: string): number | undefined {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored === null) return undefined;
      const value = Number(stored);
      return Number.isFinite(value) ? value : undefined;
    } catch {
      return undefined;
    }
  }

  private writeSessionNumber(key: string, value: number): void {
    try {
      sessionStorage.setItem(key, String(value));
    } catch {
      // Session storage can be unavailable in privacy-restricted browsers;
      // the in-memory CatalogScrollService remains the fallback.
    }
  }

  private readSessionValue(key: string): string | undefined {
    try {
      return sessionStorage.getItem(key) ?? undefined;
    } catch {
      return undefined;
    }
  }

  private writeSessionValue(key: string, value: string): void {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Session storage can be unavailable in privacy-restricted browsers.
    }
  }

  private readQueryNumber(key: string): number | undefined {
    const stored = this.route.snapshot.queryParamMap.get(key);
    if (stored === null) return undefined;
    const value = Number(stored);
    return Number.isFinite(value) ? value : undefined;
  }

  private startReturnAnimation(courseId: number): void {
    if (this.returnAnimationStarted) return;

    const background = document.querySelector<HTMLImageElement>('.style-featured__background img');
    if (background && !background.complete) {
      background.addEventListener('load', () => this.startReturnAnimation(courseId), { once: true });
      background.addEventListener('error', () => this.startReturnAnimation(courseId), { once: true });
      return;
    }

    this.returnAnimationStarted = true;
    const card = document.querySelector<HTMLElement>('.style-card[data-course-id="' + courseId + '"]');
    if (!card) {
      this.returnRevealed.set(true);
      this.returnOverlay.set(null);
      this.returning.set(false);
      return;
    }

    this.returnRect.set({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight });
    this.returnSettled.set(true);
    requestAnimationFrame(() => this.returnRect.set(this.rectFromElement(card)));
    setTimeout(() => this.returnRevealed.set(true), 260);
  }

  private rectFromElement(element: HTMLElement): MorphRect {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  }

  protected onReturnTransitionEnd(event: TransitionEvent): void {
    if (event.propertyName !== 'width') return;
    this.returnOverlay.set(null);
    this.returning.set(false);
    this.returnSettled.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.trailerOpen()) {
      this.closeTrailer();
      return;
    }
    if (this.overviewUrl()) {
      this.closeOverview();
      return;
    }
    if (this.coursePreviewDetail()) {
      this.closeCoursePreview();
      return;
    }
    if (this.charactersOpen()) {
      this.closeCharacters();
      return;
    }
    if (this.lessonsOpen()) this.closeLessons();
  }

  protected thumbnailUrl(course: Course, index: number): string {
    return (this.preferMobileMedia() ? course.mobile_thumbnail : null)
      ?? course.thumbnail
      ?? course.image
      ?? `https://picsum.photos/seed/tcnexus-showcase-${String(index + 1).padStart(2, '0')}/640/360`;
  }

  protected featuredImageUrl(course: Course): string {
    if (this.preferMobileMedia()) {
      return this.mobileFeaturedImageUrl(course);
    }
    return this.featuredImageOverrides()[course.title]
      ?? course.landing_background
      ?? (course.title === 'The Primer' ? STYLE3_FEATURED_IMAGE_URL : null)
      ?? course.image
      ?? course.thumbnail
      ?? STYLE3_FEATURED_IMAGE_URL;
  }

  private mobileFeaturedImageUrl(course: Course): string {
    return course.mobile_landing_background
      ?? course.mobile_image
      ?? course.landing_background
      ?? course.image
      ?? course.thumbnail
      ?? '';
  }

  private filterFeaturedItems(items: Course[]): Course[] {
    const now = this.countdownNow();
    const filtered = items
      .filter(item => !this.isLiveShow(item) || !this.hasLiveShowEnded(item, now))
      .filter(item => this.isLiveShow(item) || !this.preferMobileMedia() || Boolean(this.mobileFeaturedImageUrl(item)))
      .filter((item, index, all) => all.findIndex(candidate => candidate.id === item.id) === index);
    const activeLiveShow = filtered.find(item => this.isLiveNow(item));
    if (activeLiveShow) return [activeLiveShow, ...filtered.filter(item => item.id !== activeLiveShow.id)];
    const nearestLiveShow = filtered
      .filter(item => this.isLiveShow(item))
      .map(item => ({ item, start: this.liveShowStartTimestamp(item) }))
      .filter((entry): entry is { item: Course; start: number } => entry.start !== null && entry.start > Date.now())
      .sort((a, b) => a.start - b.start)[0]?.item;
    return nearestLiveShow
      ? [nearestLiveShow, ...filtered.filter(item => item.id !== nearestLiveShow.id)]
      : filtered;
  }

  private refreshFeaturedAfterLiveShowEnd(): void {
    const featured = this.featured();
    if (!featured || !this.isLiveShow(featured) || !this.hasLiveShowEnded(featured, this.countdownNow())) return;
    const replacement = this.featuredItems()[0] ?? null;
    this.featured.set(replacement);
    this.featuredIndex.set(0);
    this.featuredDetail.set(null);
  }

  protected featuredTitleImageUrl(course: Course): string | null {
    if (this.hideFeaturedTitleImage()) return null;
    return this.featuredTitleImageOverrides()[course.title]
      ?? (this.preferMobileMedia() ? course.mobile_title_image : null)
      ?? course.title_image
      ?? null;
  }

  protected personPhotoUrl(person: Person): string {
    return person.photo || profilePlaceholderUrl(person.id);
  }

  protected people(value: Person | Person[]): Person[] {
    return Array.isArray(value) ? value : [value];
  }

  protected onImageError(event: Event): void {
    (event.currentTarget as HTMLImageElement).style.display = 'none';
  }

  protected onFeaturedImageError(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    // Mobile featured slides must never fall back to a random stock image.
    // A course without usable mobile artwork is simply not shown as a slide.
    if (this.preferMobileMedia()) {
      image.style.display = 'none';
      return;
    }
    if (image.dataset['fallbackApplied']) {
      image.style.display = 'none';
      return;
    }
    image.dataset['fallbackApplied'] = 'true';
    image.src = 'https://picsum.photos/seed/tcnexus-featured-fallback/1600/900';
  }

  protected onCardEnter(event: MouseEvent, kind: CarouselKind = 'trading'): void {
    const card = event.currentTarget as HTMLElement;
    const viewport = (kind === 'live' ? this.liveTrack() : kind === 'shows' ? this.showsTrack() : kind === 'platform' ? this.platformTrack() : this.track())?.nativeElement.getBoundingClientRect();
    if (!viewport) return;
    card.classList.toggle('style-card--edge-left', card.getBoundingClientRect().left <= viewport.left + 64);
    card.classList.toggle('style-card--edge-right', card.getBoundingClientRect().right >= viewport.right - 64);

  }

  protected onCardLeave(): void {
    // Keep the edge origin on the card through its scale-down transition.
    // Removing it here makes the card jump back to center before it shrinks.
  }

  @HostListener('wheel', ['$event'])
  protected redirectCarouselWheel(event: WheelEvent): void {
    const target = event.target;
    if (
      !(target instanceof Element)
      || !target.closest('.style-carousel__track')
      || Math.abs(event.deltaY) <= Math.abs(event.deltaX)
    ) return;
    event.preventDefault();
    window.scrollBy({ top: event.deltaY, behavior: 'auto' });
  }

  private measureEdges(kind: CarouselKind = 'trading'): void {
    const track = (kind === 'live' ? this.liveTrack() : kind === 'shows' ? this.showsTrack() : kind === 'platform' ? this.platformTrack() : this.track())?.nativeElement;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const edges = {
      atStart: track.scrollLeft <= 1,
      atEnd: maxScroll <= 1 || track.scrollLeft >= maxScroll - 1,
    };
    (kind === 'live' ? this.liveEdges : kind === 'shows' ? this.showsEdges : kind === 'platform' ? this.platformEdges : this.edges).set(edges);
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.style-card'));
    const cardsPerPage = this.cardsPerPage(track);
    const pageTargets = this.carouselPageTargets(track, cards, cardsPerPage);
    let currentPage = 0;
    pageTargets.forEach((target, index) => {
      if (target <= track.scrollLeft + 2) currentPage = index;
    });
    this.pageIndex[kind].set(currentPage);
    this.updateNavigationOverlay(kind);
    this.updateArtworkHeight(kind);
  }

  private updateNavigationOverlay(kind: CarouselKind): void {
    const carousel = (kind === 'live' ? this.liveCarousel() : kind === 'shows' ? this.showsCarousel() : kind === 'platform' ? this.platformCarousel() : this.carousel())?.nativeElement;
    const track = (kind === 'live' ? this.liveTrack() : kind === 'shows' ? this.showsTrack() : kind === 'platform' ? this.platformTrack() : this.track())?.nativeElement;
    if (!carousel || !track) return;

    const trackRect = track.getBoundingClientRect();
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.style-card'));
    const partialCard = cards.find(card => {
      const cardRect = card.getBoundingClientRect();
      return cardRect.left < trackRect.right && cardRect.right > trackRect.right;
    });
    const partialCardOnLeft = cards.find(card => {
      const cardRect = card.getBoundingClientRect();
      return cardRect.left < trackRect.left && cardRect.right > trackRect.left;
    });

    if (partialCard) {
      const partialCardRect = partialCard.getBoundingClientRect();
      carousel.style.setProperty('--nav-partial-width', `${Math.max(0, trackRect.right - partialCardRect.left)}px`);
    } else {
      carousel.style.removeProperty('--nav-partial-width');
    }

    if (partialCardOnLeft) {
      const partialCardRect = partialCardOnLeft.getBoundingClientRect();
      carousel.style.setProperty('--nav-prev-width', `${Math.max(0, partialCardRect.right - trackRect.left)}px`);
    } else {
      carousel.style.removeProperty('--nav-prev-width');
    }
  }

  private updateArtworkHeight(kind: CarouselKind = 'trading'): void {
    const carousel = (kind === 'live' ? this.liveCarousel() : kind === 'shows' ? this.showsCarousel() : kind === 'platform' ? this.platformCarousel() : this.carousel())?.nativeElement;
    const track = (kind === 'live' ? this.liveTrack() : kind === 'shows' ? this.showsTrack() : kind === 'platform' ? this.platformTrack() : this.track())?.nativeElement;
    const art = track?.querySelector<HTMLElement>('.style-card__art');
    if (carousel && art) {
      // Use layout height rather than the transformed visual bounds. The
      // first card scales from its left edge, and measuring its bounding box
      // while hovered would make the navigation column grow with the card.
      carousel.style.setProperty('--art-height', `${art.offsetHeight}px`);
    }
  }
}
