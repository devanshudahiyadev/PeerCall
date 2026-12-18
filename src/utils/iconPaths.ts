export type IconPrimitive =
  | { type: 'path'; d: string }
  | { type: 'circle'; cx: number; cy: number; r: number }
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx: number;
    };

const VIDEO: IconPrimitive[] = [
  { type: 'rect', x: 3, y: 6, width: 13, height: 12, rx: 2 },
  { type: 'path', d: 'M16 10l5-3v10l-5-3z' },
];
const MIC: IconPrimitive[] = [
  { type: 'rect', x: 9, y: 3, width: 6, height: 11, rx: 3 },
  { type: 'path', d: 'M5 11a7 7 0 0 0 14 0M12 18v3' },
];
const SLASH: IconPrimitive = { type: 'path', d: 'M3 3l18 18' };

export const ICONS = {
  host: [
    { type: 'circle', cx: 12, cy: 12, r: 2 },
    {
      type: 'path',
      d: 'M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
    },
  ],
  link: [
    {
      type: 'path',
      d: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
    },
  ],
  chevron: [{ type: 'path', d: 'M9 6l6 6-6 6' }],
  copy: [
    { type: 'rect', x: 9, y: 9, width: 11, height: 11, rx: 2 },
    { type: 'path', d: 'M5 15V5a2 2 0 0 1 2-2h8' },
  ],
  check: [{ type: 'path', d: 'M5 12l5 5 9-10' }],
  video: VIDEO,
  videoOff: [...VIDEO, SLASH],
  mic: MIC,
  micOff: [...MIC, SLASH],
  switchCamera: [{ type: 'path', d: 'M4 8h13l-3-3M20 16H7l3 3' }],
  callEnd: [
    {
      type: 'path',
      d: 'M3 15c5-5 13-5 18 0l-2 3-4-1.5V14c-2-.8-4-.8-6 0v2.5L5 18z',
    },
  ],
} satisfies Record<string, IconPrimitive[]>;

export type IconName = keyof typeof ICONS;
