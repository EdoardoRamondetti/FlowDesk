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

  doLoginWithGoogle(token: string) {
    return this.dataStorage.inviaRichiesta("POST","/loginWithGoogle",{"googleToken":token})
  }

  passwordDimenticata(email:string){
    return this.dataStorage.inviaRichiesta("POST", "/passwordDimenticata", {email});
  }

  resetPassword(token:string,nuovaPassword:string){
    return this.dataStorage.inviaRichiesta("PATCH", "/reset-password-confirmed", {token, nuovaPassword});
  }

  signup(user:any){
    return this.dataStorage.inviaRichiesta("POST", "/signup", user);
  }
}
