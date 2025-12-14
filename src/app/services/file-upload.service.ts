import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class FileUploadService {
  
  downloadBinaryData(dataId: string, mimeType: string): Observable<any> {
    // Mock PDF data - gerçek uygulamada backend'den gelecek
    console.log('Mock: PDF indiriliyor...', dataId);
    
    // Basit bir mock response
    return of({
      body: new ArrayBuffer(8)
    }).pipe(delay(500));
  }

  uploadFile(formData: FormData): Observable<any> {
    // Mock upload - gerçek uygulamada backend'e gönderilecek
    console.log('Mock: İmzalı PDF yükleniyor...');
    
    return of({
      success: true,
      fileId: 'mock-file-' + Date.now(),
      message: 'Dosya başarıyla yüklendi'
    }).pipe(delay(1000));
  }
}