/** Temporary page body used until a module's UI is built. */
export default function PagePlaceholder({ title, module, items = [] }) {
  return (
    <section className="container page">
      <h1>{title}</h1>
      {module && <p className="muted">Module: {module}</p>}
      {items.length > 0 && (
        <ul className="todo-list">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
    </section>
  );
}
