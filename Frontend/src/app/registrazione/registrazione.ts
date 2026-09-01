import { Component, inject, signal } from '@angular/core';
import { FormControl, Validators, ReactiveFormsModule, FormGroup, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CommonService } from '../services/common-service';
import { environment } from '../../environments/environment.development';

declare  const google:any

@Component({
  selector: 'app-registrazione',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registrazione.html',
  styleUrl: './registrazione.css',
})
export class Registrazione {
  public viewPsw = signal(false)
  public registerFailed = signal(false)
  public errore = signal("")
  public loading = signal(false)
  public signupFailed = signal(false)

  private commonService:CommonService = inject(CommonService)

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;

    if (!password || !confirmPassword) {
      return null;
    }

    return password === confirmPassword
      ? null
      : { passwordMismatch: true };
  }

  registerForm = new FormGroup(
  {
    name: new FormControl('', [
      Validators.required,
      Validators.minLength(2)
    ]),

    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),

    phone: new FormControl('', [
      Validators.pattern(/^[0-9]{10}$/)
    ]),

    password: new FormControl('', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    ]),

    confirmPassword: new FormControl('', [
      Validators.required
    ]),

    terms : new FormControl(false, [
      Validators.requiredTrue
    ])
  },
  {
    validators: this.passwordMatchValidator
  }
);

  ngAfterViewInit() {
      const checkGoogle = setInterval(() => {
          if (typeof google !== 'undefined') {
              console.log(typeof google != undefined)
              clearInterval(checkGoogle);
              this.initGoogle();
          }
      }, 100);
  }

  initGoogle() {
          const buttonContainer = document.getElementById("myGoogleDiv");
          console.log(buttonContainer)
  
          if (!buttonContainer) return;
  
          buttonContainer.innerHTML = "";
  
          google.accounts.id.initialize({
              client_id: environment.googleClientId,
              callback: (response: any) => this.loginWithGoogle(response),
          });
  
          google.accounts.id.renderButton(
              buttonContainer,
              {
                  theme: "outline",
                  size: "large",
                  type: "standard",
                  text: "continue_with",
                  shape: "rectangular",
                  logo_alignment: "center",
              }
          );
      }

  loginWithGoogle(response: any) {
        console.log("Google token:", response.credential);

        if (!response.credential) return;

        const googleToken = response.credential;

        this.loading.set(true)

        // 🔥 chiamata al backend
        this.commonService.doLoginWithGoogle(googleToken)?.subscribe({
            next: (data) => {
              console.log(data)
              this.loading.set(false)
              //this.router.navigate(['/main']);
            },
            error: (error: any) => {
              console.log(error);
              this.loading.set(false);
              this.registerFailed.set(true)
              if(error.status == 0){
                this.errore.set("Errore server")
                return
              }
              this.errore = error.error
            }
        });
    }

  togglePsw(){
    this.viewPsw.set(!this.viewPsw())
  }

  submit(){
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const user = {
      name: this.registerForm.get("name")?.value,
      email: this.registerForm.get("email")?.value,
      phone: this.registerForm.get("phone")?.value,
      password: this.registerForm.get("password")?.value,
      confirmPassword: this.registerForm.get("confirmPassword")?.value,
      terms: this.registerForm.get("terms")?.value
    };

    this.loading.set(true)

    this.commonService.signup(user)?.subscribe({
       next: (data) => {
            console.log(data)
            this.loading.set(false)
            //this.router.navigate(['/main']);
        },
        error: (error: any) => {
            console.log(error)
            this.loading.set(false)
            this.signupFailed.set(true)
            if(error.status == 0){
              this.errore.set("Errore server")
              return
            }
            this.errore.set(error.error)
        }
    })
  }
}
