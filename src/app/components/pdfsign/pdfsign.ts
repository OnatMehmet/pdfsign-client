import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PdfViewerModule } from 'ng2-pdf-viewer';
import { map } from 'rxjs/operators';
import { Subscription } from 'rxjs';

// Services
import { FileUploadService } from '../../services/file-upload.service';
import { ESignatureService } from '../../services/esignature.service';
import { ModalStateService } from '../../services/modal-state.service';
import { WebSocketESignatureService, EImzaResponse } from '../../services/websocket-esignature.service';

// Models
import { IModalInfo } from '../../models/modal-info';
import { ModalResult } from '../../models/modal-result';
import { DialogResult } from '../../models/modal-result';

interface Certificate {
  id: string;
  name: string;
  issuer: string;
  validFrom?: string;
  validTo?: string;
}

@Component({
  selector: 'app-pdfsign',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PdfViewerModule
  ],
  templateUrl: './pdfsign.html',
  styleUrls: ['./pdfsign.scss']
})
export class PdfSignComponent implements OnInit, AfterViewInit, OnDestroy, IModalInfo {
  // Modal properties
  public modalDialogTitle: string = 'Rapor PDF İmzalama';
  public modalDialogWidth = 900;
  public modalDialogHeight = 700;
  
  // Signals (Angular 17+ reactive state management)
  public errorMessage = signal<string>('');
  public successMessage = signal<string>('');
  public isWebSocketConnected = signal<boolean>(false);
  public isSigningInProgress = signal<boolean>(false);
  public isTestingConnection = signal<boolean>(false);
  
  // WebSocket properties
  public useWebSocketSigning: boolean = true;
  public selectedDll: string = 'akisp11.dll';
  public dllOptions: Array<{value: string, label: string}> = [];
  
  private pdfBytes?: Blob;
  //private pdfBase64Hash?: string;
  private pdfBase64Hash?: string = 'JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAgMCA2MTIgNzkyXQovQ29udGVudHMgNCAwIFIKL1Jlc291cmNlcyA8PAovRm9udCA8PAovRjEgNSAwIFIKPj4KPj4KPj4KZW5kb2JqCjQgMCBvYmoKPDwKL0xlbmd0aCA0NAo+PgpzdHJlYW0KQlQgL0YxIDE4IFRmIDcyIDcyMCBUZCAoRWltemEgVGVzdCkgVGoKRVQKZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQovQmFzZUZvbnQgL0hlbHZldGljYQo+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmCjAwMDAwMDAwMTAgMDAwMDAgbgowMDAwMDAwMDYwIDAwMDAwIG4KMDAwMDAwMDExNyAwMDAwMCBuCjAwMDAwMDAyMjAgMDAwMDAgbgowMDAwMDAwMzE1IDAwMDAwIG4KdHJhaWxlcgo8PAovU2l6ZSA2Ci9Sb290IDEgMCBSCj4+CnN0YXJ0eHJlZgozOTQKJSVFT0Y=';
  private dataId?: string;
  private subscriptions: Subscription[] = [];
  
  @ViewChild('pdfViewer') public pdfViewer: any;

  constructor(
    private fileUploadService: FileUploadService,
    private esignatureService: ESignatureService,
    private modalStateService: ModalStateService,
    private wsESignatureService: WebSocketESignatureService
  ) {
    this.dllOptions = this.wsESignatureService.dllOptions;
  }

  public setInputParameter(inputParameter: any): void {
    this.dataId = inputParameter;
  }

  ngOnInit(): void {
    // WebSocket mesajlarını dinle
    this.subscriptions.push(
      this.wsESignatureService.getMessages().subscribe(response => {
        this.handleWebSocketMessage(response);
      })
    );

    // WebSocket bağlantı durumunu dinle
    this.subscriptions.push(
      this.wsESignatureService.getConnectionStatus().subscribe(connected => {
        this.isWebSocketConnected.set(connected);
        if (!connected && this.useWebSocketSigning) {
          this.errorMessage.set('WebSocket bağlantısı koptu. Lütfen TurkTrust istemci uygulamasının çalıştığından emin olun.');
        }
      })
    );

    // Otomatik bağlantı kur
    if (this.useWebSocketSigning) {
      this.connectToWebSocket();
    }
  }

