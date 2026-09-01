import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormControl, Validators, ReactiveFormsModule, FormGroup, AbstractControl, ValidationErrors } from '@angular/forms';
import { CommonService } from '../services/common-service';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule,RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword {
  private route:ActivatedRoute = inject(ActivatedRoute)
  private commonService:CommonService = inject(CommonService)

  private token:string = ""
  public viewPsw = signal(false)
  public loading = signal(false)
  public requestFailed = signal(false)
  public errore = signal("")
  public success = signal(false)

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;

    if (password === confirmPassword) {
      return null;
    }

    return { passwordMismatch: true };
}

  resetForm = new FormGroup({
    password: new FormControl('', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    ]),
    confirmPassword: new FormControl('', [
      Validators.required
    ])},
  {
    validators:this.passwordMatchValidator
  });

  ngOnInit(){
    this.route.queryParams.subscribe((params:any) => {
    this.token = params['token'];
    });

    this.resetForm.valueChanges.subscribe(() => {
    this.requestFailed.set(false);
    this.errore.set("");
  });
  }

  togglePsw(){
    this.viewPsw.set(!this.viewPsw())
  }

  submit(){
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.loading.set(true)

    this.commonService.resetPassword(this.token, this.resetForm.get("confirmPassword")?.value!)?.subscribe({
        next: (data) => {
            console.log(data)
            this.loading.set(false);
            this.success.set(true)
        },
        error: (error: any) => {
            console.log(error);
            this.loading.set(false);
            this.requestFailed.set(true);
            if(error.status == 0){
              this.errore.set("Errore server")
              return
            }
            this.errore.set(error.error)
        }
    });
  }
}
