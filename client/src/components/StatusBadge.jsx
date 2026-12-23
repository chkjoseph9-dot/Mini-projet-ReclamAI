const normalizeClass = (value = '') =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');

export function StatusBadge({ value }) {
  return <span className={`badge status-${normalizeClass(value)}`}>{value}</span>;
}

export function PriorityBadge({ value }) {
  return (
    <span className={`badge priority-${normalizeClass(value)}`}>
      Priorité : {value}
    </span>
  );
}
