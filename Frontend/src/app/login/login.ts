import { Component, inject, signal } from '@angular/core';
import { FormControl, Validators, ReactiveFormsModule, FormGroup } from '@angular/forms';
import { CommonService } from '../services/common-service';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../environments/environment.development';

declare const google: any;

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  public viewPsw = signal(false)
  private commonService:CommonService = inject(CommonService)
  public router:Router = inject(Router)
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
    ]),
    rememberMe: new FormControl(false)
  });
  
  ngOnInit(){
    this.loginForm.valueChanges.subscribe(() => {
    this.loginFailed = false;
    this.errore = "";
    });
  }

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
              this.loginFailed = true;
              if(error.status == 0){
                this.errore = "Errore server"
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
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const user = {
            email: this.loginForm.get("email")?.value,
            password: this.loginForm.get("password")?.value,
            rememberMe: this.loginForm.get("rememberMe")?.value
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
            if(error.status == 0){
              this.errore = "Errore server"
              return
            }
            this.errore = error.error
        }
    });
  }
}
