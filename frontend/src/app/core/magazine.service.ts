import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface MagazineArticle {
  id: number; number: string; title: string; subtitle: string; excerpt: string; readingTime: string; content: string;
  format: 'text' | 'pdf'; pdfUrl: string;
  author: string; authorFirstName: string; authorLastName: string; authorBio: string; authorImage: string; image: string;
}
export interface MagazineAuthor {
  id: number; name: string; firstName: string; lastName: string; image: string;
}
export interface MagazineIssue {
  id: number; number: string; title: string; season: string; authors: MagazineAuthor[];
  coming_soon?: boolean;
  accent: string; route: string; description: string; cardDescription: string; content: string;
  staticImage: string; expandedImage: string; titleImage: string;
  hero: string; pageTitleImage: string; featureSliderImage: string; articles: MagazineArticle[];
}
@Injectable({ providedIn: 'root' })
export class MagazineService {
  private readonly http = inject(HttpClient);
  list() { return this.http.get<MagazineIssue[]>(environment.apiBaseUrl + '/magazine'); }
  get(id: string) { return this.http.get<MagazineIssue>(environment.apiBaseUrl + '/magazine/' + encodeURIComponent(id)); }
}
