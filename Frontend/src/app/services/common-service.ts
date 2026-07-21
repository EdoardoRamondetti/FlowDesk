import { inject, Injectable } from '@angular/core';
import { DataStorage } from './data-storage';

@Injectable({
  providedIn: 'root',
})
export class CommonService {
  private dataStorage:DataStorage = inject(DataStorage)

  login(user:any) {
    // facciamo chiamata POST in modo che i parametri non vengano accodati alla url rendendo il tutto più sicuro
    return this.dataStorage.inviaRichiesta("POST", "/login", user);
  }
}
