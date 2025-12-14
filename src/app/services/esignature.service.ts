import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class ESignatureService {
  
  showLoginModal(): Promise<any> {
    console.log('Mock: Login modal gösteriliyor...');
    return Promise.resolve({ success: true });
  }

  signPdf(pdfBlob: Blob): Observable<any> {
    console.log('Mock: PDF imzalanıyor (legacy method)...');
    
    // Mock signed PDF
    return of({
      Result: {
        PdfBytes: 'bW9jay1zaWduZWQtcGRm' // mock base64
      }
    }).pipe(delay(2000));
  }
}