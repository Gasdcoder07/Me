import { memo, type ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'plus'
  | 'vault'
  | 'shield'
  | 'files'
  | 'clock'
  | 'key'
  | 'bank'
  | 'id'
  | 'book'
  | 'chevron'
  | 'trash'
  | 'close'
  | 'copy'
  | 'check'
  | 'palette'
  | 'settings'
  | 'eye'
  | 'eyeOff'
  | 'search'
  | 'sparkles'
  | 'download';

// Thin line icons on a 24-unit grid, drawn with simple geometric primitives.
const shapes: Record<IconName, ReactNode> = {
  plus: (
    <>
      <Path d="M12 5v14" />
      <Path d="M5 12h14" />
    </>
  ),
  vault: (
    <>
      <Rect x="4" y="4" width="16" height="16" rx="5" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  shield: (
    <>
      <Path d="M12 3l7 3v5c0 4.6-2.8 8-7 10-4.2-2-7-5.4-7-10V6z" />
      <Path d="M9.5 12l1.7 1.7 3.7-4" />
    </>
  ),
  files: (
    <>
      <Path d="M7 3h7l5 5v13H7z" />
      <Path d="M14 3v5h5" />
    </>
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  key: (
    <>
      <Circle cx="8" cy="15" r="4" />
      <Path d="M11 12l8-8" />
      <Path d="M16 7l3 3" />
      <Path d="M14 9l2 2" />
    </>
  ),
  bank: (
    <>
      <Path d="M3 9.5L12 4l9 5.5" />
      <Path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" />
      <Path d="M3 20.5h18" />
    </>
  ),
  id: (
    <>
      <Rect x="3" y="5" width="18" height="14" rx="3" />
      <Circle cx="9" cy="11" r="2" />
      <Path d="M14.5 10h3M14.5 14h3" />
    </>
  ),
  book: (
    <>
      <Path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <Path d="M5 17a3 3 0 0 1 3-3h11" />
    </>
  ),
  chevron: <Path d="M6 9l6 6 6-6" />,
  trash: (
    <>
      <Path d="M4 7h16" />
      <Path d="M9 7V4h6v3" />
      <Path d="M6 7l1 13h10l1-13" />
    </>
  ),
  close: (
    <>
      <Path d="M6 6l12 12" />
      <Path d="M18 6L6 18" />
    </>
  ),
  copy: (
    <>
      <Rect x="9" y="9" width="11" height="11" rx="2.5" />
      <Path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
    </>
  ),
  check: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  download: (
    <>
      <Path d="M12 4v11" />
      <Path d="M7 10.5l5 5 5-5" />
      <Path d="M5 20h14" />
    </>
  ),
  palette: (
    <>
      <Path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
      <Circle cx="7.5" cy="11" r="1" />
      <Circle cx="10.5" cy="7.5" r="1" />
      <Circle cx="15" cy="8" r="1" />
    </>
  ),
  settings: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  eye: (
    <>
      <Path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <Circle cx="12" cy="12" r="2.5" />
    </>
  ),
  eyeOff: (
    <>
      <Path d="M3 3l18 18" />
      <Path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a15 15 0 0 1-2.5 3.2M6.2 7.3A15.5 15.5 0 0 0 2.5 12s3.5 6 9.5 6c1 0 2-.2 2.8-.5" />
    </>
  ),
  search: (
    <>
      <Circle cx="10.5" cy="10.5" r="6.5" />
      <Path d="M15.5 15.5L21 21" />
    </>
  ),
  sparkles: (
    <>
      <Path d="M12 3l1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1-4.1-1.4 4.1-1.4z" />
      <Path d="M18.5 14l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7z" />
    </>
  ),
};

type IconProps = {
  name: IconName;
  color: string;
  size?: number;
};

function IconBase({ name, color, size = 24 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </Svg>
  );
}

// Memoized: icons sit in lists and the tab bar, and re-rendering each SVG on every parent render is wasted work.
export const Icon = memo(IconBase);
