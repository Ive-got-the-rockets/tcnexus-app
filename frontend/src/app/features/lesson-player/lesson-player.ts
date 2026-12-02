import { Location } from '@angular/common';
import { Component, ElementRef, Injector, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { courseForLesson } from './course-lesson-selection';
import Plyr from 'plyr';
import { workspaceEntryUrl } from './local-layout-one';
import { closeDestinationQuery, resumeTimeFromQuery } from './lesson-route-state';

import { AccessService } from '../../core/access.service';
import { AuthModalService } from '../../core/auth-modal.service';
import { CoursesService } from '../../core/courses.service';
import { AccessCheckResult, CourseDetail, Lesson } from '../../core/models';
import { isAnonymousFreeLimitReached, isFinalFreeLesson } from '../../core/registration-settings';
import { VisitorService } from '../../core/visitor.service';
import { WatchProgressService } from '../../core/watch-progress.service';
import { buildTcLensUrl } from './tc-lens-url';
import { TcLensHostBridge } from './tc-lens-host-bridge';
import { TcLensConnection } from './tc-lens-connection';
import { TcLensAutoOpen } from './tc-lens-auto-open';
import { launchXrayPopup } from './xray-popup';
import { enhanceVolumeControl } from './volume-control';
import { hasExceededDragThreshold, resizeFloatingWindow, type ResizeDirection } from './xray-window-geometry';

type PageStatus = 'loading' | 'error' | 'blocked' | 'ready';

/**
 * Should match whatever's baked into the scrub-forward/backward icon art
 * below. The icons currently supplied show "10" — this is set to 15 to
 * match the reference site's spec, so the glyph and the actual seek amount
 * are mismatched until a "15" icon variant is supplied.
 */
const SEEK_TIME = 15;
/** How far from the end the "up next" card appears, and how long its countdown runs. */
const UP_NEXT_WINDOW_SECONDS = 10;
const UP_NEXT_COUNTDOWN_SECONDS = 10;

// X-Ray: ported from the reference theme's functions.php (tcnexus_course_page_inline_player).
// Mirrors Amazon's X-Ray — shrinks the video into the top-left of the screen
// while a panel slides in from the right and a bar slides up from the
// bottom, so the video scales down proportionally on both axes instead of
// just getting squeezed narrower. The reference itself leaves the panel/bar
// content undecided ("still being decided") — the panel just lazy-loads
// XRAY_PANEL_URL in an iframe, and the bottom bar is an empty placeholder.
// iPhone 16 Pro Max CSS viewport width.
const XRAY_PANEL_WIDTH = 440;
const XRAY_BOTTOM_BAR_HEIGHT = 180;
const XRAY_PANEL_URL = 'https://app.tradecheetah.com';
const XRAY_PANEL_ORIGIN = new URL(XRAY_PANEL_URL).origin;

interface FillRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface XrayFloatGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
}

const XRAY_FLOAT_STORAGE_KEY = 'tcnexus-xray-float-geometry';
const XRAY_FLOAT_MIN_WIDTH = 320;
const XRAY_FLOAT_MIN_HEIGHT = 180;
const XRAY_FLOAT_DEFAULT_WIDTH = 520;
const XRAY_FLOAT_DEFAULT_HEIGHT = 292;

