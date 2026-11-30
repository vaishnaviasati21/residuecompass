const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  map: '<path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>',
  flame: '<path d="M12 22c4.4 0 7-3.2 7-7.2 0-3.7-2.2-6.8-5.5-9.8.2 3.2-1.5 5-3 6.2.1-3.2-1.4-5.7-3.2-7.2C6.8 7.2 5 9.8 5 13.5 5 18.2 7.8 22 12 22z"/><path d="M12 18c1.6 0 2.7-1.2 2.7-2.8 0-1.4-.8-2.6-2.1-3.8-.1 1.3-.7 2.1-1.4 2.7-.1-1.2-.6-2.3-1.3-3-0.3 1.3-1 2.3-1 3.9 0 1.7 1.2 3 3.1 3z"/>',
  route: '<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 19c7 0 2-7 10-7 2 0 2-4 2-5"/>',
  village: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-7h6v7"/><path d="M3 10l9-6 9 6"/>',
  message: '<path d="M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z"/><path d="M8 8h8M8 12h5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16l4-5 3 3 5-7"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 4h6v16h-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
  leaf: '<path d="M20 4C10 4 4 9 4 15c0 3 2 5 5 5 7 0 11-7 11-16z"/><path d="M4 20c3-5 7-8 12-11"/>',
  truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12l2-2-2-3-3 1-2-2V3h-4v3L8 8 5 7l-2 3 2 2-2 2 2 3 3-1 2 2v3h4v-3l2-2 3 1 2-3-2-2z"/>',
}

export default function Icon({ name, size = 18, strokeWidth = 1.75, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths[name] || paths.grid }} />
  )
}
