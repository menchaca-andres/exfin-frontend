interface HuPlaceholderProps {
  hu: string;
  mvp: string;
  owner: string;
  title: string;
  service: string;
  apiPrefix: string;
  checklist: string[];
}

export function HuPlaceholder({
  hu,
  mvp,
  owner,
  title,
  service,
  apiPrefix,
  checklist,
}: HuPlaceholderProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span className="badge badge-ok">{hu}</span>
        <span className="badge badge-info">{mvp}</span>
        <span className="badge badge-warn">Responsable: {owner}</span>
      </div>

      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>{title}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Microservicio: <code>{service}</code> · API Gateway: <code>{apiPrefix}</code>
        </p>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Alcance de esta pantalla</h2>
        <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          {checklist.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
