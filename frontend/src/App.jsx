import { useEffect, useState } from "react";
import { AuthProvider } from "./context/AuthContext.jsx";
import { useAuth } from "./context/auth-context.js";
import Navbar from "./components/Navbar.jsx";
import EventsPage from "./pages/EventsPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import BookingsPage from "./pages/BookingsPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";

function Splash() {
  return (
    <div className="grid min-h-[60svh] place-items-center px-4">
      <div className="text-center">
        <div
          aria-hidden="true"
          className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600"
        />
        <p className="mt-4 text-sm text-slate-600">Checking your session…</p>
      </div>
    </div>
  );
}

function Forbidden({ onNavigate }) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16 text-center sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Admin access required
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        This area is only available to administrator accounts. The backend also
        rejects non-admin requests.
      </p>
      <button
        type="button"
        onClick={() => onNavigate("events")}
        className="mt-6 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
      >
        Back to events
      </button>
    </div>
  );
}

const VALID_VIEWS = new Set(["events", "login", "register", "bookings", "admin"]);

function readHashView() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return VALID_VIEWS.has(hash) ? hash : "events";
}

function AppShell() {
  const { isAuthenticated, isAdmin, checking } = useAuth();
  const [view, setView] = useState(readHashView);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  useEffect(() => {
    function onHashChange() {
      setView(readHashView());
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function navigate(nextView) {
    const target = VALID_VIEWS.has(nextView) ? nextView : "events";
    if (window.location.hash !== `#${target}`) {
      window.location.hash = target;
    }
    setView(target);
  }

  if (checking) {
    return (
      <div className="min-h-svh">
        <Navbar view={view} onNavigate={navigate} />
        <Splash />
      </div>
    );
  }

  let content;

  switch (view) {
    case "login":
      content = isAuthenticated ? (
        <EventsPage onNavigate={navigate} />
      ) : (
        <LoginPage onNavigate={navigate} />
      );
      break;
    case "register":
      content = isAuthenticated ? (
        <EventsPage onNavigate={navigate} />
      ) : (
        <RegisterPage onNavigate={navigate} />
      );
      break;
    case "bookings":
      content = isAuthenticated ? (
        <BookingsPage onNavigate={navigate} />
      ) : (
        <LoginPage onNavigate={navigate} />
      );
      break;
    case "admin":
      content = !isAuthenticated ? (
        <LoginPage onNavigate={navigate} />
      ) : isAdmin ? (
        <AdminPage />
      ) : (
        <Forbidden onNavigate={navigate} />
      );
      break;
    default:
      content = <EventsPage onNavigate={navigate} />;
  }

  return (
    <div className="flex min-h-svh flex-col">
      <Navbar view={view} onNavigate={navigate} />
      <main className="flex-1">{content}</main>
      <footer className="border-t border-slate-200/80 bg-white/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Incubyte Tickets — event discovery and booking.</p>
          <p>Seat availability is always confirmed by the API at booking time.</p>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
