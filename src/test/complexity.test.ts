import { describe, it, expect } from 'vitest';
import { analyzeSourceComplexity } from '../../server/complexity/cognitive.mjs';

describe('Cognitive & Cyclomatic Complexity analysis', () => {
  describe('SonarSource Cognitive Complexity Specification', () => {
    it('returns 0 cognitive complexity for linear functions', () => {
      const code = `
function add(a, b) {
  const sum = a + b;
  return sum;
}
`;
      const res = analyzeSourceComplexity('math.js', code);
      expect(res.ok).toBe(true);
      expect(res.functionsCount).toBe(1);
      expect(res.functions[0]?.cognitive).toBe(0);
      expect(res.functions[0]?.cyclomatic).toBe(1);
    });

    it('matches Sonar whitepaper sumOfPrimes score of 7 with labeled continue', () => {
      const code = `
function sumOfPrimes(max) {
  let total = 0;
  OUT: for (let i = 1; i <= max; ++i) { // +1 (nesting 0)
    for (let j = 2; j < i; ++j) {       // +2 (nesting 1)
      if (i % j === 0) {                 // +3 (nesting 2)
        continue OUT;                    // +1 (labeled continue)
      }
    }
    total += i;
  }
  return total;
}
`;
      const res = analyzeSourceComplexity('primes.js', code);
      expect(res.ok).toBe(true);
      const fn = res.functions[0];
      expect(fn?.cognitive).toBe(7);
      expect(fn?.maxNesting).toBe(3);
    });

    it('increments logical operators per sequence without nesting penalty', () => {
      const code = `
function checkCondition(a, b, c, d) {
  // Same operator chain: +1
  if (a && b && c) {
    return 1;
  }
  // Mixed operator chain: +2
  if (a && b || d) {
    return 2;
  }
}
`;
      const res = analyzeSourceComplexity('conditions.js', code);
      expect(res.ok).toBe(true);
      const fn = res.functions[0];
      // First if: 1 (if) + 1 (&& chain) = 2
      // Second if: 1 (if) + 2 (&& and ||) = 3
      // Total = 5
      expect(fn?.cognitive).toBe(5);
    });

    it('does not penalize else if or else with nesting penalty', () => {
      const code = `
function classifyNumber(n) {
  if (n > 100) {        // +1
    return 'huge';
  } else if (n > 50) {   // +1 (no nesting penalty)
    return 'large';
  } else if (n > 10) {   // +1 (no nesting penalty)
    return 'medium';
  } else {               // +1 (no nesting penalty)
    return 'small';
  }
}
`;
      const res = analyzeSourceComplexity('classify.js', code);
      expect(res.ok).toBe(true);
      const fn = res.functions[0];
      expect(fn?.cognitive).toBe(4);
      expect(fn?.cyclomatic).toBe(4);
    });
  });

  describe('JSX and TSX Component Analysis', () => {
    it('analyzes React JSX conditional rendering and loops accurately', () => {
      const code = `
export const NavigationBar = ({ user, items }) => {
  return (
    <nav>
      {user && <UserAvatar user={user} />}
      {user ? (
        <button onClick={() => logout()}>Logout</button>
      ) : (
        <button onClick={() => login()}>Login</button>
      )}
      <ul>
        {items.map(item => (
          item.visible && <li key={item.id}>{item.label}</li>
        ))}
      </ul>
    </nav>
  );
};
`;
      const res = analyzeSourceComplexity('NavBar.jsx', code);
      expect(res.ok).toBe(true);
      expect(res.functionsCount).toBeGreaterThanOrEqual(1);

      const navFn = res.functions.find((f) => f.name === 'NavigationBar');
      expect(navFn).toBeDefined();
      // user && (+1)
      // user ? : (+1)
      expect(navFn?.cognitive).toBeGreaterThanOrEqual(2);
    });

    it('ignores TypeScript types, interfaces and assertions', () => {
      const code = `
interface UserData {
  id: string;
  count: number;
}

type Mode = 'active' | 'inactive';

export function processUser<T extends UserData>(user: T, mode: Mode): boolean {
  if (user.count > 0) {
    return true;
  }
  return false;
}
`;
      const res = analyzeSourceComplexity('user.tsx', code);
      expect(res.ok).toBe(true);
      const fn = res.functions[0];
      expect(fn?.name).toBe('processUser');
      expect(fn?.cognitive).toBe(1); // Only the if statement
      expect(fn?.cyclomatic).toBe(2);
    });
  });

  describe('Function Name Inference', () => {
    it('infers names from variable assignments, methods and default exports', () => {
      const code = `
const handleEvent = () => 1;

class UserService {
  findUser() {
    return null;
  }
  static create() {
    return new UserService();
  }
}

export default function() {
  return 42;
}
`;
      const res = analyzeSourceComplexity('service.ts', code);
      expect(res.ok).toBe(true);
      const names = res.functions.map((f) => f.name);
      expect(names).toContain('handleEvent');
      expect(names).toContain('findUser');
      expect(names).toContain('static create');
      expect(names).toContain('default');
    });
  });
});
