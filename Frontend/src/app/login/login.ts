import { Component, inject, signal } from '@angular/core';
import { FormsModule, FormControl, Validators, ReactiveFormsModule, FormGroup } from '@angular/forms';
import { CommonService } from '../services/common-service';

@Component({
  selector: 'app-login',
  imports: [FormsModule,ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  public viewPsw = signal(false)
  private commonService:CommonService = inject(CommonService)
  public loginFailed:boolean = false
  public errore:string = ""
  public loading = signal(false)
  
  loginForm = new FormGroup({
    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),
    password: new FormControl('', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    ])
  });
  

  togglePsw(){
    this.viewPsw.set(!this.viewPsw())
  }

  submit(){
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const user = {
            email: this.loginForm.get("email")?.value,
            password: this.loginForm.get("password")?.value
        };

    console.log(user)
    this.loading.set(true)

    this.commonService.login(user)?.subscribe({
        next: (data) => {
            console.log(data)
            this.loading.set(false);
            //this.router.navigate(['/main']);
        },
        error: (error: any) => {
            console.log(error);
            this.loading.set(false);
            this.loginFailed = true;
            this.errore = error.error
        }
    });
  }
}
