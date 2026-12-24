import { Link } from "react-router-dom";

export default function Privacy() {
  return (
    <main className="login">
      <div className="card" style={{ maxWidth: 640 }}>
        <h1>Privacy policy</h1>
        <p className="muted small">TExES Study Hub, a personal study app by Esther Burnett. Last updated December 23, 2026.</p>
        <h3>What this app stores</h3>
        <p>Your email address, and your study progress: flashcard ratings, quiz and practice exam results, and weak spots. If you sign in with Google, the app receives your email address from Google and uses only that.</p>
        <h3>Passwords</h3>
        <p>Passwords are handled by Supabase Auth. This app never sees or stores them.</p>
        <h3>Where it is kept</h3>
        <p>Your account and progress are stored with Supabase. The site is hosted on Vercel. A copy of your progress is also kept in your own browser so the app works quickly.</p>
        <h3>What it is not used for</h3>
        <p>Your data is not sold, shared with advertisers, or used for ads. There are no ad or tracking scripts in this app.</p>
        <h3>Deleting your data</h3>
        <p>Log in, open Account, and choose Delete my account. This permanently removes your login and all saved progress from the server.</p>
        <h3>Sessions</h3>
        <p>You are signed out automatically after 30 minutes without activity.</p>
        <p className="small"><Link to="/">Back to the app</Link></p>
      </div>
    </main>
  );
}
