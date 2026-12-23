import { useRef, forwardRef, useImperativeHandle, HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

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
 *
 * @component
 * @param {LayoutProps} props - Component props
 * @returns {JSX.Element} Layout div
 */
const Layout = forwardRef<HTMLDivElement, LayoutProps>(({ children, className, ...props }, ref) => {
  const localRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => localRef.current as HTMLDivElement);

  return (
    <div
      {...props}
      ref={localRef}
      data-starbloom-viewport=''
      className={cn(
        'absolute top-0 left-0 z-10 h-screen w-screen overflow-hidden bg-[var(--starbloom-bg,#18181b)] text-[var(--starbloom-text,#f9fafb)] transition-colors duration-300',
        className,
      )}>
      {children}
    </div>
  );
});
Layout.displayName = 'Layout';

export default Layout;
