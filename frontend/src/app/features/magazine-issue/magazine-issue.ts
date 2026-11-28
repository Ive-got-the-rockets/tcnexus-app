import { Component, HostListener, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { MagazineService, MagazineIssue, MagazineArticle } from '../../core/magazine.service';
@Component({
  selector: 'app-magazine-issue',
  imports: [RouterLink],
  templateUrl: './magazine-issue.html',
  styleUrl: './magazine-issue.scss'
})
export class MagazineIssuePage {
  protected readonly issueData = signal<MagazineIssue | null>(null);
  protected readonly loading = signal(true);
  protected readonly selectedArticle = signal<MagazineArticle | null>(null);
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
    this.selectedArticle.set(article);
  }
  protected closeArticle(): void { this.selectedArticle.set(null); }
  @HostListener('document:keydown.escape')
  protected onEscape(): void { this.closeArticle(); }
}
