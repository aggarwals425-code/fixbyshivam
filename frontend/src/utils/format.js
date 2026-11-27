export function formatCurrency(amount, symbol = '₹') {
  const num = Number(amount || 0);
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toInputDate(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

export function paymentBadgeClass(status) {
  if (status === 'Paid') return 'badge badge-success';
  if (status === 'Partial') return 'badge badge-warning';
  return 'badge badge-danger';
}

export function repairBadgeClass(status) {
  switch (status) {
    case 'Delivered':
      return 'badge badge-success';
    case 'Completed':
      return 'badge badge-primary';
    case 'In Progress':
      return 'badge badge-info';
    case 'Waiting for Parts':
      return 'badge badge-warning';
    case 'Diagnosing':
      return 'badge badge-neutral';
    default:
      return 'badge badge-neutral';
  }
}

export function getErrorMessage(err, fallback = 'Something went wrong') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') {
    return 'Server is taking too long to respond (waking up). Please wait 15 seconds and try again.';
  }
  if (!err?.response && err?.message === 'Network Error') {
    return 'Cannot reach API server. Check internet connection or wait 20–30s if the server is waking up.';
  }
  return err?.message || fallback;
}
