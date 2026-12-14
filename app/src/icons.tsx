const paths = {
  home: 'M3 10 12 3l9 7v10h-6v-6H9v6H3z',
  tools: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  studio: 'm12 3 10 6-10 6L2 9l10-6zm-10 10 10 6 10-6M2 17l10 5 10-5',
  activity: 'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  search: 'M16 16l5 5 M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2',
  moon: 'M20.9 13.4a9 9 0 0 1-10.3-10.3 9 9 0 1 0 10.3 10.3z',
  folder: 'M3 6h7l2 3h9v11H3z',
  plus: 'M12 4v16M4 12h16',
  check: 'm4 12 5 5L20 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'm15 6-6 6 6 6',
  star: 'm12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  merge: 'M4 3h10l4 4v12H4zM14 3v5h4M9 13h12v8H9z',
  split: 'M4 3h10l4 4v12H4zM14 3v5h4M3 12h18m-3-3 3 3-3 3',
  extract: 'M5 3h9l5 5v13H5zM14 3v5h5M8 12h6m1 4h7m-3-3 3 3-3 3',
  remove: 'M4 6h16M9 6V3h6v3M7 6l1 15h8l1-15M10 10v7m4-7v7',
  compress: 'M3 3l7 7M3 10h7V3m11 18-7-7m7 0h-7v7',
  edit: 'm4 20 1-6L16 3l5 5L10 19zM13 6l5 5',
  ocr: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 16l4-9 4 9M9 13h6',
  image: 'M3 4h18v16H3zM3 17l6-7 4 4 3-3 5 5M16 8h.1',
  repair: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2',
  resize: 'M3 4h13v13H3zM9 10h12v11H9z',
  convert: 'M3 8h17m-5-5 5 5-5 5M21 16H4m5 5-5-5 5-5',
  file: 'M5 3h9l5 5v13H5zM14 3v5h5M8 13h8M8 17h6',
  upload: 'M3 15v6h18v-6M12 17V3m-5 5 5-5 5 5',
  security: 'M12 2 4 5v6c0 5 3 8 8 11 5-3 8-6 8-11V5zM8 12l3 3 5-6',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  text: 'M5 5h14m-7 0v14m-5 0h10',
  undo: 'M8 5l-5 5 5 5M3 10h12a5 5 0 0 1 0 10',
  redo: 'm16 5 5 5-5 5m5-5H9a5 5 0 0 0 0 10',
  select: 'm4 3 4 17 4-7 7-3z',
  save: 'M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-7h8v7',
} as const
export type IconName = keyof typeof paths | 'Word' | 'Excel' | 'PowerPoint'

export function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  if (name === 'Word' || name === 'Excel' || name === 'PowerPoint') {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8 2h10l4 4v16H8z" fill="currentColor" opacity=".26" />
      <path d="M18 2v5h4M12 12h7M12 16h7" stroke="currentColor" strokeWidth="1.4" />
      <rect x="2" y="7" width="13" height="13" rx="2" fill="currentColor" />
      <text x="8.5" y="16.5" textAnchor="middle" fill="white" fontSize="9" fontWeight="700">{name === 'Excel' ? 'X' : name[0]}</text>
    </svg>
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
