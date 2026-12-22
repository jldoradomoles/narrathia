import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { Colors } from '@/theme';

export type IconName =
  | 'home'
  | 'book'
  | 'bookOpen'
  | 'bookshelf'
  | 'notebookQuill'
  | 'star'
  | 'medal'
  | 'users'
  | 'user'
  | 'bell'
  | 'target'
  | 'trophy'
  | 'calendar'
  | 'calendarDots'
  | 'calendarDays'
  | 'calendarPencil'
  | 'clock'
  | 'fileText'
  | 'chevronLeft'
  | 'chevronRight'
  | 'search'
  | 'bookmark'
  | 'edit'
  | 'plus'
  | 'funnel'
  | 'sliders'
  | 'comic'
  | 'heart'
  | 'share'
  | 'more'
  | 'check'
  | 'x'
  | 'barcode'
  | 'chat'
  | 'comment'
  | 'send'
  | 'trash'
  | 'camera'
  | 'tag';

type Props = {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
  filled?: boolean;
};

const STAR = '12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26';

export function Icon({ name, size = 20, color, strokeWidth = 1.8, filled = false }: Props) {
  const fill = filled ? color : 'none';
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={filled && (name === 'home' || name === 'heart') ? 'none' : color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {renderShape(name, color, fill)}
    </Svg>
  );
}

