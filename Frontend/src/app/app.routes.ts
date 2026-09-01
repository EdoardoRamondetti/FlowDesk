import { Routes } from '@angular/router';
import { Login } from './login/login';
import { ForgotPassword } from './forgot-password/forgot-password';
import { ResetPassword } from './reset-password/reset-password';
import { Registrazione } from './registrazione/registrazione';

export const routes: Routes = [
    { path: "", redirectTo: "login", pathMatch: "full" },
    { path: "login", component: Login },
    { path: "forgotPassword", component: ForgotPassword },
    { path: "reset-password", component: ResetPassword },
    { path: "registrazione", component:Registrazione }
];
