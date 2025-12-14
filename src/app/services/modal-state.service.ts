import { Injectable } from '@angular/core';
import { ModalResult } from '../models/modal-result';
import { IModalInfo } from '../models/modal-info';

@Injectable({
  providedIn: 'root'
})
export class ModalStateService {
  
  executeAction(component: IModalInfo, result: ModalResult): void {
    console.log('Modal kapatılıyor, sonuç:', result);
    // Gerçek uygulamada modal kapatma ve parent'a sonuç gönderme
    alert(`İşlem tamamlandı!\nSonuç: ${result.dialogResult}\nDosya: ${JSON.stringify(result.resultValue)}`);
  }
}