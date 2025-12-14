import { Routes } from '@angular/router';

export const routes: Routes = [
      {
    path: '',
    redirectTo: 'pdfsign',
    pathMatch: 'full'
  },
  {
    path: 'pdfsign',
    loadComponent: () =>
      import('./components/pdfsign/pdfsign')
        .then(m => m.PdfSignComponent)
  }
    
];
