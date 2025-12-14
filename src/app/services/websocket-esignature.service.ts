import { Injectable } from '@angular/core';
import { Subject, Observable, BehaviorSubject } from 'rxjs';

export interface WebSocketMessage {
  data: string;
  kullaniciId: string;
  received: string;
  islemId: string;
  sertifikaId: string;
  hataMesaji?: string;
  akilliKartIsim?: string;
}

export interface EImzaResponse {
  data: string;
  islemId: string;
  kullaniciId: string;
  hataMesaji: string;
  sertifikaId: string;
  akilliKartIsim: string;
}

export interface DllOption {
  value: string;
  label: string;
}

@Injectable({
  providedIn: 'root'
})
export class WebSocketESignatureService {
  private webSocket: WebSocket | null = null;
  private messageSubject = new Subject<EImzaResponse>();
  private connectionSubject = new BehaviorSubject<boolean>(false);
  private address: string = 'localhost';//'127.0.0.1';
  private port: string = '8080';
  private uri: string = '';
  private kullaniciId: string = '';

  // DLL/Kart kütüphanesi seçenekleri
  public readonly dllOptions: DllOption[] = [
    { value: 'akisp11.dll', label: 'Turktrust, Tubitak' },
    { value: 'eTPKCS11.dll', label: 'E-güven' },
    { value: 'aetpkss1.dll', label: 'E-Tuğra' }
  ];

  constructor() { }

  /**
   * WebSocket bağlantısını başlatır
   * @param kullaniciId Kullanıcı ID (varsayılan: test)
   * @param address Sunucu adresi (varsayılan: 127.0.0.1)
   * @param port Port numarası (varsayılan: 8080)
   */
  connect(kullaniciId: string = 'test', address?: string, port?: string): Observable<boolean> {
    if (address) this.address = address;
    if (port) this.port = port;
    this.kullaniciId = kullaniciId;

    if (this.webSocket) {
      this.webSocket.close();
    }

    const path = `ws://${this.address}:${this.port}/ws/${this.uri}`;
    
    try {
      this.webSocket = new WebSocket(path, 'sec-websocket-protocol');

      this.webSocket.onopen = () => {
        console.log('WebSocket bağlantısı kuruldu:', path);
        this.connectionSubject.next(true);
      };

      this.webSocket.onmessage = (event) => {
        try {
          const response: EImzaResponse = JSON.parse(event.data);
          console.log('WebSocket mesajı alındı:', response);
          this.messageSubject.next(response);
        } catch (error) {
          console.error('Mesaj parse hatası:', error);
        }
      };

      this.webSocket.onerror = (error) => {
        console.error('WebSocket hatası:', error);
        this.connectionSubject.next(false);
      };

      this.webSocket.onclose = () => {
        console.log('WebSocket bağlantısı kapatıldı');
        this.connectionSubject.next(false);
      };
    } catch (error) {
      console.error('WebSocket oluşturma hatası:', error);
      this.connectionSubject.next(false);
    }

    return this.connectionSubject.asObservable();
  }

  /**
   * JSON formatında mesaj oluşturur
   */
  private toJsonBlock(stringData: string, islemId: string, sertifikaId: string = 'sertifikaId'): string {
    const jsonBlock: WebSocketMessage = {
      data: stringData,
      kullaniciId: this.kullaniciId,
      received: '',
      islemId: islemId,
      sertifikaId: sertifikaId
    };
    return JSON.stringify(jsonBlock);
  }

  /**
   * WebSocket üzerinden veri gönderir
   */
  private sendData(stringData: string, islemId: string): void {
    if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
      const message = this.toJsonBlock(stringData, islemId);
      this.webSocket.send(message);
      console.log('Mesaj gönderildi:', message);
    } else {
      console.error('WebSocket bağlantısı açık değil');
      throw new Error('WebSocket bağlantısı açık değil. Lütfen önce bağlantı kurun.');
    }
  }

  /**
   * Sertifika ID ile veri gönderir
   */
  private sendDataWithSertId(stringData: string, islemId: string, sertifikaId: string): void {
    if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
      const message = this.toJsonBlock(stringData, islemId, sertifikaId);
      this.webSocket.send(message);
      console.log('Mesaj gönderildi (sertifika ile):', message);
    } else {
      console.error('WebSocket bağlantısı açık değil');
      throw new Error('WebSocket bağlantısı açık değil. Lütfen önce bağlantı kurun.');
    }
  }

  /**
   * Gelen mesajları dinlemek için Observable döner
   */
  getMessages(): Observable<EImzaResponse> {
    return this.messageSubject.asObservable();
  }

  /**
   * Bağlantı durumunu döner
   */
  getConnectionStatus(): Observable<boolean> {
    return this.connectionSubject.asObservable();
  }

  /**
   * Bağlantının açık olup olmadığını kontrol eder
   */
  isConnected(): boolean {
    return this.webSocket !== null && this.webSocket.readyState === WebSocket.OPEN;
  }

  /**
   * WebSocket bağlantısını kapatır
   */
  disconnect(): void {
    if (this.webSocket) {
      this.webSocket.close();
      this.webSocket = null;
      this.connectionSubject.next(false);
    }
  }

  /**
   * Bağlantı testi yapar
   * islemId: "1"
   */
  testConnection(): void {
    this.sendData('', '1');
  }

  /**
   * Kart tipi/DLL gönderir
   * islemId: "9"
   */
  sendCardType(dllName: string): void {
    this.sendData(dllName, '9');
  }

  /**
   * CAdES imzalama işlemi başlatır (UI ile)
   * islemId: "14" (false gönder) ve "12" (hash değeri ile imzalama)
   */
  signWithCAdESUI(base64Hash: string, useCAdES: boolean = false): void {
    // Önce CAdES tercihini gönder
    this.sendData(useCAdES ? 'true' : 'false', '14');
    // Sonra hash değerini imzalat
    this.sendData(base64Hash, '12');
  }

  /**
   * Direkt imzalama işlemi
   * islemId: "12"
   */
  signData(base64Hash: string, sertifikaId?: string): void {
    if (sertifikaId) {
      this.sendDataWithSertId(base64Hash, '12', sertifikaId);
    } else {
      this.sendData(base64Hash, '12');
    }
  }

  /**
   * İstemci uygulamasını kapatır
   * islemId: "11"
   */
  closeClientApplication(): void {
    this.sendData('', '11');
  }

  /**
   * Kullanıcı ID'sini ayarlar
   */
  setKullaniciId(kullaniciId: string): void {
    this.kullaniciId = kullaniciId;
  }

  /**
   * Kullanıcı ID'sini döner
   */
  getKullaniciId(): string {
    return this.kullaniciId;
  }
}