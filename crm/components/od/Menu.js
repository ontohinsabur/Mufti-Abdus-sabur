// ⋮ মেনু — কম ব্যবহৃত কাজগুলো এখানে
export default function OdMenu({ children, label = 'আরও' }) {
  return (
    <details className="odm">
      <summary aria-label={label}>⋮</summary>
      <div className="odm-pop">{children}</div>
    </details>
  );
}
