import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import vertex from './glsl/shader.vert';
import fragment from './glsl/shader.frag';
import { forwardRef, useImperativeHandle, useRef, ReactNode } from 'react';

const ShaderImpl = shaderMaterial(
  {
    time: 0,
    color: new THREE.Color(0.05, 0.0, 0.025),
  },
  vertex,
  fragment,
);

// This is the 🔑 that HMR will renew if this file is edited
// It works for THREE.ShaderMaterial as well as for drei/shaderMaterial
ShaderImpl.key = THREE.MathUtils.generateUUID();

extend({ ShaderImpl });

interface ShaderProps extends THREE.MeshStandardMaterialParameters {
  children?: ReactNode;
}

// eslint-disable-next-line react/display-name
const Shader = forwardRef<THREE.Mesh, ShaderProps>(({ children, ...props }, ref) => {
  const localRef: React.MutableRefObject<THREE.Mesh> = { current: null as unknown as THREE.Mesh };

  useImperativeHandle(ref, () => localRef.current);

  useFrame((_, delta) => {
    if (localRef.current && localRef.current.material) {
      // @ts-ignore - ShaderMaterial has uniforms
      localRef.current.material.uniforms['time'].value += delta;
    }
  });
  // @ts-ignore - shaderImpl is added via extend()
  // @ts-ignore - ref type and JSX element
  return <shaderImpl ref={localRef} glsl={THREE.GLSL3} key={ShaderImpl.key} {...props} attach='material' />;
});

export default Shader;
