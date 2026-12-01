import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import type {
  CvAssistAction,
  CvAssistRequestMap,
  CvAssistResponseMap,
} from '@opticv/datatypes';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CvAssistApiService {
  private readonly http = inject(HttpClient);

  assist<A extends CvAssistAction>(
    action: A,
    body: CvAssistRequestMap[A],
  ): Observable<CvAssistResponseMap[A]> {
    return this.http.post<CvAssistResponseMap[A]>(
      `${environment.apiUrl}/cv-assist/${action}`,
      body,
    );
  }
}
