export enum DialogResult {
  OK = 1,
  CANCEL = 0
}

export class ModalResult {
  dialogResult: DialogResult = null as any; 
  resultValue: any;
}