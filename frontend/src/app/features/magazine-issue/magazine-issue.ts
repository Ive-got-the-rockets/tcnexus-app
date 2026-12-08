import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { catchError, of, switchMap } from 'rxjs';
import { MagazineService, MagazineIssue, MagazineArticle } from '../../core/magazine.service';
@Component({
  selector: 'app-magazine-issue',
  imports: [RouterLink],
  templateUrl: './magazine-issue.html',
  styleUrl: './magazine-issue.scss'
})
export class MagazineIssuePage {
  private readonly articlePdfViewer = viewChild<ElementRef<HTMLElement>>('articlePdfViewer');
  private articlePdfLoadingTask?: PDFDocumentLoadingTask;
  private articlePdf?: PDFDocumentProxy;
  private articlePdfRenderToken = 0;
  protected readonly issueData = signal<MagazineIssue | null>(null);
  protected readonly loading = signal(true);
  protected readonly selectedArticle = signal<MagazineArticle | null>(null);
  protected readonly articlePdfLoading = signal(false);
  protected readonly articlePdfFailed = signal(false);
  protected readonly activeAuthorPopover = signal<{ articleId: number; location: 'list' | 'modal' } | null>(null);
  constructor() {
    const api = inject(MagazineService);
    inject(ActivatedRoute).paramMap.pipe(
      switchMap(params => {
        this.loading.set(true);
        this.selectedArticle.set(null);
        return api.get(params.get('slug') || '').pipe(catchError(() => of(null)));
      }), takeUntilDestroyed()
    ).subscribe(issue => { this.issueData.set(issue); this.loading.set(false); });
  }
  protected selectArticle(article: MagazineArticle): void {
    this.clearArticlePdf();
    this.selectedArticle.set(article);
    if (article.format === 'pdf' && article.pdfUrl) {
      requestAnimationFrame(() => requestAnimationFrame(() => void this.renderArticlePdf(article.pdfUrl)));
    }
  }
  protected closeArticle(): void { this.clearArticlePdf(); this.selectedArticle.set(null); }
  protected toggleAuthorPopover(articleId: number, location: 'list' | 'modal', event: Event): void {
    event.stopPropagation();
    this.activeAuthorPopover.update(active => active?.articleId === articleId && active.location === location ? null : { articleId, location });
  }
  @HostListener('document:click')
  protected closeAuthorPopover(): void { this.activeAuthorPopover.set(null); }
  @HostListener('document:keydown.escape')
  protected onEscape(): void { this.closeArticle(); }

  private async renderArticlePdf(url: string): Promise<void> {
    const viewer = this.articlePdfViewer()?.nativeElement;
    if (!viewer) return;
    const token = ++this.articlePdfRenderToken;
    this.articlePdfLoading.set(true);
    this.articlePdfFailed.set(false);
    viewer.replaceChildren();
    try {
      const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
      GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const loadingTask = getDocument({ url });
      this.articlePdfLoadingTask = loadingTask;
      const pdf = await loadingTask.promise;
      if (token !== this.articlePdfRenderToken) { await loadingTask.destroy(); return; }
      this.articlePdf = pdf;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        if (token !== this.articlePdfRenderToken) return;
        const page = await pdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(280, (viewer.clientWidth || 900) - 24);
        const scale = availableWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });
        const deviceScale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
        const pageElement = document.createElement('article');
        pageElement.className = 'magazine-article-pdf-page';
        pageElement.style.cssText = `position:relative;overflow:hidden;width:${viewport.width}px;height:${viewport.height}px;background:#fff;box-shadow:0 8px 22px rgba(0,0,0,.3)`;
        const canvas = document.createElement('canvas');
        canvas.className = 'magazine-article-pdf-canvas';
        canvas.width = Math.ceil(viewport.width * deviceScale);
        canvas.height = Math.ceil(viewport.height * deviceScale);
        canvas.style.cssText = `position:absolute;inset:0;display:block;width:${viewport.width}px;height:${viewport.height}px`;
        pageElement.append(canvas);
        viewer.append(pageElement);
        const context = canvas.getContext('2d');
        if (!context) continue;
        await page.render({ canvasContext: context, canvas, viewport, transform: [deviceScale, 0, 0, deviceScale, 0, 0] }).promise;
      }
    } catch (error) {
      if (token === this.articlePdfRenderToken) this.articlePdfFailed.set(true);
      console.error('Unable to render Magazine article PDF', error);
    } finally {
      if (token === this.articlePdfRenderToken) this.articlePdfLoading.set(false);
    }
  }

  private clearArticlePdf(): void {
    this.articlePdfRenderToken += 1;
    void this.articlePdfLoadingTask?.destroy();
    this.articlePdfLoadingTask = undefined;
    void this.articlePdf?.cleanup();
    this.articlePdf = undefined;
    this.articlePdfViewer()?.nativeElement.replaceChildren();
    this.articlePdfLoading.set(false);
    this.articlePdfFailed.set(false);
  }
}
