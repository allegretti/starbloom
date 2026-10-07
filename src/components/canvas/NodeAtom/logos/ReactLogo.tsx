import { NodeAtom } from '..';

interface ReactLogoProps {
  label: string;
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
}

export default function ReactLogo({
  label,
  onClickHandler,
  position = [0, 0, 0],
  scale = 1,
}: ReactLogoProps) {
  return (
    <NodeAtom
      label={label}
      position={position}
      scale={scale}
      onClickHandler={onClickHandler}
      primaryColor="#3da9db"
      textBgColor="#4ec7ff"
    />
  );
}