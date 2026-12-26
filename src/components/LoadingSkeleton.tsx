export function LoadingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading Sri Lankan procurement intelligence">
      <div style={{ marginBottom: 18 }}>
        <div className="skeleton-shimmer" style={{ width: 180, height: 12, marginBottom: 10 }} />
        <div className="skeleton-shimmer" style={{ width: 320, maxWidth: '80%', height: 30, marginBottom: 8 }} />
        <div className="skeleton-shimmer" style={{ width: 460, maxWidth: '95%', height: 14 }} />
      </div>

      <div className="kpi-grid" style={{ marginBottom: 18 }}>
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="kpi-card">
            <div className="skeleton-shimmer" style={{ width: '68%', height: 12, marginBottom: 8 }} />
            <div className="skeleton-shimmer" style={{ width: '42%', height: 28, marginBottom: 8 }} />
            <div className="skeleton-shimmer" style={{ width: '80%', height: 10 }} />
          </div>
        ))}
      </div>

      <div className="tender-grid">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="tender-card">
            <div style={{ display: 'flex', gap: 6 }}>
              <div className="skeleton-shimmer" style={{ width: 62, height: 20 }} />
              <div className="skeleton-shimmer" style={{ width: 90, height: 20 }} />
            </div>
            <div className="skeleton-shimmer" style={{ width: '92%', height: 18 }} />
            <div className="skeleton-shimmer" style={{ width: '74%', height: 18 }} />
            <div className="skeleton-shimmer" style={{ width: '100%', height: 42 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
