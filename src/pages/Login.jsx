import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { auth } from "../api/client.js";
import Logo from "../components/Logo.jsx";

export default function Login() {
  const navigate = useNavigate();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const onSubmit = async (e) => {
    e.preventDefault();
    if (!auth) return setError("Supabase sign-in is not configured.");
    const result = await auth.signInWithPassword({ email: user.trim(), password });
    if (result.error) return setError(result.error.message);
    navigate("/app");
  };

  return (
    <div className="login">
      <aside className="login-side">
        <Link to="/" className="plain-link"><Logo /></Link>
        <div className="stack-sm narrow-sm">
          <h1>Your reorder plan is ready when you are.</h1>
          <p>Sign in to see today's orders, transfer suggestions and stock at risk across your depots.</p>
        </div>
        <ul className="login-points">
          <li><span>1</span>Check for days with no closing stock</li>
          <li><span>2</span>Compare sales and stock across depots</li>
          <li><span>3</span>Review the cost of each suggested order</li>
        </ul>
        <span className="login-foot">Built for the Build to Lead Challenge 2026</span>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <div className="stack-xs">
            <h2>Sign in</h2>
            <p className="muted">Welcome back. Use your distributor account.</p>
          </div>
          <form className="stack-md" onSubmit={onSubmit}>
            <label className="field">
              Email
              <input required type="email" autoComplete="username" placeholder="name@company.com" value={user} onChange={(e) => setUser(e.target.value)} />
            </label>
            <label className="field">
              <span className="row-between">
                <span>Password</span>
              </span>
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && <p role="alert" className="text-red">{error}</p>}
            <button type="submit" className="btn btn-primary full">Sign in</button>
          </form>
          <div className="divider"><span />or<span /></div>
          <Link to="/app" className="btn btn-outline full">Explore with demo data</Link>
        </div>
      </main>
    </div>
  );
}
