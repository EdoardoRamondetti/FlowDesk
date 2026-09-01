import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CommonService } from '../services/common-service';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule,RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {
  public success = signal(false)
  public errore = signal("")
  public loading = signal(false)
  private commonService:CommonService = inject(CommonService)

  forgotPasswordForm = new FormGroup({
    email: new FormControl('', [
      Validators.required,
      Validators.email
    ])
  });

  submit(){
    if (this.forgotPasswordForm.invalid) {
    this.forgotPasswordForm.markAllAsTouched();
    return;
    }

  const email = this.forgotPasswordForm.value.email;

  this.loading.set(true)

  this.commonService.passwordDimenticata(email!)?.subscribe({
        next: (data:any) => {
            console.log(data)
            this.success.set(true)
            this.loading.set(false)
        },
        error: (error: any) => {
            console.log(error);
            this.loading.set(false)
            if(error.status == 0){
              this.errore.set("Errore server")
              return
            }
            this.errore.set(error.error)
        }
    });

  }
}
