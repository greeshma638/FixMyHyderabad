export const HYDERABAD_CENTER = [17.3850, 78.4867];

export const CATEGORY_CONFIG = {
  Garbage: {
    label: 'Garbage',
    department: 'GHMC Sanitation',
    color: '#047857',
    bgTint: '#ECFDF5',
    textClass: 'text-[#047857]',
    bgClass: 'bg-[#ECFDF5]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#047857]',
  },
  Pothole: {
    label: 'Pothole',
    department: 'GHMC Roads',
    color: '#DC2626',
    bgTint: '#FEF2F2',
    textClass: 'text-[#DC2626]',
    bgClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
    dotClass: 'bg-[#DC2626]',
  },
  'Water Leakage': {
    label: 'Water Leakage',
    department: 'HMWSSB Water Board',
    color: '#0369A1',
    bgTint: '#F0F9FF',
    textClass: 'text-[#0369A1]',
    bgClass: 'bg-[#F0F9FF]',
    borderClass: 'border-[#BAE6FD]',
    dotClass: 'bg-[#0369A1]',
  },
  Streetlight: {
    label: 'Streetlight',
    department: 'Street Lighting Dept',
    color: '#F59E0B',
    bgTint: '#FFFBEB',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
    dotClass: 'bg-[#F59E0B]',
  },
  Other: {
    label: 'Other',
    department: 'GHMC General Desk',
    color: '#64748B',
    bgTint: '#F8FAFC',
    textClass: 'text-[#475569]',
    bgClass: 'bg-[#F8FAFC]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#64748B]',
  },
};

export function getCategoryConfig(category) {
  if (category === 'Broken Streetlight') return CATEGORY_CONFIG.Streetlight;
  return CATEGORY_CONFIG[category] || CATEGORY_CONFIG.Other;
}

export const SEVERITY_STYLES = {
  High: {
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#DC2626]',
    border: 'border-[#FECACA]',
    dot: 'bg-[#DC2626]',
  },
  Medium: {
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#D97706]',
    border: 'border-[#FDE68A]',
    dot: 'bg-[#F59E0B]',
  },
  Low: {
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#047857]',
    border: 'border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
  },
};

export const STATUS_STYLES = {
  Pending: {
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#B45309]',
    border: 'border-[#FDE68A]',
    dot: 'bg-[#F59E0B]',
  },
  'In Progress': {
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    dot: 'bg-[#0F172A]',
  },
  Resolved: {
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#047857]',
    border: 'border-[#A7F3D0]',
    dot: 'bg-[#047857]',
  },
};

export const HYDERABAD_AREAS = [
  { name: 'Hitech City', label: 'Hitech City, Hyderabad', coords: [17.4435, 78.3772] },
  { name: 'Gachibowli', label: 'Gachibowli, Hyderabad', coords: [17.4401, 78.3489] },
  { name: 'Madhapur', label: 'Madhapur, Hyderabad', coords: [17.4486, 78.3908] },
  { name: 'Banjara Hills', label: 'Banjara Hills, Hyderabad', coords: [17.4156, 78.4347] },
  { name: 'Charminar', label: 'Charminar, Hyderabad', coords: [17.3616, 78.4747] },
  { name: 'Secunderabad', label: 'Secunderabad, Hyderabad', coords: [17.4399, 78.4983] },
  { name: 'Kukatpally', label: 'Kukatpally, Hyderabad', coords: [17.4948, 78.3996] },
  { name: 'LB Nagar', label: 'LB Nagar, Hyderabad', coords: [17.3457, 78.5522] },
  { name: 'Jubilee Hills', label: 'Jubilee Hills, Hyderabad', coords: [17.4326, 78.4071] },
  { name: 'Kondapur', label: 'Kondapur, Hyderabad', coords: [17.4622, 78.3568] },
  { name: 'Ameerpet', label: 'Ameerpet, Hyderabad', coords: [17.4375, 78.4482] },
  { name: 'Begumpet', label: 'Begumpet, Hyderabad', coords: [17.4447, 78.4664] },
];

export function formatRelativeTime(timestamp) {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return '1d ago';
  return `${diffDay}d ago`;
}

export function buildSevenDaySeries(reports) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const endOfDay = startOfDay + 24 * 60 * 60 * 1000;
    const count = reports.filter(
      (r) => r.createdAt >= startOfDay && r.createdAt < endOfDay
    ).length;
    days.push({
      day: i === 0 ? 'Today' : label,
      reports: count,
    });
  }
  return days;
}

export function getFallbackSvgDataUrl(category) {
  const cfg = getCategoryConfig(category);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
    <rect width="320" height="220" fill="${cfg.bgTint}"/>
    <circle cx="160" cy="96" r="28" fill="${cfg.color}" fill-opacity="0.14"/>
    <circle cx="160" cy="96" r="10" fill="${cfg.color}"/>
    <text x="160" y="152" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="600" fill="#0F172A">${cfg.label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
