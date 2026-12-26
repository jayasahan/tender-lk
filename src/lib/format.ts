export function formatColomboDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not published';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not published';
  return (
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d) + ' LKT'
  );
}

export function formatColomboDate(iso: string | null | undefined): string {
  if (!iso) return 'Not specified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not specified';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatCountdown(
  closingAt: string | null | undefined,
  status: string,
  nowMs: number = Date.now(),
): { label: string; urgency: 'urgent' | 'soon' | 'normal' | 'closed' | 'unknown' } {
  if (status === 'awarded') return { label: 'Awarded', urgency: 'closed' };
  if (status === 'cancelled') return { label: 'Cancelled', urgency: 'closed' };
  if (!closingAt) return { label: 'Verify deadline in notice', urgency: 'unknown' };
  const closeMs = Date.parse(closingAt);
  if (Number.isNaN(closeMs)) return { label: 'Verify deadline in notice', urgency: 'unknown' };

  const diffMs = closeMs - nowMs;
  if (diffMs <= 0) return { label: 'Closed', urgency: 'closed' };

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days === 0) {
    const mins = Math.max(1, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
    return {
      label: hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`,
      urgency: 'urgent',
    };
  }
  if (days <= 3) {
    return { label: `${days}d ${hours}h left`, urgency: 'urgent' };
  }
  if (days <= 7) {
    return { label: `${days}d ${hours}h left`, urgency: 'soon' };
  }
  return { label: `${days} days left`, urgency: 'normal' };
}

export function formatRelativeTime(iso: string | null | undefined, nowMs: number = Date.now()): string {
  if (!iso) return 'Never';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Unknown';
  const diffSec = Math.round((nowMs - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatCurrency(amount: number | null, currency: string | null, raw: string | null = null): string {
  if (raw) return raw;
  if (amount === null) return 'Not disclosed';
  try {
    return new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: currency || 'LKR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency || 'LKR'} ${amount.toLocaleString()}`;
  }
}

export function getPublicBaseUrl(): string {
  const base = import.meta.env.BASE_URL || '/tender-lk/';
  return `${window.location.origin}${base.endsWith('/') ? base : base + '/'}`;
}

export function getTenderDetailUrl(tenderId: string, publicOnly: boolean = false): string {
  const route = publicOnly ? `#/share/${encodeURIComponent(tenderId)}` : `#/tender/${encodeURIComponent(tenderId)}`;
  return `${getPublicBaseUrl()}${route}`;
}
