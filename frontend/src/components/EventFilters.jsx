const TEXT_FIELDS = [
  { name: "name", label: "Event name", placeholder: "Search by name" },
  { name: "venue", label: "Venue", placeholder: "Search by venue" },
  { name: "category", label: "Category", placeholder: "e.g. Music" },
];

export default function EventFilters({ draft, onChange, onApply, onClear, busy }) {
  function update(name, value) {
    onChange({ ...draft, [name]: value });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
      aria-label="Filter events"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TEXT_FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`filter-${field.name}`}
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              {field.label}
            </label>
            <input
              id={`filter-${field.name}`}
              type="text"
              value={draft[field.name]}
              placeholder={field.placeholder}
              onChange={(event) => update(field.name, event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>
        ))}

        <div>
          <label
            htmlFor="filter-from"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            From date
          </label>
          <input
            id="filter-from"
            type="date"
            value={draft.from}
            onChange={(event) => update("from", event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div>
          <label
            htmlFor="filter-to"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            To date
          </label>
          <input
            id="filter-to"
            type="date"
            value={draft.to}
            onChange={(event) => update("to", event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div>
          <label
            htmlFor="filter-minPrice"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Min price
          </label>
          <input
            id="filter-minPrice"
            type="number"
            min="0"
            step="0.01"
            value={draft.minPrice}
            onChange={(event) => update("minPrice", event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div>
          <label
            htmlFor="filter-maxPrice"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Max price
          </label>
          <input
            id="filter-maxPrice"
            type="number"
            min="0"
            step="0.01"
            value={draft.maxPrice}
            onChange={(event) => update("maxPrice", event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Clear
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {busy ? "Searching…" : "Apply filters"}
        </button>
      </div>
    </form>
  );
}
