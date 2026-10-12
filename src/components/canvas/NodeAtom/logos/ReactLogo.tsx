import { NodeAtom } from '..';

interface ReactLogoProps {
  label: string;
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
  primaryColor?: string;
  textBgColor?: string;
}

export default function ReactLogo({
  label,
  onClickHandler,
  position = [0, 0, 0],
  scale = 1,
  primaryColor = '#1B84C4',
  textBgColor = '#2196F3',
}: ReactLogoProps) {
  return (
    <NodeAtom
      label={label}
      position={position}
      scale={scale}
      onClickHandler={onClickHandler}
      primaryColor={primaryColor}
      textBgColor={textBgColor}
    />
  );
}
