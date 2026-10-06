import { LayoutStyle } from '@/components/dom/Layout.style';
import { useRef, forwardRef, useImperativeHandle, HTMLAttributes } from 'react';

interface LayoutProps extends HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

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