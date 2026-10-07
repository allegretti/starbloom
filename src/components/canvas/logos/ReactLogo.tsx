import NodeAtom from './NodeAtom';

/**
 * React ecosystem specific atom wrapper.
 * Only used for packages in the React ecosystem (react, react-query, react-virtualized, etc.).
 * 
 * Other ecosystems should create their own wrapper (e.g., VueLogo, PythonLogo, GoLogo)
 * that also wraps NodeAtom with their specific branding.
 * 
 * @component
 */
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
      // React theme colors
      primaryColor="#3da9db"
      textBgColor="#4ec7ff"
    />
  );
}