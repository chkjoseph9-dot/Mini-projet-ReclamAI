export const CATEGORIES = [
  'Notes',
  'Administration',
  'Infrastructure',
  'Pédagogie',
  'Autre'
];

export const PRIORITES = ['Basse', 'Moyenne', 'Haute', 'Urgente'];

export const STATUTS = ['En attente', 'En cours', 'Résolue', 'Rejetée'];

export const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};