  ngAfterViewInit(): void {
    if (this.dataId) {
      this.downloadFile(this.dataId).subscribe(
        (res: Blob) => {
          this.pdfBytes = res;
          if (this.pdfViewer) {
            this.pdfViewer.pdfSrc = res;
            this.pdfViewer.refresh();
          }
          
          // PDF'den hash oluştur
          this.blobToBase64(res).then(base64 => {
            this.pdfBase64Hash = base64;
          });
        }
      );
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  /**
   * WebSocket bağlantısını kur
   */
  connectToWebSocket(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    
    const kullaniciId = 'angular_user_' + Date.now();
    
    this.wsESignatureService.connect(kullaniciId).subscribe(
      connected => {
        if (connected) {
          console.log('WebSocket bağlantısı başarılı');
          this.successMessage.set('E-imza servisi ile bağlantı kuruldu');
          
          setTimeout(() => {
            this.testConnection();
          }, 500);
        } else {
          this.errorMessage.set('WebSocket bağlantısı kurulamadı. TurkTrust istemci uygulamasının çalıştığından emin olun.');
        }
      }
    );
  }

  /**
   * Bağlantı testi
   */
  testConnection(): void {
    if (!this.isWebSocketConnected()) {
      this.errorMessage.set('WebSocket bağlantısı yok');
      return;
    }

    this.isTestingConnection.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      this.wsESignatureService.testConnection();
    } catch (error: any) {
      this.errorMessage.set(error.message);
      this.isTestingConnection.set(false);
    }
  }

  /**
   * WebSocket mesajlarını işle
   */
  private handleWebSocketMessage(response: EImzaResponse): void {
    console.log('İşlem ID:', response.islemId, 'Yanıt:', response);

    // Hata kontrolü
    if (response.hataMesaji) {
      this.errorMessage.set(response.hataMesaji);
      this.isSigningInProgress.set(false);
      this.isTestingConnection.set(false);
      return;
    }

    // İşlem tipine göre aksiyon al
    switch (response.islemId) {
      case '1':
        this.handleConnectionTestResponse(response);
        break;
      case '9':
        this.handleCardTypeResponse(response);
        break;
      case '12':
      case '2':
        this.handleSignResponse(response);
        break;
        case '14':
          this.handleSignResponse(response);
          console.log("OCSP yanıtı alındı");
          break;
      default:
        console.log('Bilinmeyen işlem ID:', response.islemId);
    }
  }

  /**
   * Bağlantı testi yanıtını işle
   */
  private handleConnectionTestResponse(response: EImzaResponse): void {
    this.isTestingConnection.set(false);
    if (response.data) {
      this.successMessage.set('Bağlantı testi başarılı: ' + response.data);
    }
  }

  /**
   * Kart tipi yanıtını işle
   */
  private handleCardTypeResponse(response: EImzaResponse): void {
    if (response.data) {
      this.successMessage.set('Kart kütüphanesi ayarlandı: ' + response.data);
      console.log('Kart tipi belirlendi:', this.selectedDll);
    }
  }

  /**
   * İmza yanıtını işle
   */
  private handleSignResponse(response: EImzaResponse): void {
    this.isSigningInProgress.set(false);

    if (response.data) {
      const signedData = response.data;
      const first = response.data.indexOf('#');
      const second = response.data.indexOf('#', first + 1);

      const tc = response.data.slice(0, first);
      const adsoyad = response.data.slice(first + 1, second);
      const pdf = response.data.slice(second + 1);

      console.log( "İmzlayan TC: " +tc); // tc
      console.log("İmzalayan Adı Soyadı: " + adsoyad); // ad soyad
      console.log("PDF Base64: " + pdf); // pdf

      console.log('İmzalı veri alındı, uzunluk:', signedData.length);
      this.uploadSignedPdf(signedData);
    } else {
      this.errorMessage.set('İmzalanmış veri alınamadı');
    }
  }

  /**
   * İmzalanmış PDF'i sunucuya yükle
   */
  private uploadSignedPdf(base64Data: string): void {
    try {
      const formData = new FormData();
      const blob = this.b64toBlob(base64Data, 'application/pdf');
      formData.append('PdfBytes', blob);

      this.fileUploadService.uploadFile(formData).subscribe(
        upres => {
          this.successMessage.set('PDF başarıyla imzalandı ve yüklendi');
          
          setTimeout(() => {
            const modalResult = new ModalResult();
            modalResult.dialogResult = DialogResult.OK;
            modalResult.resultValue = upres;
            this.modalStateService.executeAction(this, modalResult);
          }, 1000);
        },
        err => {
          this.errorMessage.set(err.error?.Message || 'Dosya yükleme hatası');
        }
      );
    } catch (error: any) {
      this.errorMessage.set('İmzalı dosya işlenirken hata oluştu: ' + error.message);
    }
  }

  /**
   * Kart kütüphanesini değiştir
   */
  onDllChange(): void {
    if (!this.isWebSocketConnected()) {
      this.errorMessage.set('WebSocket bağlantısı yok');
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      this.wsESignatureService.sendCardType(this.selectedDll);
      console.log('Kart kütüphanesi gönderildi:', this.selectedDll);
    } catch (error: any) {
      this.errorMessage.set(error.message);
    }
  }

  /**
   * PDF'i imzala
   */
  onSignPdf(): void {
    if (this.useWebSocketSigning) {
      this.onSignPdfWithWebSocket();
    } else {
      this.onSignPdfLegacy();
    }
  }

  /**
   * WebSocket ile PDF imzala
   */
  onSignPdfWithWebSocket(): void {
    if (!this.isWebSocketConnected()) {
      this.errorMessage.set('WebSocket bağlantısı yok. Lütfen önce bağlantı kurun.');
      return;
    }

    if (!this.pdfBase64Hash) {
      this.errorMessage.set('PDF yüklenmedi');
      return;
    }

    this.isSigningInProgress.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      this.wsESignatureService.sendCardType(this.selectedDll);
      
      setTimeout(() => {
        this.wsESignatureService.signWithCAdESUI(this.pdfBase64Hash!, false);
      }, 500);
    } catch (error: any) {
      this.errorMessage.set('İmza gönderilirken hata oluştu: ' + error.message);
      this.isSigningInProgress.set(false);
    }
  }