function computeFillRect(reserveRight: number, reserveBottom: number, constrainHeight = true): FillRect {
  const vw = window.innerWidth - reserveRight;
  const vh = window.innerHeight - reserveBottom;
  const width = Math.max(0, constrainHeight ? Math.min(vw, (vh * 16) / 9) : vw);
  const height = (width * 9) / 16;
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

interface DockedXrayLayout {
  rect: FillRect;
  bottomBarHeight: number;
  panelRightInset: number;
  bottomBarRightInset: number;
}

function computeDockedXrayLayout(reserveRight: number, minimumBottomBarHeight: number): DockedXrayLayout {
  const availableWidth = Math.max(0, window.innerWidth - reserveRight);
  const availableHeight = Math.max(0, window.innerHeight - minimumBottomBarHeight);
  const videoWidth = Math.min(availableWidth, (availableHeight * 16) / 9);
  const videoHeight = (videoWidth * 9) / 16;
  const groupLeft = Math.max(0, (window.innerWidth - videoWidth - reserveRight) / 2);

  return {
    rect: {
      left: groupLeft,
      top: 0,
      width: videoWidth,
      height: videoHeight
    },
    bottomBarHeight: Math.max(minimumBottomBarHeight, window.innerHeight - videoHeight),
    panelRightInset: groupLeft,
    bottomBarRightInset: groupLeft + reserveRight
  };
}

interface VimeoRef {
  id: string;
  hash: string | null;
}

/**
 * Lessons store a Vimeo URL, or just the bare id (optionally "id/hash" for an
 * unlisted share link), in `video_url`. Split apart rather than kept as one
 * string because the two places that need it want different shapes:
 * the *first* load has to go through `data-plyr-embed-id`/`-embed-hash`
 * attributes on the target element (Plyr's constructor only recognizes a
 * plain `<div>` as a vimeo embed if those are already present — hand it a
 * blank div and it bails out with "Setup failed: Invalid provider" before
 * doing anything, which is why the player was rendering solid black), while
 * a later lesson-to-lesson swap goes through Plyr's `source` setter instead,
 * which wants id/hash recombined into one `src` string (see vimeoSrcForSwap).
 */
function parseVimeoRef(raw: string): VimeoRef {
  const match = raw.match(/(?:vimeo\.com\/(?:video\/)?)?(\d+)(?:\/([0-9a-z]+))?/i);
  return match ? { id: match[1], hash: match[2] ?? null } : { id: raw, hash: null };
}

function vimeoSrcForSwap(ref: VimeoRef): string {
  return ref.hash ? `video/${ref.id}/${ref.hash}` : ref.id;
}

/**
 * Swapped in for a few of Plyr's default sprite icons after the controls
 * render — custom art supplied for this project (scrub 10s back/forward with
 * the seek time baked into the glyph, and a sharper fullscreen
 * expand/minimize pair, plus outline volume/settings icons picked from the
 * icon-picker artifact). Only the viewBox + inner shapes are set here —
 * fill/stroke live in styles.scss instead of as attributes here, since
 * Plyr's own `.plyr__control svg { fill: currentColor }` CSS rule always
 * wins over a plain `fill`/`stroke` attribute regardless of specificity
 * (that mismatch is what made the outline icons render solid at first).
 */
interface CustomIcon {
  selector: string;
  viewBox: string;
  markup: string;
}

const CUSTOM_ICONS: Record<string, CustomIcon> = {
  rewind: {
    selector: '[data-plyr="rewind"] svg',
    viewBox: '0 0 49.59 53.12',
    markup: `
      <path d="M0,28.32c0,13.67,11.13,24.8,24.8,24.8s24.79-11.13,24.79-24.8c0-12.51-9.32-22.9-21.38-24.56V0s-8.26,5.02-8.26,5.02l8.26,4.65v-3.9c10.96,1.65,19.38,11.14,19.38,22.55,0,12.57-10.22,22.8-22.79,22.8S2,40.89,2,28.32c0-7.72,3.86-14.56,9.75-18.67l-1.44-1.44C4.07,12.72,0,20.06,0,28.32Z"/>
      <path d="M21.53,22.76v13.1h-1.64v-11.55h-.09l-3.16,2.35v-1.79l2.85-2.1h2.05Z"/>
      <path d="M28.35,36.03c-.77,0-1.46-.15-2.07-.45s-1.1-.71-1.46-1.24c-.36-.53-.56-1.12-.59-1.79h1.62c.04.39.17.73.4,1.04s.53.54.89.72c.37.17.77.26,1.21.26.53,0,1-.12,1.41-.37.41-.25.74-.59.97-1.02s.35-.93.35-1.48-.12-1.07-.37-1.51-.58-.79-1.01-1.05-.91-.38-1.46-.38c-.4,0-.81.06-1.23.19s-.75.29-1.01.49l-1.56-.19.77-6.49h6.89v1.47h-5.48l-.45,3.82h.07c.27-.22.61-.41,1.02-.55s.84-.22,1.29-.22c.6,0,1.15.11,1.66.33.51.22.95.52,1.32.92s.67.86.88,1.39c.21.53.31,1.12.31,1.75,0,.84-.19,1.58-.57,2.24-.38.66-.89,1.17-1.55,1.55-.66.38-1.41.57-2.25.57Z"/>
    `
  },
  fastForward: {
    selector: '[data-plyr="fast-forward"] svg',
    viewBox: '0 0 49.59 53.12',
    markup: `
      <path d="M49.59,28.32c0,13.67-11.13,24.8-24.8,24.8S0,41.99,0,28.32C0,15.81,9.32,5.42,21.38,3.76V0l8.26,5.02-8.26,4.65v-3.9C10.42,7.42,2,16.91,2,28.32c0,12.57,10.22,22.8,22.79,22.8s22.8-10.23,22.8-22.8c0-7.72-3.86-14.56-9.75-18.67l1.44-1.44c6.24,4.51,10.31,11.85,10.31,20.11Z"/>
      <path d="M20.6,22.76v13.1h-1.64v-11.55h-.09l-3.16,2.35v-1.79l2.85-2.1h2.05Z"/>
      <path d="M27.42,36.03c-.77,0-1.46-.15-2.07-.45s-1.1-.71-1.46-1.24c-.36-.53-.56-1.12-.59-1.79h1.62c.04.39.17.73.4,1.04s.53.54.89.72c.37.17.77.26,1.21.26.53,0,1-.12,1.41-.37.41-.25.74-.59.97-1.02s.35-.93.35-1.48-.12-1.07-.37-1.51-.58-.79-1.01-1.05-.91-.38-1.46-.38c-.4,0-.81.06-1.23.19s-.75.29-1.01.49l-1.56-.19.77-6.49h6.89v1.47h-5.48l-.45,3.82h.07c.27-.22.61-.41,1.02-.55s.84-.22,1.29-.22c.6,0,1.15.11,1.66.33.51.22.95.52,1.32.92s.67.86.88,1.39c.21.53.31,1.12.31,1.75,0,.84-.19,1.58-.57,2.24-.38.66-.89,1.17-1.55,1.55-.66.38-1.41.57-2.25.57Z"/>
    `
  },
  fullscreenEnter: {
    selector: '[data-plyr="fullscreen"] svg.icon--not-pressed',
    viewBox: '0 0 15.59 15.79',
    markup: `
      <polygon points="3.43 13.79 5.74 13.79 5.74 15.79 0 15.79 0 10.05 2 10.05 2 12.38 6.65 7.73 8.07 9.15 3.43 13.79"/>
      <polygon points="15.59 0 15.59 5.74 13.59 5.74 13.59 3.41 9.48 7.52 8.07 6.1 12.17 2 9.85 2 9.85 0 15.59 0"/>
    `
  },
  fullscreenExit: {
    selector: '[data-plyr="fullscreen"] svg.icon--pressed',
    viewBox: '0 0 17.14 17.14',
    markup: `
      <polygon points="12.5 6.06 14.81 6.06 14.81 8.06 9.07 8.06 9.07 2.32 11.07 2.32 11.07 4.65 15.72 0 17.14 1.42 12.5 6.06"/>
      <polygon points="7.52 9.62 7.52 15.36 5.52 15.36 5.52 13.03 1.41 17.14 0 15.72 4.1 11.62 1.78 11.62 1.78 9.62 7.52 9.62"/>
    `
  },
  // Picked from the icon-picker artifact: Volume #1, Settings #3.
  volumeUnmuted: {
    selector: '[data-plyr="mute"] svg.icon--not-pressed',
    viewBox: '0 0 24 24',
    markup: `
      <path d="M4 9v6h4l5 4V5L8 9H4z"/>
      <path d="M16.5 8.5a5 5 0 0 1 0 7"/>
      <path d="M19 6a8.5 8.5 0 0 1 0 12"/>
    `
  },
  // Picked from the icon-picker artifact: Volume #4 (muted counterpart to #1).
  volumeMuted: {
    selector: '[data-plyr="mute"] svg.icon--pressed',
    viewBox: '0 0 24 24',
    markup: `
      <path d="M4 9v6h4l5 4V5L8 9H4z"/>
      <path d="M16 10l4.5 4.5M20.5 10 16 14.5"/>
    `
  },
  // The dot classes (tcn-dot--1/2/3) are targeted in styles.scss to shift
  // sideways instead of the icon rotating 90deg — Plyr's default active-state
  // treatment for [aria-expanded="true"], which doesn't suit a sliders icon.
  settings: {
    selector: '[data-plyr="settings"] svg',
    viewBox: '0 0 24 24',
    markup: `
      <path d="M4 6h16M4 12h16M4 18h16"/>
      <circle class="tcn-dot tcn-dot--1" cx="8" cy="6" r="1.8" fill="currentColor" stroke="none"/>
      <circle class="tcn-dot tcn-dot--2" cx="16" cy="12" r="1.8" fill="currentColor" stroke="none"/>
      <circle class="tcn-dot tcn-dot--3" cx="10" cy="18" r="1.8" fill="currentColor" stroke="none"/>
    `
  }
};

@Component({
  selector: 'app-lesson-player',
  imports: [RouterLink],
  templateUrl: './lesson-player.html',
  styleUrl: './lesson-player.scss'
})
export class LessonPlayerPage implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly coursesService = inject(CoursesService);
  private readonly accessService = inject(AccessService);
  protected readonly authModal = inject(AuthModalService);
  private readonly watchProgress = inject(WatchProgressService);
  private readonly injector = inject(Injector);
  private readonly visitor = inject(VisitorService);

  protected readonly status = signal<PageStatus>('loading');
  protected readonly course = signal<CourseDetail | null>(null);
  protected readonly lesson = signal<Lesson | null>(null);
  protected readonly nextLesson = signal<Lesson | null>(null);
  protected readonly remainingLessons = computed(() => {
    const course = this.course();
    const lesson = this.lesson();
    if (!course || !lesson) return [];
    return course.lessons.filter(item => item.order > lesson.order);
  });
  /** Set only when status() === 'blocked' — drives which message/action shows. */
  protected readonly accessResult = signal<AccessCheckResult | null>(null);

  /** Content inside the panel/bottom bar is still undefined in the reference too — see the XRAY_* constants' comment. */
  protected readonly xrayOpen = signal(false);
  protected readonly xrayDetached = signal(false);
  private xrayPanel: HTMLElement | null = null;
  private xrayFrame: HTMLIFrameElement | null = null;
  private xrayBottomBar: HTMLElement | null = null;
  private xrayResizeObserver: ResizeObserver | null = null;
  private xrayDragCleanup: (() => void) | null = null;
  private volumeControlCleanup: (() => void) | null = null;
  private xrayPopup: Window | null = null;
  private tcLensBridge: TcLensHostBridge | null = null;
  private tcLensConnection: TcLensConnection | null = null;
  private tcLensPopupConnection: TcLensConnection | null = null;
  private tcLensBridgeLessonId: number | null = null;
  private tcLensSessionActive = false;
  private readonly tcLensAutoOpen = new TcLensAutoOpen();
  private tcLensSeekPending = false;
  private tcLensStatus: HTMLElement | null = null;
  private readonly onResize = (): void => {
    if (this.xrayOpen()) {
      this.placeXray();
      this.scheduleXrayPlacement();
    }
  };

  protected readonly upNextVisible = signal(false);
  protected readonly upNextFillPercent = signal(0);
  protected readonly upNextSecondsLeft = signal(UP_NEXT_COUNTDOWN_SECONDS);

  /**
   * Bound onto the embed div's data-plyr-embed-id/-hash attributes so
   * Plyr's constructor recognizes it as a vimeo embed the very first time
   * it renders — see the comment on parseVimeoRef above for why this can't
   * just go through the source setter like every later lesson does.
   */
  private readonly currentVimeoRef = computed<VimeoRef | null>(() => {
    const url = this.lesson()?.video_url;
    return url ? parseVimeoRef(url) : null;
  });
  protected readonly embedId = computed(() => this.currentVimeoRef()?.id ?? null);
  protected readonly embedHash = computed(() => this.currentVimeoRef()?.hash ?? null);

  private readonly playerWrap = viewChild<ElementRef<HTMLDivElement>>('playerWrap');
  private readonly embedEl = viewChild<ElementRef<HTMLDivElement>>('embedEl');

  private player: Plyr | null = null;
  private upNextTriggered = false;
  private upNextDismissed = false;
  private countdownFrame: number | null = null;
  private timelinePreviousTime = -1;
  private readonly pendingStart = signal<{ lesson: Lesson; restart: boolean } | null>(null);
  private readonly pendingChoice = signal<{ course: CourseDetail; lesson: Lesson; restart: boolean } | null>(null);
  private requestedResumeTime: number | null = null;

  constructor() {
    // Subscribed (not just read once from the snapshot): navigating from one
    // lesson to the next re-uses this same route config, just with a new
    // :lessonId, so Angular reuses this component instance instead of
    // recreating it — paramMap is what actually notifies us that happened.
    this.route.paramMap.subscribe((params) => {
      const courseId = Number(params.get('id'));
      const lessonId = Number(params.get('lessonId'));
      // ?restart=1 (set by the course-detail page's restart-from-beginning
      // button) skips resuming from saved progress for this one navigation.
      const restart = this.route.snapshot.queryParamMap.get('restart') === '1';
      this.requestedResumeTime = resumeTimeFromQuery(this.route.snapshot.queryParamMap.get('resume'));
      this.loadLesson(courseId, lessonId, restart);
    });

    effect(() => {
      if (!this.authModal.isOpen() && this.pendingStart()) {
        const pending = this.pendingStart();
        // The registration popup contains its own offer stage. Dismissing it
        // resumes this allowed lesson without opening the legacy warning.
        if (pending) this.startDeferredLesson(pending.lesson, pending.restart);
		} else if (!this.authModal.isOpen() && this.pendingChoice()) {
			// The registration popup now replaces the retired register-or-upgrade
			// choice. Only retry this blocked lesson after registration succeeds;
			// closing the popup leaves the visitor on the normal blocked screen.
        const pending = this.pendingChoice();
        this.pendingChoice.set(null);
			if (pending && this.visitor.isRegistered()) this.checkAccessAndProceed(pending.course, pending.lesson, pending.restart);
      } else if (!this.authModal.isOpen() && this.status() === 'blocked') {
			// A dismissed registration popup should leave the viewer on the blocked
			// state instead of immediately reopening it in a loop.
			if (this.authModal.mode() === 'register' && !this.visitor.isRegistered()) return;
        const course = this.course();
        const lesson = this.lesson();
        if (course && lesson) this.checkAccessAndProceed(course, lesson, false);
      }
    });

    window.addEventListener('resize', this.onResize, { passive: true });
  }

  ngOnDestroy(): void {
    this.volumeControlCleanup?.();
    this.xrayPopup?.close();
    this.xrayPopup = null;
    this.cancelCountdown();
    window.removeEventListener('resize', this.onResize);
    this.xrayResizeObserver?.disconnect();
    this.xrayDragCleanup?.();
    if (this.tcLensSessionActive) this.tcLensBridge?.close(this.player?.currentTime ?? 0);
    this.tcLensBridge?.dispose();
    this.tcLensConnection?.dispose();
    this.tcLensPopupConnection?.dispose();
    this.player?.destroy();
  }

  private resetTcLensTimeline(): void {
    if (this.tcLensSessionActive) this.tcLensBridge?.close(this.player?.currentTime ?? 0);
    this.tcLensBridge?.dispose();
    this.tcLensBridge = null;
    this.tcLensBridgeLessonId = null;
    this.tcLensSessionActive = false;
    this.tcLensSeekPending = false;
    this.timelinePreviousTime = -1;
    this.tcLensAutoOpen.reset();
  }

  private loadLesson(courseId: number, lessonId: number, restart: boolean): void {
    this.tcLensPopupConnection?.dispose();
    this.tcLensPopupConnection = null;
    this.xrayPopup?.close();
    this.xrayPopup = null;
    const isFirstLoad = this.player === null;
    if (isFirstLoad) {
      this.status.set('loading');
    }
    this.resetUpNext();

    this.coursesService.getCourse(courseId).subscribe({
      next: (course) => {
        course = courseForLesson(course, lessonId, this.route.snapshot.queryParamMap.get('level'));
        const lesson = course.lessons.find((l) => l.id === lessonId) ?? null;
        if (!lesson) {
          this.status.set('error');
          return;
        }
        this.checkAccessAndProceed(course, lesson, restart);
      },
      error: () => this.status.set('error')
    });
  }

  /**
   * The client-side `locked` flag on a Lesson is just a UI hint for the
   * lesson list — this is the actual gate, checked the same way the real
   * backend enforces it server-side (tier, free-view limit). Shared between
   * the initial navigation and the post-registration retry above.
   */
  private checkAccessAndProceed(course: CourseDetail, lesson: Lesson, restart: boolean): void {
    if (this.lesson()?.id !== lesson.id || restart) {
      this.resetTcLensTimeline();
    }
    this.accessService.checkAccess(lesson.id).subscribe({
      next: (access) => {
        this.accessResult.set(access);

        if (!access.granted) {
          if (isAnonymousFreeLimitReached(access, this.visitor.isRegistered())) {
            this.pendingChoice.set({ course, lesson, restart });
            if (!this.player) this.status.set('blocked');
			this.authModal.open('register');
            return;
          }
          this.course.set(course);
          this.lesson.set(lesson);
          this.status.set('blocked');
          return;
        }

        this.course.set(course);
        this.lesson.set(lesson);
        const next = course.lessons.find((l) => l.order === lesson.order + 1) ?? null;
        this.nextLesson.set(next);

        if (isFinalFreeLesson(access, this.visitor.isRegistered())) {
          this.pendingStart.set({ lesson, restart });
          this.status.set('loading');
          this.authModal.open('register');
          return;
        }

        this.status.set('ready');

        if (this.player) {
          this.swapSource(lesson, restart);
        } else {
          afterNextRender(() => this.initPlayer(lesson, restart), { injector: this.injector });
        }
      },
      error: () => this.status.set('error')
    });
  }

  protected openRegister(): void {
    this.authModal.open('register');
  }

  private startDeferredLesson(lesson: Lesson, restart: boolean): void {
    this.pendingStart.set(null);
    this.status.set('ready');
    if (this.player) {
      this.swapSource(lesson, restart);
    } else {
      afterNextRender(() => this.initPlayer(lesson, restart), { injector: this.injector });
    }
  }

  private initPlayer(lesson: Lesson, restart: boolean): void {
    const embedElRef = this.embedEl();
    if (!embedElRef || !lesson.video_url) return;

    this.player = new Plyr(embedElRef.nativeElement, {
      controls: ['rewind', 'play', 'fast-forward', 'progress', 'current-time', 'duration', 'mute', 'volume', 'settings', 'fullscreen'],
      // 'loop' is deliberately omitted — Plyr 3.8.4 has its loop-menu builder
      // commented out in the library source itself, so it can never render
      // anything regardless of what's listed here.
      settings: ['speed'],
      seekTime: SEEK_TIME,
      tooltips: { controls: false, seek: false },
      fullscreen: { enabled: true, fallback: true },
      keyboard: { focused: true, global: true },
      storage: { enabled: false },
      // Plyr's own click-to-play (on by default) listens on .plyr itself —
      // a closer ancestor than addClickToggleOverlay()'s listener on
      // .player-wrap — and fires for any click landing inside
      // .plyr__video-wrapper. Once the iframe pointer-events:none fix let
      // clicks fall through to .plyr__video-embed (inside that wrapper),
      // both handlers started firing for the same click and toggling twice
      // — net no change, which looked exactly like clicking did nothing.
      // Disabled here since addClickToggleOverlay() already handles this
      // correctly for a cross-origin embed; having both active is what
      // caused the cancel-out, not a coincidence.
      clickToPlay: false,
      // Turns off Vimeo's own chrome (byline/portrait/title/native controls)
      // so only Plyr's UI shows — same block the reference theme used.
      vimeo: {
        byline: false,
        portrait: false,
        title: false,
        controls: false
      },
      i18n: {
        rewind: `Rewind ${SEEK_TIME}s`,
        play: 'Play',
        pause: 'Pause',
        fastForward: `Forward ${SEEK_TIME}s`,
        seek: 'Seek',
        played: 'Played',
        buffered: 'Buffered',
        currentTime: 'Current time',
        duration: 'Duration',
        volume: 'Volume',
        mute: 'Mute',
        unmute: 'Unmute',
        enterFullscreen: 'Enter fullscreen',
        exitFullscreen: 'Exit fullscreen',
        settings: 'Settings',
        speed: 'Speed',
        normal: 'Normal'
      }
    });

    this.player.on('ready', () => {
      this.applyCustomIcons();
      this.restructureControls();
      this.buildXrayPanel();
      this.tcLensAutoOpen.reset(this.player?.currentTime ?? 0);
      this.addClickToggleOverlay();
      this.notifyWorkspace('ready');
    });
    this.player.on('timeupdate', () => this.handleTimeUpdate());
    this.player.on('seeking', () => {
      this.tcLensSeekPending = true;
    });
    this.player.on('seeked', () => {
      this.notifyWorkspace('seek');
      this.tcLensAutoOpen.seek(this.player?.currentTime ?? 0);
      if (this.tcLensSessionActive && this.tcLensBridge) {
        const currentTime = this.player?.currentTime ?? 0;
        this.tcLensBridge.seek(currentTime);
        this.timelinePreviousTime = currentTime;
      }
      this.tcLensSeekPending = false;
    });
    this.player.on('ended', () => this.handleEnded());
    // Native fullscreen re-parents rendering to .plyr itself, so the fill
    // rect (and which element it applies to) has to be recomputed on every
    // transition in or out of it — see placeXray().
    this.player.on('enterfullscreen', () => {
      this.lockMobileLandscape();
      this.scheduleXrayPlacement();
    });
    this.player.on('exitfullscreen', () => {
      this.unlockMobileOrientation();
      this.scheduleXrayPlacement();
    });

    // No initial setSource() call here — the div's data-plyr-embed-id/-hash
    // attributes (bound to embedId()/embedHash() in the template) already
    // told the constructor above which video to load.
    // No play() call here — see applyResumeTime's comment for why it has to
    // happen there instead of immediately after construction.
    this.player.once('timeupdate', () => this.applyResumeTime(lesson, restart));
  }

  private lockMobileLandscape(): void {
    if (window.matchMedia('(max-width: 900px)').matches && screen.orientation?.lock) {
      void screen.orientation.lock('landscape').catch(() => undefined);
    }
  }

  private unlockMobileOrientation(): void {
    if (window.matchMedia('(max-width: 900px)').matches && screen.orientation?.unlock) {
      screen.orientation.unlock();
    }
  }

  /** Only used for lesson-to-lesson swaps on an already-initialized player — see parseVimeoRef's comment. */
  private swapSource(lesson: Lesson, restart: boolean): void {
    if (!this.player || !lesson.video_url) return;
    this.player.source = {
      type: 'video',
      title: lesson.title,
      sources: [{ src: vimeoSrcForSwap(parseVimeoRef(lesson.video_url)), provider: 'vimeo' }]
    };
    // No play() call here either, for the same reason as initPlayer() — see
    // applyResumeTime.
    this.player.once('timeupdate', () => this.applyResumeTime(lesson, restart));
  }

  /**
   * Fires off Plyr's 'timeupdate' event (the *first* one, via .once() —
   * see initPlayer/swapSource), not 'loadedmetadata' or 'durationchange'.
   * Both of those were tried and both were wrong, for opposite reasons —
   * confirmed by instrumenting with real console logging rather than
   * reasoning from source alone (see plyr's actual source below for why):
   *
   * - 'loadedmetadata': never fires for the vimeo provider at all
   *   (node_modules/plyr/src/js/plugins/vimeo.js never triggers it — that
   *   name doesn't appear anywhere in the file).
   * - 'durationchange': vimeo.js DOES trigger it (once embed.getDuration()
   *   resolves), but player.on()/.once() only ever receive events that get
   *   proxied from the media element up to the player's container element
   *   — and that proxying (node_modules/plyr/src/js/listeners.js, "Proxy
   *   events to container") only forwards an explicit whitelist,
   *   config.events (config/defaults.js). 'durationchange' isn't in that
   *   list, so it's dispatched but nothing forwards it — .once() never
   *   fires. ('loadedmetadata' IS in that whitelist, which is exactly
   *   backwards from what's actually needed: the one event vimeo.js will
   *   proxy, it never sends.)
   *
   * 'timeupdate' is both actually triggered by vimeo.js (right after
   * embed.getCurrentTime() resolves) AND in the config.events whitelist,
   * so it's the one combination that's genuinely observable from here. It
   * fires only after a real round-trip through the Vimeo iframe's
   * postMessage API has already succeeded — the same channel currentTime's
   * setter uses via embed.setCurrentTime() — so by then a seek is safe to
   * issue. It also re-fires on every swapSource() lesson change, since
   * vimeo.js's whole ready() (including the getCurrentTime() call) reruns
   * on each source swap, not just on first construction.
   */
  private applyResumeTime(lesson: Lesson, restart: boolean): void {
    if (!this.player) return;

    // Starting playback here — the first point it's actually safe to, since
    // this only runs once the first timeupdate has fired, i.e. once
    // embed.getCurrentTime() has genuinely resolved — isn't just "autoplay
    // on open." It's load-bearing for the seek below, for two stacked
    // reasons confirmed by instrumenting with real console logging (see the
    // class doc comment's history of wrong guesses above):
    //
    // 1. Plyr's vimeo currentTime setter special-cases a paused,
    //    never-yet-played video by pausing again right after seeking it, to
    //    restore that exact state (node_modules/plyr/src/js/plugins/vimeo.js
    //    — "Vimeo will automatically play on seek if the video hasn't been
    //    played before"). Calling play() first flips the player out of
    //    "never played" state, so that branch never triggers.
    // 2. play() and the seek used to fire in the same synchronous tick —
    //    two concurrent calls racing into Vimeo's postMessage API. play()'s
    //    own promise doesn't actually settle until real playback has
    //    started (confirmed: it took over a second under a throttled
    //    connection), so issuing the seek only once that promise resolves
    //    sequences the two instead of racing them.
    //
    // (Vimeo may still naturally pause a moment later to rebuffer under a
    // slow connection — that's normal player behavior, not this code.)
    const playResult = this.player.play();
    const played = playResult && typeof playResult.then === 'function' ? playResult : Promise.resolve();

    played.catch(() => {}).then(() => {
      if (restart || !this.player) return;
      const resume = this.requestedResumeTime;
      this.requestedResumeTime = null;
      const saved = this.watchProgress.timeFor(lesson.id);
      const target = resume ?? saved;
      if (target > 0 && (resume !== null || saved > 5)) {
        this.player.currentTime = target;
      }
    });
  }

  private applyCustomIcons(): void {
    const root = this.playerWrap()?.nativeElement;
    if (!root) return;

    Object.values(CUSTOM_ICONS).forEach(({ selector, viewBox, markup }) => {
      const target = root.querySelector(selector);
      if (!target) return;
      target.setAttribute('viewBox', viewBox);
      target.innerHTML = markup;
    });
  }

  /**
   * Regroups Plyr's own control buttons into the custom layout — a corner
   * cluster (settings/mute/fullscreen/close) and a center transport cluster
   * (rewind/play/forward), plus repositioned progress and time — since Plyr
   * has no built-in way to arrange controls outside its single bottom bar.
   * Moves the *existing* elements (appendChild on an already-mounted node
   * relocates it) rather than cloning, so every click handler Plyr already
   * wired up keeps working; replaceChildren at the end drops whatever empty
   * wrapper divs Plyr leaves behind once their contents have been moved out.
   */
  private restructureControls(): void {
    const root = this.playerWrap()?.nativeElement;
    const controlsRoot = root?.querySelector('.plyr__controls');
    if (!root || !controlsRoot) return;

    // Settings moves as its whole .plyr__menu wrapper (button + popup
    // together) if Plyr nested it that way, so the popup doesn't get left
    // behind wherever the button used to sit.
    const settingsButton = controlsRoot.querySelector('[data-plyr="settings"]');
    const settingsEl = settingsButton?.closest('.plyr__menu') ?? settingsButton;

    const corner = document.createElement('div');
    corner.className = 'tcn-corner-controls';
    const volume = controlsRoot.querySelector<HTMLElement>('.plyr__volume');
    this.volumeControlCleanup?.();
    this.volumeControlCleanup = volume ? enhanceVolumeControl(volume) : null;
    [settingsEl, volume ?? controlsRoot.querySelector('[data-plyr="mute"]'), controlsRoot.querySelector('[data-plyr="fullscreen"]'), this.createCloseButton()].forEach(
      (el) => el && corner.appendChild(el)
    );

    const center = document.createElement('div');
    center.className = 'tcn-center-controls';
    [controlsRoot.querySelector('[data-plyr="rewind"]'), controlsRoot.querySelector('[data-plyr="play"]'), controlsRoot.querySelector('[data-plyr="fast-forward"]')].forEach(
      (el) => el && center.appendChild(el)
    );

    const progress = document.createElement('div');
    progress.className = 'tcn-progress';
    progress.style.setProperty('--tcn-progress-position', '0%');
    const progressEl = controlsRoot.querySelector('.plyr__progress');
    if (progressEl) progress.appendChild(progressEl);

    const time = document.createElement('div');
    time.className = 'tcn-time';
    [controlsRoot.querySelector('.plyr__time--current'), controlsRoot.querySelector('.plyr__time--duration')].forEach((el) => el && time.appendChild(el));

    controlsRoot.replaceChildren(corner, center, progress, time, this.createXrayButton());
  }

  private createCloseButton(): HTMLElement {
    const link = document.createElement('a');
    link.className = 'tcn-corner-btn tcn-corner-btn--close';
    link.setAttribute('aria-label', 'Close');
    link.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const course = this.course();
      const lesson = this.lesson();
      if (this.usesWorkspacePane() && lesson) {
        window.parent.postMessage({ type: 'tc-nexus-close-workspace', videoId: String(lesson.id) }, window.location.origin);
        return;
      }
      if (course) this.router.navigate(['/courses', course.id], {
        queryParams: closeDestinationQuery(this.route.snapshot.queryParamMap.get('level')),
      });
    });
    return link;
  }

  /** Text label standing in for the reference's 110x14 wordmark icon — no such asset exists yet. */
  private createXrayButton(): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcn-ctrl-xray';
    if (this.usesWorkspacePane()) button.style.display = 'none';
    button.innerHTML = '<span class="tcn-ctrl-xray__trade">TRADE</span><span class="tcn-ctrl-xray__cheetah">CHEETAH</span>';
    button.setAttribute('aria-label', 'Open TC Lens workspace');
    button.addEventListener('click', () => this.openWorkspace());
    return button;
  }

  private openWorkspace(): void {
    const course = this.course();
    const lesson = this.lesson();
    if (!course || !lesson) return;
    window.location.assign(workspaceEntryUrl(course.id, lesson.id, this.player?.currentTime ?? 0, this.route.snapshot.queryParams));
  }

  /**
   * Builds the slide-in panel (close button + a lazy-loaded iframe) and the
   * empty bottom bar, mounted inside .plyr itself rather than .player-wrap —
   * same reasoning as restructureControls's corner/center groups: only
   * .plyr's own descendants keep rendering once the browser's native
   * fullscreen takes over.
   */
  private buildXrayPanel(): void {
    if (this.usesWorkspacePane()) return;
    const root = this.playerWrap()?.nativeElement;
    const plyrEl = root?.querySelector('.plyr');
    if (!root || !plyrEl) return;

    const panel = document.createElement('div');
    panel.className = 'tcn-xray-panel';

    const header = document.createElement('div');
    header.className = 'tcn-xray-panel-header';

    const title = document.createElement('span');
    title.className = 'tcn-xray-panel-title';
    title.textContent = 'TC Lens';

    const actions = document.createElement('div');
    actions.className = 'tcn-xray-panel-actions';

    actions.appendChild(this.createXrayPopupButton());
    header.append(title, actions);

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'tcn-xray-panel-close';
    closeButton.setAttribute('aria-label', 'Close TC Lens');
    closeButton.title = 'Close TC Lens';
    closeButton.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    closeButton.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setXrayOpen(false);
    });

    const frame = document.createElement('iframe');
    frame.className = 'tcn-xray-frame';
    frame.setAttribute('frameborder', '0');
    frame.addEventListener('load', () => {
      root.classList.remove('tcn-xray-is-loading');
      this.tcLensConnection?.loaded();
    });

    const loading = document.createElement('div');
    loading.className = 'tcn-xray-loading';
    loading.setAttribute('role', 'status');
    loading.setAttribute('aria-live', 'polite');
    loading.innerHTML = '<span class="tcn-xray-loading__spinner" aria-hidden="true"></span><strong>Loading TC Lens…</strong><small>The player animation runs while the iframe connects.</small>';

    const lensStatus = document.createElement('div');
    lensStatus.setAttribute('role', 'status');
    lensStatus.setAttribute('aria-live', 'polite');
    lensStatus.hidden = true;
    lensStatus.style.cssText = 'position:absolute;top:52px;left:12px;right:12px;z-index:2;padding:10px;background:#202828;color:#fff;font-size:13px;';
    this.tcLensStatus = lensStatus;

    actions.appendChild(closeButton);
    panel.append(header, frame, loading, lensStatus);
    this.addXrayResizeHandles(panel);
    const bottomBar = document.createElement('div');
    bottomBar.className = 'tcn-xray-bottombar';

    plyrEl.append(panel, bottomBar);

    this.xrayPanel = panel;
    this.xrayFrame = frame;
    this.tcLensConnection?.dispose();
    this.tcLensConnection = new TcLensConnection(() => this.xrayFrame, () => this.visitor.getLearnerId(), () => this.tcLensBridge);
    this.xrayBottomBar = bottomBar;

    this.xrayResizeObserver = new ResizeObserver(() => {
      if (this.xrayDetached()) this.persistXrayGeometry();
    });
    this.xrayResizeObserver.observe(panel);
    this.addXrayDragBehavior(header);
  }

  private addXrayResizeHandles(panel: HTMLElement): void {
    const directions: ResizeDirection[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
    directions.forEach((direction) => {
      const handle = document.createElement('div');
      handle.className = `tcn-xray-resize-handle tcn-xray-resize-handle--${direction}`;
      handle.dataset['resizeDirection'] = direction;
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', direction === 'e' || direction === 'w' ? 'vertical' : 'horizontal');
      handle.setAttribute('aria-label', `Resize TC Lens window from ${direction.toUpperCase()}`);
      handle.tabIndex = 0;

      handle.addEventListener('pointerdown', (event) => {
        if (!this.xrayDetached()) return;
        event.preventDefault();
        event.stopPropagation();
        const start = this.readXrayGeometry();
        const startX = event.clientX;
        const startY = event.clientY;
        const pointerId = event.pointerId;
        handle.setPointerCapture(pointerId);

        const onPointerMove = (move: PointerEvent): void => {
          if (move.pointerId !== pointerId || !this.xrayPanel) return;
          const geometry = resizeFloatingWindow(
            start,
            direction,
            { x: move.clientX - startX, y: move.clientY - startY },
            { width: window.innerWidth, height: window.innerHeight }
          );
          this.applyXrayGeometry(this.clampXrayGeometry(geometry));
        };
        const onPointerEnd = (end: PointerEvent): void => {
          if (end.pointerId !== pointerId) return;
          handle.removeEventListener('pointermove', onPointerMove);
          handle.removeEventListener('pointerup', onPointerEnd);
          handle.removeEventListener('pointercancel', onPointerEnd);
          this.persistXrayGeometry();
        };

        handle.addEventListener('pointermove', onPointerMove);
        handle.addEventListener('pointerup', onPointerEnd);
        handle.addEventListener('pointercancel', onPointerEnd);
      });

      handle.addEventListener('keydown', (event: KeyboardEvent) => {
        const step = event.shiftKey ? 40 : 10;
        const delta = {
          x: event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0,
          y: event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0
        };
        if (!delta.x && !delta.y) return;
        event.preventDefault();
        const geometry = resizeFloatingWindow(
          this.readXrayGeometry(),
          direction,
          delta,
          { width: window.innerWidth, height: window.innerHeight }
        );
        this.applyXrayGeometry(this.clampXrayGeometry(geometry));
        this.persistXrayGeometry();
      });

      panel.appendChild(handle);
    });
  }

  private applyXrayGeometry(geometry: XrayFloatGeometry): void {
    if (!this.xrayPanel) return;
    this.xrayPanel.style.left = `${geometry.left}px`;
    this.xrayPanel.style.top = `${geometry.top}px`;
    this.xrayPanel.style.width = `${geometry.width}px`;
    this.xrayPanel.style.height = `${geometry.height}px`;
  }

  private createXrayDetachButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcn-xray-panel-action tcn-xray-panel-action--detach';
    button.setAttribute('aria-label', 'Detach TC Lens');
    button.innerHTML =
      '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="8" width="18" height="17" rx="2"></rect><path d="M14 4h12v12M26 4 16 14"></path></svg>';
    button.addEventListener('click', () => this.detachXray());
    return button;
  }

  private createXrayPopupButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcn-xray-panel-action tcn-xray-panel-action--popup';
    button.setAttribute('aria-label', 'Open TC app in a separate window');
    button.title = 'Open TC app in a separate window';
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6M21 3l-9 9M15 3h6v6"></path></svg>';
    button.addEventListener('click', () => this.openXrayPopup());
    return button;
  }

  private openXrayPopup(): void {
    if (this.xrayPopup && !this.xrayPopup.closed) {
      this.xrayPopup.focus();
      this.setXrayOpen(false);
      return;
    }
    // This call must stay synchronous inside the button's click handler so
    // browsers recognize it as a user gesture and don't block the popup.
    const lesson = this.lesson();
    const url = lesson ? buildTcLensUrl(XRAY_PANEL_URL, lesson.id) : XRAY_PANEL_URL;
    const popup = launchXrayPopup(url, window.open.bind(window), () => {
      this.xrayPopup = null;
      this.tcLensPopupConnection?.dispose();
      this.tcLensPopupConnection = null;
      this.setXrayOpen(true);
      this.xrayPanel?.querySelector<HTMLButtonElement>('.tcn-xray-panel-action--popup')?.focus();
    });
    if (!popup) {
      if (this.tcLensStatus) {
        this.tcLensStatus.textContent = 'Allow popups for this site, then try opening TC Lens again.';
        this.tcLensStatus.hidden = false;
      }
      return;
    }
    if (this.tcLensStatus) this.tcLensStatus.hidden = true;
    this.xrayPopup = popup;
    this.tcLensPopupConnection?.dispose();
    this.tcLensPopupConnection = new TcLensConnection(() => popup.document.querySelector('iframe'), () => this.visitor.getLearnerId(), () => null, popup);
    popup.document.querySelector('iframe')?.addEventListener('load', () => this.tcLensPopupConnection?.loaded());

    // Hide the docked panel and restore the player's previous windowed or
    // theater layout; the existing iframe remains mounted for later use.
    this.setXrayOpen(false);
  }

  private createXrayDockButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tcn-xray-panel-action tcn-xray-panel-action--dock';
    button.setAttribute('aria-label', 'Dock TC Lens');
    button.innerHTML =
      '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="8" y="7" width="18" height="18" rx="2"></rect><path d="M4 11v14a3 3 0 0 0 3 3h14"></path></svg>';
    button.addEventListener('click', () => this.dockXray());
    return button;
  }

  private addXrayDragBehavior(header: HTMLElement): void {
    const onPointerDown = (event: PointerEvent): void => {
      if (!this.xrayOpen() || (event.target as HTMLElement).closest('button')) return;
      const panel = this.xrayPanel;
      if (!panel) return;
      event.preventDefault();
      event.stopPropagation();
      const dockedAtStart = !this.xrayDetached();
      const start = this.readXrayGeometry();
      const panelRect = panel.getBoundingClientRect();
      const grabOffset = { x: event.clientX - panelRect.left, y: event.clientY - panelRect.top };
      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      header.setPointerCapture(pointerId);

      const onMove = (move: PointerEvent): void => {
        if (move.pointerId !== pointerId) return;
        if (dockedAtStart && !this.xrayDetached()) {
          if (!hasExceededDragThreshold({ x: startX, y: startY }, { x: move.clientX, y: move.clientY })) return;
          this.detachXray();
        }

        const geometry = dockedAtStart
          ? this.clampXrayGeometry({
              ...start,
              left: move.clientX - grabOffset.x,
              top: move.clientY - grabOffset.y
            })
          : this.clampXrayGeometry({
              ...start,
              left: start.left + move.clientX - startX,
              top: start.top + move.clientY - startY
            });
        this.applyXrayGeometry(geometry);
      };
      const onUp = (end: PointerEvent): void => {
        if (end.pointerId !== pointerId) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (this.xrayDetached()) this.persistXrayGeometry();
      };
      // Keep tracking at window level: detaching changes the panel's layout
      // while the pointer is captured, and element-bound listeners can stop
      // receiving the remainder of that same drag in some browsers.
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      this.xrayDragCleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
    };
    header.addEventListener('pointerdown', onPointerDown);
    this.xrayDragCleanup = () => header.removeEventListener('pointerdown', onPointerDown);
  }

  private readXrayGeometry(): XrayFloatGeometry {
    const saved = window.sessionStorage.getItem(XRAY_FLOAT_STORAGE_KEY);
    if (saved) {
      try {
        return this.clampXrayGeometry(JSON.parse(saved) as XrayFloatGeometry);
      } catch {
        window.sessionStorage.removeItem(XRAY_FLOAT_STORAGE_KEY);
      }
    }
    const width = Math.min(XRAY_FLOAT_DEFAULT_WIDTH, Math.max(XRAY_FLOAT_MIN_WIDTH, window.innerWidth - 32));
    const height = Math.min(XRAY_FLOAT_DEFAULT_HEIGHT, Math.max(XRAY_FLOAT_MIN_HEIGHT, window.innerHeight - 32));
    return this.clampXrayGeometry({
      left: Math.max(16, window.innerWidth - width - 24),
      top: Math.max(16, window.innerHeight - height - 24),
      width,
      height
    });
  }

  private clampXrayGeometry(geometry: XrayFloatGeometry): XrayFloatGeometry {
    const maxWidth = Math.max(1, window.innerWidth - 16);
    const maxHeight = Math.max(1, window.innerHeight - 16);
    const minWidth = Math.min(XRAY_FLOAT_MIN_WIDTH, maxWidth);
    const minHeight = Math.min(XRAY_FLOAT_MIN_HEIGHT, maxHeight);
    const width = Math.min(Math.max(minWidth, geometry.width || XRAY_FLOAT_DEFAULT_WIDTH), maxWidth);
    const height = Math.min(Math.max(minHeight, geometry.height || XRAY_FLOAT_DEFAULT_HEIGHT), maxHeight);
    return {
      left: Math.min(Math.max(8, geometry.left || 0), Math.max(8, window.innerWidth - width - 8)),
      top: Math.min(Math.max(8, geometry.top || 0), Math.max(8, window.innerHeight - height - 8)),
      width,
      height
    };
  }

  private persistXrayGeometry(): void {
    if (!this.xrayPanel) return;
    const rect = this.xrayPanel.getBoundingClientRect();
    const geometry = this.clampXrayGeometry({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    window.sessionStorage.setItem(XRAY_FLOAT_STORAGE_KEY, JSON.stringify(geometry));
  }

  private detachXray(): void {
    if (!this.xrayPanel) return;
    this.xrayDetached.set(true);
    this.playerWrap()?.nativeElement.classList.add('tcn-xray-detached');
    this.xrayPanel.classList.add('tcn-xray-panel--detached');
    const headerActions = this.xrayPanel.querySelector('.tcn-xray-panel-actions');
    const detachButton = headerActions?.querySelector('.tcn-xray-panel-action--detach');
    detachButton?.replaceWith(this.createXrayDockButton());
    this.placeXray();
  }

  private dockXray(): void {
    if (!this.xrayPanel) return;
    this.xrayDetached.set(false);
    this.playerWrap()?.nativeElement.classList.remove('tcn-xray-detached');
    this.xrayPanel.classList.remove('tcn-xray-panel--detached');
    const headerActions = this.xrayPanel.querySelector('.tcn-xray-panel-actions');
    const dockButton = headerActions?.querySelector('.tcn-xray-panel-action--dock');
    dockButton?.replaceWith(this.createXrayDetachButton());
    this.placeXray();
  }

  /**
   * Click-anywhere-to-pause/unpause. Plyr's own clickToPlay option (on by
   * default) never fires for this player: it listens on .plyr's container,
   * but a click that lands on the actual video picture happens inside the
   * Vimeo iframe's own document — a different browsing context whose clicks
   * don't bubble out to the parent page at all. styles.scss makes that
   * iframe pointer-events:none so the click falls through to
   * .plyr__video-embed instead; the listener goes there rather than on the
   * iframe itself because Plyr replaces the iframe on every lesson-to-lesson
   * swapSource() call, while .plyr__video-embed is created once and stays
   * put — attaching here means this only has to run once, in 'ready',
   * instead of being re-wired after every swap.
   */
  private addClickToggleOverlay(): void {
    const root = this.playerWrap()?.nativeElement;
    if (!root) return;

    // Attached to .player-wrap itself (our own template element, present
    // from the very first render) rather than something Plyr creates
    // internally like .plyr__video-embed — that's a DOM node built by a
    // third-party library on its own async timeline, and querying for it
    // right when this runs risks a race if it doesn't exist yet. Checking
    // the click target at click time, once everything definitely exists,
    // sidesteps that entirely: ignore anything inside the controls bar
    // (that already has its own buttons), toggle for everything else.
    root.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      // X-Ray controls live inside .plyr, but their clicks must not be
      // mistaken for video clicks. In particular, closing the panel would
      // otherwise bubble here and start playback again.
      if (target.closest('.plyr__controls, .tcn-xray-panel, .tcn-xray-bottombar')) return;
      this.player?.togglePlay();
    });
  }

  protected setXrayOpen(open: boolean, crossedFrom?: number): void {
    const animateOpen = open && !this.xrayOpen() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animateOpen) this.prepareXrayOpenAnimation();

    if (!open && this.xrayDetached()) this.dockXray();
    if (!open && this.tcLensSessionActive) {
      this.tcLensBridge?.close(this.player?.currentTime ?? 0);
      this.tcLensSessionActive = false;
    }
    this.xrayOpen.set(open);
    this.player?.elements.container?.querySelector('.tcn-ctrl-xray')?.setAttribute('aria-pressed', String(open));
    this.playerWrap()?.nativeElement.classList.toggle('tcn-xray-open', open);
    this.playerWrap()?.nativeElement.classList.toggle('tcn-xray-is-loading', open);

    const lesson = this.lesson();
    if (open && this.xrayFrame && lesson) {
      const url = buildTcLensUrl(XRAY_PANEL_URL, lesson.id);
      if (this.xrayFrame.getAttribute('src') !== url) {
        this.tcLensConnection?.loading();
        this.tcLensBridge?.markNotReady();
        this.xrayFrame.setAttribute('src', url);
      }
      if (!this.tcLensBridge || this.tcLensBridgeLessonId !== lesson.id) {
        this.tcLensBridge = new TcLensHostBridge(
          lesson.id,
          lesson.tc_lens_timeline ?? [],
          (message) => this.xrayFrame?.contentWindow?.postMessage(message, XRAY_PANEL_ORIGIN),
          (message) => {
            if (this.tcLensStatus) {
              this.tcLensStatus.textContent = message;
              this.tcLensStatus.hidden = !message;
            }
          },
        );
        this.tcLensBridgeLessonId = lesson.id;
      }
      this.tcLensConnection?.sync();
      this.tcLensBridge.open(this.player?.currentTime ?? 0, crossedFrom);
      this.tcLensSessionActive = true;
      this.timelinePreviousTime = this.player?.currentTime ?? 0;
    }

    if (animateOpen) {
      requestAnimationFrame(() => this.placeXray());
    } else {
      this.placeXray();
    }
  }

  /**
   * Freeze the player's current on-screen rectangle before switching it to
   * the fixed TC Lens layout. This gives CSS two numeric rectangles to
   * interpolate between instead of an un-animatable `auto` -> pixel jump.
   */
  private prepareXrayOpenAnimation(): void {
    const wrap = this.playerWrap()?.nativeElement;
    if (!wrap) return;

    const rect = wrap.getBoundingClientRect();
    wrap.style.position = 'fixed';
    wrap.style.left = `${rect.left}px`;
    wrap.style.top = `${rect.top}px`;
    wrap.style.width = `${rect.width}px`;
    wrap.style.height = `${rect.height}px`;
    wrap.classList.add('tcn-xray-animating');

    const finish = (): void => wrap.classList.remove('tcn-xray-animating');
    wrap.addEventListener('transitionend', finish, { once: true });
    window.setTimeout(finish, 500);
  }

  /**
   * Sizes/positions the video for the current xrayOpen state, ported from
   * the reference's place(). Non-fullscreen: .player-wrap itself is pinned
   * (position:fixed, inline left/top/width/height) to the computed rect —
   * cleared entirely when X-Ray is closed, reverting to the normal
   * flex-centered CSS layout. Fullscreen: the browser has already put .plyr
   * itself in control of the whole screen, so .player-wrap's own box no
   * longer constrains anything — the video's own .plyr__video-embed is
   * resized instead, using the same rect math.
   */
  private placeXray(): void {
    const wrap = this.playerWrap()?.nativeElement;
    if (!wrap) return;

    const open = this.xrayOpen();
    const plyrElement = wrap.querySelector<HTMLElement>('.plyr');
    const isFullscreen =
      !!this.player?.fullscreen?.active ||
      !!plyrElement?.classList.contains('plyr--fullscreen-active') ||
      document.fullscreenElement === plyrElement;
    const docked = open && !this.xrayDetached();
    const dockedLayout = docked ? computeDockedXrayLayout(XRAY_PANEL_WIDTH, XRAY_BOTTOM_BAR_HEIGHT) : null;
    const rect = dockedLayout?.rect ?? computeFillRect(0, 0, true);

    if (docked) {
      // X-Ray keeps the video proportional and bottom-aligned to the bar.
      // When the available column is wider than the height allows, the unused
      // width becomes black side bars instead of cropping the video vertically.
      rect.top = 0;
    }

    const videoWrapper = wrap.querySelector<HTMLElement>('.plyr__video-wrapper');
    const videoEmbed = wrap.querySelector<HTMLElement>('.plyr__video-embed');
    const controlsRoot = wrap.querySelector<HTMLElement>('.plyr__controls');

    if (isFullscreen) {
      wrap.style.position = '';
      wrap.style.left = '';
      wrap.style.top = '';
      wrap.style.width = '';
      wrap.style.height = '';

      if (docked && videoWrapper) {
        // Native fullscreen keeps .plyr at the viewport size. Resize its
        // video wrapper instead so the X-Ray panel occupies the right side
        // rather than sitting on top of the video.
        videoWrapper.style.position = 'absolute';
        videoWrapper.style.left = '0';
        videoWrapper.style.top = '0';
        videoWrapper.style.setProperty('width', `${rect.width}px`, 'important');
        videoWrapper.style.setProperty('height', `${rect.height}px`, 'important');
      } else if (videoWrapper) {
        videoWrapper.style.position = '';
        videoWrapper.style.left = '';
        videoWrapper.style.top = '';
        videoWrapper.style.removeProperty('width');
        videoWrapper.style.removeProperty('height');
      }

      if (docked && controlsRoot) {
        // The custom controls are a full-area overlay. Keep that overlay
        // aligned with the shrunken video column instead of the full native
        // fullscreen shell, so center/top/bottom controls stay on the video.
        controlsRoot.style.inset = '0 auto auto 0';
        controlsRoot.style.width = `${rect.width}px`;
        controlsRoot.style.height = `${rect.height}px`;
      } else if (controlsRoot) {
        controlsRoot.style.inset = '';
        controlsRoot.style.width = '';
        controlsRoot.style.height = '';
      }

      // The wrapper now owns the rectangle. Remove stale child sizing left by
      // a previous non-fullscreen placement and let the fill CSS apply.
      if (videoEmbed) {
        videoEmbed.style.position = '';
        videoEmbed.style.left = '';
        videoEmbed.style.top = '';
        videoEmbed.style.width = '';
        videoEmbed.style.height = '';
      }
    } else {
      if (controlsRoot) {
        controlsRoot.style.inset = '';
        controlsRoot.style.width = '';
        controlsRoot.style.height = '';
      }
      if (videoWrapper) {
        if (docked) {
          videoWrapper.style.position = 'absolute';
          videoWrapper.style.left = '0';
          videoWrapper.style.top = '0';
          videoWrapper.style.setProperty('width', `${rect.width}px`, 'important');
          videoWrapper.style.setProperty('height', `${rect.height}px`, 'important');
        } else {
          videoWrapper.style.position = '';
          videoWrapper.style.left = '';
          videoWrapper.style.top = '';
          videoWrapper.style.removeProperty('width');
          videoWrapper.style.removeProperty('height');
        }
      }
      if (videoEmbed) {
        if (docked) {
          // Explicitly size the embed too. Plyr/Vimeo can otherwise retain
          // its own centered aspect-ratio box while the outer shell is
          // resizing, which creates the apparent top gap.
          videoEmbed.style.position = 'absolute';
          videoEmbed.style.left = '0';
          videoEmbed.style.top = '0';
          videoEmbed.style.width = `${rect.width}px`;
          videoEmbed.style.height = `${rect.height}px`;
        } else {
          videoEmbed.style.position = '';
          videoEmbed.style.left = '';
          videoEmbed.style.top = '';
          videoEmbed.style.width = '';
          videoEmbed.style.height = '';
        }
      }
      if (docked) {
        wrap.style.position = 'fixed';
        wrap.style.left = `${rect.left}px`;
        wrap.style.top = `${rect.top}px`;
        wrap.style.width = `${rect.width}px`;
        wrap.style.height = `${rect.height}px`;
      } else {
        wrap.style.position = '';
        wrap.style.left = '';
        wrap.style.top = '';
        wrap.style.width = '';
        wrap.style.height = '';
      }
    }

    if (docked) {
      const panelWidth = Math.min(XRAY_PANEL_WIDTH, window.innerWidth);
      if (this.xrayPanel) this.xrayPanel.style.width = `${panelWidth}px`;
      if (this.xrayPanel) this.xrayPanel.style.right = `${dockedLayout?.panelRightInset ?? 0}px`;
      if (this.xrayBottomBar) {
        this.xrayBottomBar.style.left = `${dockedLayout?.rect.left ?? 0}px`;
        this.xrayBottomBar.style.right = `${dockedLayout?.bottomBarRightInset ?? panelWidth}px`;
      }
      if (this.xrayBottomBar) {
        const bottomBarHeight = dockedLayout?.bottomBarHeight ?? XRAY_BOTTOM_BAR_HEIGHT;
        this.xrayBottomBar.style.setProperty('height', `${bottomBarHeight}px`, 'important');
        this.xrayBottomBar.style.setProperty('min-height', `${XRAY_BOTTOM_BAR_HEIGHT}px`, 'important');
        this.xrayBottomBar.style.removeProperty('max-height');
      }
    } else {
      if (this.xrayPanel) this.xrayPanel.style.width = '';
      if (this.xrayPanel) this.xrayPanel.style.right = '';
      if (this.xrayBottomBar) {
        this.xrayBottomBar.style.left = '';
        this.xrayBottomBar.style.right = '';
      }
      if (this.xrayBottomBar) {
        this.xrayBottomBar.style.removeProperty('height');
        this.xrayBottomBar.style.removeProperty('min-height');
        this.xrayBottomBar.style.removeProperty('max-height');
      }
    }

    if (this.xrayPanel) {
      if (this.xrayDetached()) {
        const geometry = this.readXrayGeometry();
        this.xrayPanel.style.left = `${geometry.left}px`;
        this.xrayPanel.style.top = `${geometry.top}px`;
        this.xrayPanel.style.width = `${geometry.width}px`;
        this.xrayPanel.style.height = `${geometry.height}px`;
      } else {
        this.xrayPanel.style.left = '';
        this.xrayPanel.style.top = '';
        this.xrayPanel.style.width = '';
        this.xrayPanel.style.height = '';
      }
    }
  }

  /** Fullscreen state settles after Plyr emits its transition event. */
  private scheduleXrayPlacement(): void {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this.placeXray());
    });
  }

  private usesWorkspacePane(): boolean {
    return window.parent !== window && this.route.snapshot.queryParamMap.get('tcLensHost') === 'workspace';
  }

  private notifyWorkspace(state: 'ready' | 'time' | 'seek'): void {
    const lesson = this.lesson();
    if (!this.usesWorkspacePane() || !lesson) return;
    window.parent.postMessage({ type: 'tc-nexus-playback', videoId: String(lesson.id), state, currentTime: this.player?.currentTime ?? 0 }, window.location.origin);
  }

  private handleTimeUpdate(): void {
    if (!this.player) return;
    const { currentTime, duration } = this.player;
    const progress = this.playerWrap()?.nativeElement.querySelector<HTMLElement>('.tcn-progress');
    const percent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
    progress?.style.setProperty('--tcn-progress-position', `${percent}%`);
    if (!this.tcLensSeekPending) this.notifyWorkspace('time');

    if (this.xrayFrame && !this.tcLensSeekPending) {
      const crossedFrom = this.tcLensAutoOpen.advance(this.lesson()?.tc_lens_timeline ?? [], currentTime);
      const popupOpen = this.xrayPopup !== null && !this.xrayPopup.closed;
      if (crossedFrom !== null && !this.xrayOpen() && !popupOpen && !this.usesWorkspacePane()) {
        this.openWorkspace();
      }
    }

    if (this.tcLensSessionActive && this.tcLensBridge) {
      if (this.tcLensSeekPending) {
        this.timelinePreviousTime = currentTime;
      } else if (currentTime < this.timelinePreviousTime) {
        this.tcLensBridge.seek(currentTime);
      } else {
        this.tcLensBridge.advance(this.timelinePreviousTime, currentTime);
      }
      this.timelinePreviousTime = currentTime;
    }

    const lesson = this.lesson();
    const course = this.course();
    if (lesson && course) {
      this.watchProgress.update(lesson.id, course.id, currentTime, duration);
    }

    if (this.upNextTriggered || this.upNextDismissed || !this.nextLesson()) return;
    if (!duration || duration - currentTime > UP_NEXT_WINDOW_SECONDS) return;

    this.upNextTriggered = true;
    this.upNextVisible.set(true);
    this.startCountdown();
  }

  private handleEnded(): void {
    if (this.nextLesson() && !this.upNextDismissed) {
      this.goToNext();
    }
  }

  private startCountdown(): void {
    const start = performance.now();
    const end = start + UP_NEXT_COUNTDOWN_SECONDS * 1000;

    const tick = (now: number): void => {
      const remaining = Math.max(0, end - now);
      this.upNextSecondsLeft.set(Math.ceil(remaining / 1000));
      this.upNextFillPercent.set(100 - (remaining / (UP_NEXT_COUNTDOWN_SECONDS * 1000)) * 100);

      if (remaining <= 0) {
        this.goToNext();
        return;
      }
      this.countdownFrame = requestAnimationFrame(tick);
    };

    this.countdownFrame = requestAnimationFrame(tick);
  }

  private cancelCountdown(): void {
    if (this.countdownFrame !== null) {
      cancelAnimationFrame(this.countdownFrame);
      this.countdownFrame = null;
    }
  }

  private resetUpNext(): void {
    this.cancelCountdown();
    this.upNextTriggered = false;
    this.upNextDismissed = false;
    this.upNextVisible.set(false);
    this.upNextFillPercent.set(0);
    this.upNextSecondsLeft.set(UP_NEXT_COUNTDOWN_SECONDS);
  }

  protected dismissUpNext(event: Event): void {
    event.stopPropagation();
    this.upNextDismissed = true;
    this.cancelCountdown();
    this.upNextVisible.set(false);
  }

  protected playNextNow(event: Event): void {
    event.stopPropagation();
    this.cancelCountdown();
    this.goToNext();
  }

  protected playLesson(lesson: Lesson): void {
    const course = this.course();
    if (!course) return;
    this.router.navigate(['/courses', course.id, 'lessons', lesson.id], {
      queryParams: { ...this.route.snapshot.queryParams, restart: undefined },
    });
  }

  private goToNext(): void {
    const next = this.nextLesson();
    const course = this.course();
    if (!next || !course) return;
    this.router.navigate(['/courses', course.id, 'lessons', next.id], {
      queryParams: { ...this.route.snapshot.queryParams, restart: undefined },
    });
  }

  protected lessonThumbnailUrl(lesson: Lesson): string {
    return lesson.thumbnail ?? `https://picsum.photos/seed/tcnexus-lesson-${lesson.id}/320/180`;
  }
}
