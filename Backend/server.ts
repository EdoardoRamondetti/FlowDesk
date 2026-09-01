//A.  Import delle librerie
import http from "http";
import url from "url";
import fs from "fs";
import express, { CookieOptions } from "express";
import dotenv from "dotenv";
import queryStringParser from "./queryStringParser";
import cors from "cors";
import https from "https";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import { OAuth2Client } from "google-auth-library";
import { Resend } from "resend";
import crypto from "crypto"
import path from "path";
import pool from "./config/database"

// Carica subito il file .env per evitare variabili undefined all'avvio
dotenv.config({
    path: ".env"
});

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const app: express.Express = express();

// ── MIDDLEWARE CORS UNIFICATO (Inserito subito a monte per evitare conflitti) ──
// Sostituisci il vecchio blocco app.use((req, res, next) => { ... }) con questo:
app.use(cors({
    origin: (origin, callback) => {
        // Accetta l'origine dell'app (http://localhost o https://localhost) o chiamate senza origine (es. Postman)
        if (!origin || origin.includes("localhost")) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true, // 👈 FONDAMENTALE per i cookie
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"]
}));

app.use((req, res, next) => {
    // Permette al popup di Google di comunicare con la tua app
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    res.setHeader("Cross-Origin-Embedder-Policy", "require-corp"); // Opzionale, ma aiuta con gli iframe
    next();
});

app.use(cookieParser());

const HTTPS_PORT = parseInt(process.env.HTTPS_PORT || "3000");
const HTTP_PORT = parseInt(process.env.HTTP_PORT || "3001"); // Porta di fallback per HTTP
const googleOAuth = JSON.parse(process.env.googleOAuth || "{}");

//Per invio email
const resend = new Resend(process.env.RESEND_API_KEY);

//C.  Lettura pagina di errore statica
let paginaErrore: string = "";
fs.readFile("./static/error.html", function (err, content) {
    if (err) {
        paginaErrore = "<h1> Risorsa non trovata </h1>";
    } else {
        paginaErrore = content.toString();
    }
});

// Chiavi SSL per HTTPS
const privateKey = fs.readFileSync("keys/privateKey.pem", "utf8");
const certificate = fs.readFileSync("keys/certificate.crt", "utf8");
const credentials = { "key": privateKey, "cert": certificate };
const jwtKey = fs.readFileSync("keys/jwtKey", "utf-8");

// ── AVVIO SERVER HTTPS ──
let httpsServer = https.createServer(credentials, app);
httpsServer.listen(HTTPS_PORT, "0.0.0.0", function () {
    console.log("🚀 Server in ascolto sulla porta HTTPS: " + HTTPS_PORT);
});

// ── AVVIO SERVER HTTP (Aggiunto per lo sviluppo con l'emulatore) ──
let httpServer = http.createServer(app);
httpServer.listen(HTTP_PORT, "0.0.0.0", function () {
    console.log("🔓 Server in ascolto sulla porta HTTP (senza SSL): " + HTTP_PORT);
});

//D.  Middleware standard
// 1. Request Log
app.use("/", function (req, res, next) {
    console.log(req.method + ": " + req.originalUrl);
    next();
});

// 2. Gestione risorse statiche
app.use("/", express.static("./static"));

// 3. Lettura dei parametri post
app.use("/", express.json({ "limit": "5mb" }));

// 4. Parsing dei parametri GET
app.use("/", queryStringParser);

// 5. Log dei parametri 
app.use("/", function (req: any, res, next) {
    if (req["parsedQuery"] && Object.keys(req["parsedQuery"]).length > 0)
        console.log("   Parametri Query: " + JSON.stringify(req["parsedQuery"]));
    if (req["body"] && Object.keys(req["body"]).length > 0)
        console.log("   Parametri Body: " + JSON.stringify(req["body"]));
    next();
});

// 6. Parsing dei cookies

// D2. Gestione login e token
// ATTENZIONE: 'secure' ora si disattiva dinamicamente se la chiamata arriva in HTTP normale

// D2. Gestione login e token
const cookiesOptions: CookieOptions = {
    "path": "/", 
    "httpOnly": true, 
    "secure": true,
    "maxAge": parseInt(process.env.DURATA_TOKEN!) * 1000, 
    "sameSite": "none" 
};

// 1. Servizio di Login/Logout/Signup
app.post("/api/login", async function (req, res, next) {
    const email: string = req.body.email?.toLowerCase().trim();
    const password: string = req.body.password;
    const rememberMe:boolean = req.body.rememberMe

    pool.query('SELECT NOW()')
    .then(result => {
        console.log("PostgreSQL collegato:", result.rows);
    })
    .catch(err => {
        console.error("Errore database:", err);
        return res.status(503).send("Errore di connessione al Database");
    });

    const result = pool.query(
        "SELECT * FROM utenti WHERE email = $1",
        [email]
    )

    result.catch(function (err) {
        console.error("Errore query login:", err);
        res.status(500).send("Errore interno del server");
    });

    result.then(function(dbUser:any){
        if (dbUser.rows.length == 0)
            res.status(401).send("Email o password non valide");
        else {
            const pswDB = dbUser.rows[0].password
            console.log("Password ricevuta:", password, "Password DB:", pswDB);
            bcrypt.compare(password, pswDB, function (err, ok) {
                if (err) {
                    console.error("Errore bcrypt:", err, " Stack errore: " ,err?.stack);
                    res.status(500).send("Errore interno del server");
                }
                else {
                    if (!ok)
                        res.status(401).send("Email o password non valide")
                    else {
                        const TOKEN = createToken(dbUser.rows[0],true);
                        if(rememberMe){
                            res.cookie("TOKEN", TOKEN, {
                            "path": "/", 
                            "httpOnly": true, 
                            "secure": true,
                            "maxAge": parseInt(process.env.DURATA_TOKEN_RICORDAMI!) * 1000,
                            "sameSite": "none" 
                            });
                            res.send({dbUser});
                            return
                        }
                        res.cookie("TOKEN", TOKEN, cookiesOptions);
                        res.send({"user":dbUser.rows[0]});
                    }
                }
            });
        }
    })
});

app.post("/api/passwordDimenticata", async function(req,res,next){
    const email = req.body.email

    pool.query('SELECT NOW()')
    .catch(err => {
        console.error("Errore database:", err);
        return res.status(503).send("Errore di connessione al Database");
    });

    const result = pool.query(
        "SELECT * FROM utenti WHERE email = $1",
        [email]
    )

    result.catch(function(err){
        console.error("Errore query login:", err);
        res.status(500).send("Errore interno del server");
    })

    result.then(async function(dbUser){
        if (dbUser.rows.length == 0){
            console.error("Richiesta reset password per email non presente");
            res.send({"result":"Email inviata"})
        }
        else {
            console.log(dbUser)
            const resetToken = crypto.randomBytes(32).toString('hex')
            const expiry = new Date(Date.now() + 15 * 60 * 1000)

            const resultUpdate = pool.query(`
            UPDATE utenti
            SET 
            reset_password_token = $1,
            reset_password_expiry = $2
            WHERE email = $3`,
            [resetToken, expiry, email])

            resultUpdate.catch(function(err){
                console.error("Errore query login:", err);
                res.status(500).send("Errore interno del server");
            })

            resultUpdate.then(async function(data){
                console.log(data)
                const resetLink = `http://localhost:4200/reset-password?token=${resetToken}`;
                try{
                    await sendResetEmail(email, resetLink)
                    res.send({"result":"Email inviata"})
                }
                catch(err){
                    res.status(500).send("Errore invio email")
                }
            })
        }
    })
})

app.patch("/api/reset-password-confirmed", async function(req,res,next){
    const token:string = req.body.token
    const newPassword:string = req.body.nuovaPassword

    pool.query('SELECT NOW()')
    .catch(err => {
        console.error("Errore database:", err);
        return res.status(503).send("Errore di connessione al Database");
    });

    const result = pool.query(
        `SELECT * FROM utenti WHERE reset_password_token = $1
         AND reset_password_expiry > NOW();`,
        [token]
    )

    result.then(async function(dbUser){
        if(dbUser.rows.length == 0)
            res.status(400).send("Link scaduto")
        else{
            console.log(dbUser.rows)
            const hashedPassword = await bcrypt.hash(newPassword, 10);

            const resultUpdate = pool.query(
                `UPDATE utenti SET password = $1, reset_password_token = NULL,
                 reset_password_expiry = NULL WHERE id = $2`,
                [hashedPassword, dbUser.rows[0].id]
            )

            resultUpdate.then(function(data){
                console.log("password aggiornata con successo")
                res.send({"res":"Password aggiornata con successo"})
            })

            resultUpdate.catch(function(err){
                console.error("Errore query aggiornamento password:", err)
                res.status(500).send("Errore interno del server")
            })
        }
    })

    result.catch(function(err){
        console.error("Errore query:", err)
        res.status(500).send("Errore interno del server")
    })
})

async function sendResetEmail(email:string, resetLink:string) {
    try {
        await resend.emails.send({
            from: 'FlowDesk <onboarding@resend.dev>',
            to: email,
            subject: 'Reimposta la password',
            html: `
                <h1>FlowDesk</h1>

                <p>Ciao,</p>

                <p>Abbiamo ricevuto una richiesta per reimpostare la password del tuo account.</p>

                <p>
                    <a href="${resetLink}">
                        Reimposta la password
                    </a>
                </p>

                <p>Questo link sarà valido per 15 minuti.</p>

                <p>Se non hai richiesto tu questa operazione, puoi ignorare questa email.</p>
            `
        });

    } catch(err) {
        console.error("Errore invio email:", err);
        throw err;
    }
}

app.post("/api/signup", async function (req, res, next) {
    const name: string = req.body.name?.trim();
    const email: string = req.body.email?.toLowerCase().trim();
    const phone: string = req.body.phone?.trim();
    const password: string = req.body.password;
    const confirmPassword: string = req.body.confirmPassword;
    const terms: boolean = req.body.terms;

    let hashedPassword:string = ""

    try {
        hashedPassword = await bcrypt.hash(password, 10);
    } catch (error) {
        return res.status(500).send("Errore durante la generazione dell'hash");
    }

    pool.query('SELECT NOW()')
    .catch(err => {
        console.error("Errore database:", err);
        return res.status(503).send("Errore di connessione al Database");
    });

    const result = pool.query(
        "SELECT * FROM utenti WHERE email = $1",
        [email]
    )

    result.catch(function (err) {
        console.error("Errore query login:", err);
        res.status(500).send("Errore interno del server");
    });

    result.then(async function(dbUser:any){
        if (dbUser.rows.length >= 1)
            res.status(409).send("Email già utilizzata");
        else {
            const creazioneUtente = pool.query(
                `INSERT INTO utenti
                    (name, email, phone, password)
                VALUES
                    ($1, $2, $3, $4)
                RETURNING id, name, email, phone, created_at`,
                [
                    name,
                    email,
                    phone || null,
                    hashedPassword
                ]
            );

            console.log(creazioneUtente)

            creazioneUtente.catch(function (err) {
                console.error("Errore query login:", err);
                res.status(500).send("Errore interno del server");
            });

            creazioneUtente.then(function(data:any){
                const TOKEN = createToken(data.rows[0])
                res.cookie("TOKEN",TOKEN,cookiesOptions)
                res.send({user: data.rows[0]});
            })
        }
    })
});

app.post("/api/loginWithGoogle",async function(req,res,next){
    const googleToken:any = req.body.googleToken
    const payloadGoogleToken:any = jwt.decode(googleToken)
    console.log("googleToken :" + payloadGoogleToken)
    
    pool.query('SELECT NOW()')
    .catch(err => {
        console.error("Errore database:", err);
        return res.status(503).send("Errore di connessione al Database");
    });

    const result = pool.query(
        "SELECT * FROM utenti WHERE email = $1",
        [payloadGoogleToken.email]
    )

    result.catch(function(err) {
        console.error("Errore query login:", err);
        res.status(500).send("Errore interno del server");
    })

    result.then(function(dbUser){
        if(dbUser.rows.length == 0){
            const newUser = pool.query(
                `INSERT INTO utenti (name, email, password)
                 VALUES ($1, $2, NULL)`,
                [
                    payloadGoogleToken.name ?? "",
                    payloadGoogleToken.email
                ]
            );

            newUser.catch(function(err){
                console.error("Errore query login:", err);
                res.status(500).send("Errore interno del server");
            })

            newUser.then(function(postgreResponse){
                let TOKEN = createToken(newUser)
                res.cookie("TOKEN", TOKEN,cookiesOptions)
                res.send({"ris":"ok"})
            })

        }
        else{
            let TOKEN = createToken(dbUser)
            res.cookie("TOKEN", TOKEN, cookiesOptions)
            res.send({username:payloadGoogleToken.email})
        }
    })
})
/*
app.post("/api/logout", async function (req: any, res, next) {
    const options = {
        ...cookiesOptions, maxAge: -1
    };
    res.cookie("TOKEN", "", options);
    res.send({ "ok": 1 });
});*/

// 2. Controllo TOKEN (Usa la rotta jolly per proteggere le API)
app.use("/api/", function (req: any, res, next) {
    if (!req.cookies || !req.cookies.TOKEN)
        res.status(403).send("Token mancante");
    else {
        const TOKEN = req.cookies.TOKEN;
        jwt.verify(TOKEN, jwtKey, function (err: any, payload: any) {
            if (err) {
                console.log("Token non valido o scaduto");
                res.status(403).send("Token non valido o scaduto");
            } else {
                next();
            }
        });
    }
});

//E.  Gestione delle risorse dinamiche
app.get("/api/check-token", (req, res, next) => {
    res.status(200).send({ status: "valid" });
});

//F. Default root e gestione degli errori
app.use("/", function (req, res, next) {
    if (req.originalUrl.startsWith("/api/")) {
        res.status(404).send("Risorsa non trovata");
    } else if (req.accepts("html")) {
        res.status(404).send(paginaErrore);
    } else
        res.sendStatus(404);
});

//G. Gestione degli errori globale
app.use("/", function (err: Error, req: express.Request, res: express.Response, next: express.NextFunction) {
    res.status(500).send(err.message);
    console.log("******** ERRORE ********: \n" + err.stack);
});

function createToken(data: any, rememberMe=false) {
    const now = Math.floor(((new Date()).getTime() / 1000));
    let payload
    if(!rememberMe){
        payload = {
        "id":      data.id,
        "username": data.name,
        "iat":      data.iat || now,
        "exp":      now + parseInt(process.env.DURATA_TOKEN!)
        };
    }
    else{
        payload = {
        "id":      data.id,
        "username": data.name,
        "iat":      data.iat || now,
        "exp":      now + parseInt(process.env.DURATA_TOKEN_RICORDAMI!)
        };
    }
    const token = jwt.sign(payload, jwtKey);
    console.log("Creato nuovo TOKEN", token);
    return token;
}