function renderShape(name: IconName, color: string, fill: string) {
  switch (name) {
    case 'home':
      return <Path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" fill={fill} />;
    case 'book':
      return (
        <>
          <Path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
          <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
        </>
      );
    case 'bookOpen':
      return (
        <>
          <Path d="M2 4h6a4 4 0 014 4v13a3 3 0 00-3-3H2z" />
          <Path d="M22 4h-6a4 4 0 00-4 4v13a3 3 0 013-3h7z" />
        </>
      );
    case 'bookshelf': // references/iconos/estanteria_burdeos.svg
      return (
        <>
          <Rect x="3" y="2" width="18" height="20" rx="2" />
          <Path d="M3 12h18" />
          <Path d="M7 5.5V12" />
          <Path d="M10.5 6.5V12" />
          <Path d="M13.5 7l3 5" />
          <Path d="M7.5 15.5V22" />
          <Path d="M13 19h4.5" />
          <Path d="M13.5 15.5h3.5" />
        </>
      );
    case 'notebookQuill': // references/iconos/cuaderno_pluma_burdeos.svg
      return (
        <>
          <Path d="M15 9.5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h5" />
          <Path d="M7 6.5h4" />
          <Path d="M7 10h4" />
          <Path d="M7 13.5h2" />
          <Path d="M6.5 17.5c.7-1.2 1.4-1.2 1.8 0s1.1 1.2 1.8 0" />
          <Path d="M12.5 21.5l3.8-6.6" />
          <Path d="M21.5 2.5c-4.5.6-7.4 4.2-7.6 10.4l2.4 2c4.4-2.4 5.9-6.6 5.2-12.4z" />
          <Path d="M16.3 14.9l3.2-7.4" />
        </>
      );
    case 'star':
      return <Polygon points={STAR} fill={fill} />;
    case 'medal': // ribbon and disc; filled, the disc is solid with a light inner ring
      return (
        <>
          <Path d="M7.5 2l3.2 7.2" />
          <Path d="M16.5 2l-3.2 7.2" />
          <Circle cx="12" cy="15" r="6.5" fill={fill} />
          {fill !== 'none' && <Circle cx="12" cy="15" r="3.4" stroke={Colors.white} strokeOpacity={0.6} strokeWidth={1.4} />}
        </>
      );
    case 'users':
      return (
        <>
          <Path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
          <Circle cx="9" cy="7" r="4" />
          <Path d="M23 21v-2a4 4 0 00-3-3.87" />
          <Path d="M16 3.13a4 4 0 010 7.75" />
        </>
      );
    case 'user':
      return (
        <>
          <Path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <Circle cx="12" cy="7" r="4" />
        </>
      );
    case 'bell':
      return (
        <>
          <Path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <Path d="M13.73 21a2 2 0 01-3.46 0" />
        </>
      );
    case 'target':
      return (
        <>
          <Circle cx="12" cy="12" r="10" />
          <Line x1="12" y1="2" x2="12" y2="5.5" />
          <Line x1="12" y1="18.5" x2="12" y2="22" />
          <Line x1="2" y1="12" x2="5.5" y2="12" />
          <Line x1="18.5" y1="12" x2="22" y2="12" />
          <Circle cx="12" cy="12" r="2.5" fill={color} stroke="none" />
        </>
      );
    case 'trophy':
      return (
        <>
          <Path d="M6 9H4.5a2.5 2.5 0 010-5H6" />
          <Path d="M18 9h1.5a2.5 2.5 0 000-5H18" />
          <Path d="M4 22h16" />
          <Path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <Path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <Path d="M18 2H6v7a6 6 0 0012 0V2z" />
        </>
      );
    case 'calendar':
    case 'calendarDots':
    case 'calendarDays':
      return (
        <>
          <Rect x="3" y="4" width="18" height="18" rx="2" />
          <Line x1="16" y1="2" x2="16" y2="6" />
          <Line x1="8" y1="2" x2="8" y2="6" />
          <Line x1="3" y1="10" x2="21" y2="10" />
          {name === 'calendarDots' && (
            <>
              <Circle cx="8" cy="15.5" r="1.3" fill={color} stroke="none" />
              <Circle cx="12" cy="15.5" r="1.3" fill={color} stroke="none" />
              <Circle cx="16" cy="15.5" r="1.3" fill={color} stroke="none" />
            </>
          )}
          {name === 'calendarDays' &&
            [14, 18].map((y) =>
              [8, 12, 16].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill={color} stroke="none" />),
            )}
        </>
      );
    case 'calendarPencil': // references/iconos/calendario_lapiz_burdeos.svg
      return (
        <>
          <Path d="M8 2v4" />
          <Path d="M16 2v4" />
          <Path d="M21 11.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" />
          <Path d="M3 10h18" />
          <Path d="M14 22l.43-2.69 5.16-5.16a1.6 1.6 0 0 1 2.26 2.26l-5.16 5.16Z" />
          <Path d="M17.9 15.85l2.26 2.26" />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="9.5" />
          <Polyline points="12 6.5 12 12 15.5 14" />
        </>
      );
    case 'fileText':
      return (
        <>
          <Path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
          <Polyline points="14 2 14 8 20 8" />
          <Line x1="16" y1="13" x2="8" y2="13" />
          <Line x1="16" y1="17" x2="8" y2="17" />
          <Line x1="10" y1="9" x2="8" y2="9" />
        </>
      );
    case 'chevronLeft':
      return <Polyline points="15 18 9 12 15 6" />;
    case 'chevronRight':
      return <Polyline points="9 18 15 12 9 6" />;
    case 'search':
      return (
        <>
          <Circle cx="11" cy="11" r="8" />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" />
        </>
      );
    case 'bookmark':
      return <Path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" fill={fill} />;
    case 'edit':
      return (
        <>
          <Path d="M12 20h9" />
          <Path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
        </>
      );
    case 'plus':
      return (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" />
          <Line x1="5" y1="12" x2="19" y2="12" />
        </>
      );
    case 'funnel':
      return <Polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />;
    case 'sliders':
      return (
        <>
          <Line x1="4" y1="6" x2="20" y2="6" />
          <Line x1="7" y1="12" x2="17" y2="12" />
          <Line x1="10" y1="18" x2="14" y2="18" />
        </>
      );
    case 'comic':
      return (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="2" />
          <Line x1="3" y1="9" x2="21" y2="9" />
          <Line x1="9" y1="3" x2="9" y2="21" />
        </>
      );
    case 'heart':
      return (
        <Path
          d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"
          fill={fill}
        />
      );
    case 'share':
      return (
        <>
          <Circle cx="18" cy="5" r="3" />
          <Circle cx="6" cy="12" r="3" />
          <Circle cx="18" cy="19" r="3" />
          <Line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <Line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </>
      );
    case 'check':
      return <Polyline points="20 6 9 17 4 12" />;
    case 'x':
      return (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" />
          <Line x1="6" y1="6" x2="18" y2="18" />
        </>
      );
    case 'barcode':
      return (
        <>
          <Path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <Path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <Path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <Path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <Line x1="8" y1="7" x2="8" y2="17" />
          <Line x1="12" y1="7" x2="12" y2="17" />
          <Line x1="16" y1="7" x2="16" y2="17" />
        </>
      );
    case 'chat':
      return (
        <>
          <Path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
          <Path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
        </>
      );
    case 'comment':
      return (
        <Path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      );
    case 'send':
      return (
        <>
          <Line x1="22" y1="2" x2="11" y2="13" />
          <Polygon points="22 2 15 22 11 13 2 9 22 2" />
        </>
      );
    case 'camera':
      return (
        <>
          <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <Circle cx="12" cy="13" r="4" />
        </>
      );
    case 'trash':
      return (
        <>
          <Polyline points="3 6 5 6 21 6" />
          <Path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <Path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </>
      );
    case 'tag':
      return (
        <>
          <Path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z" />
          <Circle cx="7" cy="7" r="1.2" />
        </>
      );
    case 'more':
      return (
        <>
          <Circle cx="5" cy="12" r="1.2" fill={color} />
          <Circle cx="12" cy="12" r="1.2" fill={color} />
          <Circle cx="19" cy="12" r="1.2" fill={color} />
        </>
      );
  }
}
