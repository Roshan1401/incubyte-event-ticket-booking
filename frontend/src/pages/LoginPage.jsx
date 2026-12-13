import { useState } from "react";
import { useAuth } from "../context/auth-context.js";
import Alert from "../components/Alert.jsx";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function validate() {
    const next = {};
    const email = form.email.trim();

    if (!email) next.email = "Email is required";
    else if (!EMAIL_PATTERN.test(email))
      next.email = "Enter a valid email address";

    if (!form.password) next.password = "Password is required";

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    if (!validate()) return;

    setSubmitting(true);

    try {
      await login(form.email.trim(), form.password);
      onNavigate("events");
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-16">
      <section className="hidden lg:block">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Welcome back
        </p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-slate-900">
          Your next event is one login away.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Sign in to reserve seats, review your booking history and cancel
          plans when they change.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Log in
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Use the account you registered with.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.email ? (
              <p id="login-email-error" className="mt-1 text-xs text-rose-600">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.password ? (
              <p
                id="login-password-error"
                className="mt-1 text-xs text-rose-600"
              >
                {errors.password}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {submitting ? "Logging in…" : "Log in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New here?{" "}
          <button
            type="button"
            onClick={() => onNavigate("register")}
            className="font-semibold text-indigo-700 underline-offset-4 hover:underline"
          >
            Create an account
          </button>
        </p>
      </section>
    </div>
  );
}
