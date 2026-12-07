# Practice Trace · CIS 4120/5120

Choose a passage in a song, practice it alone, and share the bars your band should rehearse together. This edition builds on [Ansh Gosain and Dhruv Darbha’s Practice Trace Studio](https://github.com/gosainansh8/practice-trace-studio). The original commits and sample credits are preserved. The HCI integration was developed with OpenAI Codex.

## Class demo

The [interactive demo](https://practice-trace-hci.vercel.app/demo) opens *Cold Morning* at the bridge. Visitors can mark a bar, share it with the sample band, and loop it in rehearsal. Demo marks stay in the visitor’s tab. The presentation QR opens this demo for signed-out visitors and the song library for signed-in musicians.

For a multi-person rehearsal or a microphone recording, open [the hosted practice room](https://practice-trace-hci.vercel.app/practice) and sign in with a band account.

1. As Maya on guitar, choose **Bridge** in *Cold Morning*. At bar 57, type “Come in with the kick after the break” and select **Save trace**. The new note appears first under **My traces**. During playback, **M** drops a mark you can annotate later.
2. Turn on **Share with band** for that trace. Select **View in rehearsal** to see Maya’s words next to the bar and loop it with the band. In a second browser signed in as Jordan, open **Rehearsal → Read shared traces** to find the same note.
3. To demonstrate the recording requirement, return to Practice and select **Record take**. Record ten seconds, preview the take, then select **Save take and mark bar**. A second session signed in as Maya can replay it under **My recordings**.
4. Select a measure on the note sheet to jump to its bar. The Hello World and style examples are at **/style-guide**.

## Hosting

Supabase stores the songs, musicians, and takes. Vercel serves the React client. The API can run in the same Vercel project or as a Render web service. For a single Vercel project, set VITE_API_URL and CLIENT_ORIGIN to the public Vercel origin, and configure the database and Supabase server credentials as production environment variables. Only the public Supabase URL, publishable key, and API origin use the VITE_ prefix.

- Render: create a service from the repository blueprint. Set DATABASE_URL to the Supabase transaction pooler URL with pgbouncer=true and DIRECT_URL to the session pooler URL. Set SUPABASE_URL and CLIENT_ORIGIN (exact Vercel origin). Use JWT signing keys with JWKS or set the legacy JWT secret only for an HS256 project. Leave DEV_AUTH false.
- For MIDI uploads and optional demo-account seeding, put SUPABASE_SERVICE_ROLE_KEY in Render and create a private storage bucket named midi. Practice recordings use the PracticeTake database table, with the same authentication and song membership checks as traces.
- Vercel: import this repo, choose Vite and the client root, set VITE_API_URL to the Render origin, and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public client key). Add the Vercel origin to the Supabase Auth URL configuration. Build after setting the variables.
- To populate a fresh hosted project, set a unique DEMO_PASSWORD in the backend environment and run npm run db:seed from the repository root after migrations. The seed preserves an existing demo band. Sign in as maya@papersuns.demo using that password. For class, use sample data.

## Local development

Requires Node 22.12+ or 24 and PostgreSQL. Install with npm ci. Set server/.env using server/.env.example. For a local demo, use a dedicated local database, DEV_AUTH=true and a random local signing secret. Leave Supabase variables empty. Set VITE_API_URL in client/.env.local to the local server origin. From server run npx prisma migrate deploy and npx prisma generate, then from the root run npm run db:seed and npm run dev. The sample sign-in buttons are available only in local development. npm run build builds both workspaces. npm test runs the existing API and music clustering checks.
