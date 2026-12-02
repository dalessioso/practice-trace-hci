# Practice Trace Studio: CIS 1962 Final Project

## 1. Group Members

Ansh Gosain, Dhruv Darbha

## 2. Project Pitch

Practice Trace Studio is a collaborative music practice app that helps musicians make the most of their individual practice time and band rehearsals. Rather than spending rehearsal time figuring out which parts of a song everyone is struggling with, musicians can mark difficult sections as they practice on their own and share that feedback with the rest of the band.

The app includes a song library and arrangement editor where users can organize songs, edit instrument parts, and add rehearsal cues. Users import songs as MIDI files, which we parse into per-instrument tracks with measure boundaries so each part can be played, looped, and muted independently. During solo practice, musicians can loop specific measures, slow down or speed up playback, and isolate individual instruments to focus on their own parts. They can also mark sections they find challenging without having to stop playing. These markers, called “practice traces,” can be labeled with the type of difficulty, such as timing, notes, entrances, or transitions, and include additional notes. Each trace stays private until the musician decides to share it with the band.

When the band comes together to rehearse, everyone’s shared traces appear on a combined timeline, making it easy to see which sections need the most attention. From there, members can build a loop queue that organizes the passages they want to work on, along with their preferred tempos and number of repetitions. The app will also include version history so users can save and return to earlier arrangements.

One of the main technical goals of the project is to support real-time collaboration, so band members can work on arrangements, share practice traces, and adjust rehearsal plans together without needing to refresh the page. Ultimately, Practice Trace Studio aims to bridge the gap between practicing alone and rehearsing as a group, helping musicians spend less time figuring out what needs work and more time actually improving.

## 3. Tech Stack and Deployment

**Frontend:**

- React with Vite for building the application.
- Tailwind CSS and shadcn/ui for styling and reusable UI components.
- React Router for navigation between songs, solo practice, and band rehearsal views.
- Tone.js for musical playback, tempo adjustment, instrument synchronization, and looping.

**Backend:**

- Node.js and Express.js for backend APIs and application logic.
- Socket.IO for real-time synchronization between multiple users.
- PostgreSQL for storing users, bands, songs, arrangements, practice traces, and rehearsal queues.
- Prisma ORM for database interactions.
- Supabase for authentication and database hosting. The Express API and Socket.IO server verify Supabase JWTs on every request and connection, and enforce band membership before returning or modifying shared data.

**Deployment:**

- Vercel for hosting the React frontend.
- Render for hosting the Express and Socket.IO backend.
- Supabase for the hosted PostgreSQL database and authentication.

## 4. Milestone Goals

**November 19, Milestone Check-In:**

- Set up the Express backend, PostgreSQL database, and Prisma schema.
- Implement CRUD API endpoints for songs, arrangements, practice traces, and rehearsal queues.
- Implement private and shared practice trace functionality.
- Set up a basic Socket.IO server with a room for each band.
- Connect our frontend prototype to the backend and demonstrate persistent data storage.

**December 3, Project Presentation:**

- Complete the song library and basic arrangement editor.
- Implement solo practice functionality, including playback, tempo adjustment, and looping.
- Complete the practice trace interface with difficulty categories and notes.
- Build the collaborative rehearsal timeline and loop queue.
- Demonstrate multiple users simultaneously editing and viewing the same band workspace.

**December 10, Final Submission:**

- Implement arrangement version history and restoration.
- Refine real-time synchronization, authentication, and error handling.
- Polish the UI/UX and ensure responsiveness and accessibility.
- Test the application with multiple users and deploy the completed full-stack application.
- Submit the final GitHub repository and deployed application URL.

## 5. New Technologies and Extra Credit

**We plan to incorporate three technologies that extend beyond the course's core material:**

1. **Socket.IO:** Implement real-time multi-user collaboration, allowing musicians to simultaneously edit shared arrangements, add practice traces, and update rehearsal queues. This extends beyond a basic chat application by synchronizing interactive musical data across users.
2. **Prisma ORM:** Manage the relationships between musicians, bands, songs, arrangements, practice traces, and version history through a structured relational database.
3. **Tone.js:** Build an interactive music playback system supporting multiple instrument parts, tempo adjustments, measure-based looping, and synchronized playback.
