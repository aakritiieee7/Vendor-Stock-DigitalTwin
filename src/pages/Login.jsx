import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../components/Logo.jsx";

export default function Login() {
  const navigate = useNavigate();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");

  const onSubmit = (e) => {
    e.preventDefault();
    // TODO: call the auth endpoint. For the demo, any input opens the dashboard.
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
          <li><span>1</span>Forecasts that account for days the shelf was empty</li>
          <li><span>2</span>Transfers between depots suggested before new orders</li>
          <li><span>3</span>Every order explained in rupees, approved by you</li>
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
              Email or mobile number
              <input type="text" autoComplete="username" placeholder="name@company.com" value={user} onChange={(e) => setUser(e.target.value)} />
            </label>
            <label className="field">
              <span className="row-between">
                <span>Password</span>
                <a href="#forgot" className="field-link">Forgot password?</a>
              </span>
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="checkbox">
              <input type="checkbox" /> Keep me signed in on this device
            </label>
            <button type="submit" className="btn btn-primary full">Sign in</button>
          </form>
          <div className="divider"><span />or<span /></div>
          <Link to="/app" className="btn btn-outline full">Explore with demo data</Link>
          <p className="muted small center">
            New distributor? <a href="#request" className="strong">Request access</a>
          </p>
        </div>
      </main>
    </div>
  );
}
