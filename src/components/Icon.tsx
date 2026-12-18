import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ICONS, type IconName } from '../utils/iconPaths';

interface IconProps {
  name: IconName;
  color: string;
  size?: number;
}

export function Icon({ name, color, size = 24 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {ICONS[name].map((p, i) => {
        if (p.type === 'circle')
          return <Circle key={i} cx={p.cx} cy={p.cy} r={p.r} />;
        if (p.type === 'rect') {
          return (
            <Rect
              key={i}
              x={p.x}
              y={p.y}
              width={p.width}
              height={p.height}
              rx={p.rx}
            />
          );
        }
        return <Path key={i} d={p.d} />;
      })}
    </Svg>
  );
}