  /**
   * Eski yöntemle PDF imzala
   */
  onSignPdfLegacy(): void {
    if (!this.pdfBytes) {
      this.errorMessage.set('PDF yüklenmedi');
      return;
    }

    this.esignatureService.showLoginModal().then(() => {
      this.esignatureService.signPdf(this.pdfBytes!).subscribe(
        r => {
          const formData = new FormData();
          const byteCharacters = this.b64toBlob(r.Result.PdfBytes, 'application/pdf');
          formData.append('PdfBytes', byteCharacters);
          
          this.fileUploadService.uploadFile(formData).subscribe(
            upres => {
              const modalResult = new ModalResult();
              modalResult.dialogResult = DialogResult.OK;
              modalResult.resultValue = upres;
              this.modalStateService.executeAction(this, modalResult);
            },
            err => {
              this.errorMessage.set(err.error?.Message || 'Dosya yükleme hatası');
            }
          );
        },
        err => {
          this.errorMessage.set(err.error?.Message || 'İmzalama hatası');
        }
      );
    });
  }

  /**
   * İmzalama yöntemini değiştir
   */
  toggleSigningMethod(): void {
    this.useWebSocketSigning = !this.useWebSocketSigning;
    this.errorMessage.set('');
    this.successMessage.set('');

    if (this.useWebSocketSigning && !this.isWebSocketConnected()) {
      this.connectToWebSocket();
    }
  }

  onCancel(): void {
    const modalResult = new ModalResult();
    modalResult.dialogResult = DialogResult.CANCEL;
    this.modalStateService.executeAction(this, modalResult);
  }

  // Yardımcı metodlar
  private downloadFile(dataId: string): any {
    const input = { dataId: dataId, mimeType: 'application/pdf' };
    return this.fileUploadService.downloadBinaryData(input.dataId, input.mimeType).pipe(
      map((result: any) => {
        return new Blob([result.body]);
      })
    );
  }

  private b64toBlob(b64Data: string, contentType = '', sliceSize = 512): Blob {
    const byteCharacters = atob(b64Data);
    const byteArrays = [];
    
    for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
      const slice = byteCharacters.slice(offset, offset + sliceSize);
      const byteNumbers = new Array(slice.length);
      
      for (let i = 0; i < slice.length; i++) {
        byteNumbers[i] = slice.charCodeAt(i);
      }
      
      const byteArray = new Uint8Array(byteNumbers);
      byteArrays.push(byteArray);
    }
    
    return new Blob(byteArrays, { type: contentType });
  }

  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        const base64 = base64String.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}