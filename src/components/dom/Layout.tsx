import { LayoutStyle } from '@/components/dom/Layout.style';
import { useRef, forwardRef, useImperativeHandle, HTMLAttributes } from 'react';

/**
 * Props for the Layout component.
 * Extends standard HTML div attributes.
 * 
 * @interface LayoutProps
 * @extends HTMLAttributes<HTMLDivElement>
 * @property {React.ReactNode} children - Child content to render
 */
interface LayoutProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Root layout wrapper for DOM content.
 * Uses forwardRef to expose ref to parent (_app.tsx) for event source sharing
 * between DOM and Canvas (via eventSource prop on Scene).
 * Styled with LayoutStyle for full-screen absolute positioning.
 * 
 * @component
 * @param {LayoutProps} props - Component props
 * @returns {JSX.Element} Styled layout div
 */
const Layout = forwardRef<HTMLDivElement, LayoutProps>(({ children, ...props }, ref) => {
  const localRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => localRef.current as HTMLDivElement);

  return (
    <LayoutStyle {...props} ref={localRef}>
      {children}
    </LayoutStyle>
  );
});
Layout.displayName = 'Layout';

export default Layout;