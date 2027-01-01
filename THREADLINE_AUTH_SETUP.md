# Threadline sign-in setup

## Google login and signup

1. Open [Google Cloud Console](https://console.cloud.google.com/), choose the project selector, and select or create the Threadline project.
2. Open [Google Auth Platform → Branding](https://console.cloud.google.com/auth/branding). For a new project, choose **Get started**. Enter Threadline, a support email, and your contact email. Select **External** if customers from outside your Google Workspace need access. Finish the setup.
3. In [Audience](https://console.cloud.google.com/auth/audience), add your testing Google accounts under **Test users** if the project is in external testing mode.
4. Go to [Clients](https://console.cloud.google.com/auth/clients), then **Create client → Web application**. Name it **Threadline local**.
5. Use the same hostname in the browser and the app URL settings. For local development on localhost, enter the following values.

| Google field | Value |
| --- | --- |
| Authorized JavaScript origins | `http://localhost:3000` |
| Authorized redirect URIs | `http://localhost:3000/api/auth/callback/google` |

6. Click **Create**. Copy **Client ID** and **Client secret** immediately and store them securely. If a secret is already masked, create a replacement under that client. Keep any in-use secret until its replacement is working.
7. Fill the existing lines in the project root `.env`. Keep the secret server-side. Do not commit the credentials or the downloaded JSON.

```dotenv
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

8. Restart the development server with `npm run dev`. Visit [local signup](http://localhost:3000/sign-up) and choose **Sign up with Google**. Test with a fresh account, sign out, then use **Sign in with Google** with the same account. Threadline uses the Google account ID to identify returning users. A password account with the same email stays separate and must use its original sign-in method.
9. For deployment, configure a production web client using your actual HTTPS domain and the same callback path. Set the app URL and Google credentials in the deployment environment. Review the audience and publishing status before opening access to customers.

## Vercel deployment

Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients) and edit the **Web application** client whose ID is configured in Vercel. Preserve the local callback if the client is shared.

| Google field | Production value |
| --- | --- |
| Authorized JavaScript origins | `https://threadline-sable.vercel.app` |
| Authorized redirect URIs | `https://threadline-sable.vercel.app/api/auth/callback/google` |

In [Vercel project settings](https://vercel.com/dashboard), check **Environment Variables → Production**. Keep `AUTH_SECRET` stable and private. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and the correct `DATABASE_URL`. Both `AUTH_URL` and `NEXT_PUBLIC_APP_URL` should use `https://threadline-sable.vercel.app` without a trailing slash. Remove any conflicting legacy localhost URL in the hosted configuration. Keep localhost values in the local environment.

[Redeploy after changing Vercel settings](https://vercel.com/docs/environment-variables/managing-environment-variables). Check [the production provider list](https://threadline-sable.vercel.app/api/auth/providers) for the exact Google callback above. If the provider list gives HTTP 500, open Vercel Runtime Logs for that request and check the Auth.js error name. A missing [Auth.js secret](https://authjs.dev/getting-started/deployment) is one possible cause. Keep raw logs and secrets private.

## Email and password

Keep a stable `AUTH_SECRET` across all app instances. Set `NEXT_PUBLIC_APP_URL` to the browser origin for reset links. Check `.env.local` when diagnosing configuration because its settings override `.env` during ordinary local development.

Use `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (a bare address on a verified sending domain), and optionally `RESEND_FROM_NAME`. The alternative SMTP configuration uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and optionally `SMTP_FROM`. No Google mail permissions are required for Google sign-in.

Test email signup with a mailbox you control. Keep the signup tab open, enter the latest eight-digit code within ten minutes, and confirm that onboarding or the invitation appears. Check sign-out, sign-in and **Forgot password**. New email accounts are created only after code acceptance. Existing accounts keep their previous sign-in access.

## References

Google documents [consent and audience setup](https://developers.google.com/workspace/guides/configure-oauth-consent), [web client creation](https://developers.google.com/workspace/guides/create-credentials), and [client secret management](https://support.google.com/cloud/answer/15549257?hl=en-GB). The callback route follows the [Auth.js Google provider](https://authjs.dev/getting-started/providers/google).
