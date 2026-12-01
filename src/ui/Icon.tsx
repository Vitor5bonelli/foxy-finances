const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  menu: 'M4 7h16M4 12h16M4 17h16',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  palette: 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2.5 1.5-2.5H17a4 4 0 004-4c0-5-4-9.5-9-9.5zM7.5 11h.01M10 7h.01M15 7h.01',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  chevron: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9.5 16h-19zM12 10v4M12 17h.01',
  fox: 'M3 3l5 4h8l5-4v9c0 5-4 9-9 9s-9-4-9-9zM9 13h.01M15 13h.01M10.5 17h3',
  food: 'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 21V3c-2.5 1-4 4-4 8h4',
  cart: 'M3 4h2l2.5 11h10L20 7H6.5M9 20h.01M17 20h.01',
  bus: 'M5 4h14v13H5zM5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  health: 'M12 21s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 6-8 11-8 11zM12 9v5M9.5 11.5h5',
  party: 'M4 21l4-12 8 8zM14 4l.5 2M19 8l-2 .5M17 3h.01M20 13h.01',
  bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  paw: 'M8 11a2 2 0 100-4 2 2 0 000 4zM16 11a2 2 0 100-4 2 2 0 000 4zM4.5 15a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM19.5 15a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM12 12c-3 0-5 3-5 5 0 2 2 3 5 3s5-1 5-3c0-2-2-5-5-5z',
  gift: 'M4 9h16v4H4zM5 13v8h14v-8M12 9v12M12 9C9 9 8 5 10 4s2.5 3 2 5c.5-2 1-6 3-5s0 5-3 5',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  wallet: 'M4 7a2 2 0 012-2h12v3M4 7v11a2 2 0 002 2h14V8H6a2 2 0 01-2-1zM16.5 14h.01',
  laptop: 'M5 5h14v10H5zM2 19h20',
  refund: 'M3 12a9 9 0 109-9 9 9 0 00-7 3.5L3 9M3 4v5h5',
};

export function Icon({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={P[name] ?? P.dots} />
    </svg>
  );
}
