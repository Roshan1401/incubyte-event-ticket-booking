import { useState } from "react";
import { useAuth } from "../context/auth-context.js";
import Alert from "../components/Alert.jsx";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_POLICY =
  "Use 8–72 characters with at least one letter and one number.";

export default function RegisterPage({ onNavigate }) {
  const { register } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function validate() {
    const next = {};
    const name = form.name.trim();
    const email = form.email.trim();

    if (!name) next.name = "Name is required";
    else if (name.length < 2 || name.length > 100)
      next.name = "Name must be between 2 and 100 characters";

    if (!email) next.email = "Email is required";
    else if (!EMAIL_PATTERN.test(email))
      next.email = "Enter a valid email address";

    if (!form.password) {
      next.password = "Password is required";
    } else if (
      form.password.length < 8 ||
      form.password.length > 72 ||
      !/[A-Za-z]/.test(form.password) ||
      !/[0-9]/.test(form.password)
    ) {
      next.password = PASSWORD_POLICY;
    }

    if (form.confirmPassword !== form.password) {
      next.confirmPassword = "Passwords do not match";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    if (!validate()) return;

    setSubmitting(true);

    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      onNavigate("events");
    } catch (error) {
      setServerError(error.message);
      if (error.details) setErrors(error.details);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-16">
      <section className="hidden lg:block">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Join Incubyte Tickets
        </p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-slate-900">
          Book the seats before they are gone.
        </h1>
        <ul className="mt-6 space-y-3 text-sm text-slate-600">
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-emerald-600">
              ✓
            </span>
            Live seat availability on every event.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-emerald-600">
              ✓
            </span>
            A price snapshot stored at the moment you book.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-emerald-600">
              ✓
            </span>
            Cancel before the event starts and seats return instantly.
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Registration always creates a standard attendee account.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <div>
            <label
              htmlFor="register-name"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.name ? (
              <p id="register-name-error" className="mt-1 text-xs text-rose-600">
                {errors.name}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.email ? (
              <p
                id="register-email-error"
                className="mt-1 text-xs text-rose-600"
              >
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby="register-password-help"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <p id="register-password-help" className="mt-1 text-xs text-slate-500">
              {PASSWORD_POLICY}
            </p>
            {errors.password ? (
              <p className="mt-1 text-xs text-rose-600">{errors.password}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-confirm"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Confirm password
            </label>
            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(event) => update("confirmPassword", event.target.value)}
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword ? "register-confirm-error" : undefined
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.confirmPassword ? (
              <p
                id="register-confirm-error"
                className="mt-1 text-xs text-rose-600"
              >
                {errors.confirmPassword}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{" "}
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className="font-semibold text-indigo-700 underline-offset-4 hover:underline"
          >
            Log in
          </button>
        </p>
      </section>
    </div>
  );
}
