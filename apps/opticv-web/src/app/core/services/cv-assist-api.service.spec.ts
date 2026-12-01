import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import type {
  AssistBulletRequest,
  AssistSkillsRequest,
  AssistSummaryRequest,
} from '@opticv/datatypes';
import { CvAssistApiService } from './cv-assist-api.service';
import { environment } from '../../../environments/environment';

const API = environment.apiUrl;

describe('CvAssistApiService', () => {
  let service: CvAssistApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CvAssistApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('posts a bullet request to /cv-assist/bullet', () => {
    const body: AssistBulletRequest = {
      bullet: 'Worked on checkout',
      roleTitle: 'Dev',
      company: null,
      siblingBullets: [],
    };
    const response = {
      variants: [{ text: 'Led checkout', hasPlaceholder: false }],
    };
    let result: unknown;

    service.assist('bullet', body).subscribe((r) => (result = r));

    const req = httpMock.expectOne(`${API}/cv-assist/bullet`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush(response);
    expect(result).toEqual(response);
  });

  it('posts a summary request to /cv-assist/summary', () => {
    const body: AssistSummaryRequest = {
      currentSummary: null,
      experience: [],
      skills: ['Angular'],
    };

    service.assist('summary', body).subscribe();

    const req = httpMock.expectOne(`${API}/cv-assist/summary`);
    expect(req.request.body).toEqual(body);
    req.flush({ variants: [] });
  });

  it('posts a skills request to /cv-assist/skills', () => {
    const body: AssistSkillsRequest = {
      currentSkills: [],
      roleTitles: ['Dev'],
      bullets: ['Built X'],
    };

    service.assist('skills', body).subscribe();

    const req = httpMock.expectOne(`${API}/cv-assist/skills`);
    expect(req.request.body).toEqual(body);
    req.flush({ skills: [] });
  });
});
