import { useAuth } from "../context/auth-context.js";

const PUBLIC_LINKS = [{ id: "events", label: "Discover" }];

export default function Navbar({ view, onNavigate }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  const links = [...PUBLIC_LINKS];

  if (isAuthenticated) {
    links.push({ id: "bookings", label: "My bookings" });
  }

  if (isAdmin) {
    links.push({ id: "admin", label: "Admin" });
  }

  function handleLogout() {
    logout();
    onNavigate("events");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("events")}
          className="flex items-center gap-2 rounded-lg text-left"
          aria-label="Incubyte Tickets home"
        >
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm"
          >
            IT
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-900">
            Incubyte Tickets
          </span>
        </button>

        <nav aria-label="Primary" className="order-3 w-full sm:order-none sm:w-auto">
          <ul className="flex flex-wrap items-center gap-1">
            {links.map((link) => {
              const active = view === link.id;

              return (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {link.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium leading-tight text-slate-900">
                  {user?.name ?? "Signed in"}
                </p>
                <p className="text-xs leading-tight text-slate-500">
                  {isAdmin ? "Administrator" : "Attendee"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => onNavigate("register")}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Create account
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
