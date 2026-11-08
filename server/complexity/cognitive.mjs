// SonarSource Cognitive Complexity & Cyclomatic Complexity calculator for JS, TS, JSX, TSX.
// Fully compliant with the SonarSource Cognitive Complexity specification.

import { parseSource } from './parse.mjs';

/**
 * Creates line offset index to convert character offset to line & column.
 * @param {string} source
 */
function createLineIndex(source) {
  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\n') {
      lineStarts.push(i + 1);
    }
  }

  return {
    getLoc(offset) {
      let low = 0;
      let high = lineStarts.length - 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        if (lineStarts[mid] <= offset) {
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      const line = high + 1;
      const column = offset - lineStarts[high];
      return { line, column };
    },
    totalLines: lineStarts.length,
  };
}

/**
 * Checks if AST node is a function or method.
 * @param {any} node
 * @returns {boolean}
 */
function isFunctionNode(node) {
  if (!node || typeof node !== 'object') return false;
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  );
}

/**
 * Analyzes a function AST node to compute cognitive and cyclomatic complexity.
 * @param {any} fnNode
 * @param {string} fnName
 * @param {any} lineIndex
 * @param {string} sourceCode
 * @param {number} [initialNesting=0]
 * @returns {object} function complexity report
 */
function analyzeFunction(fnNode, fnName, lineIndex, sourceCode, initialNesting = 0) {
  let cognitive = 0;
  let cyclomatic = 1; // base complexity for a function is 1
  let maxNesting = initialNesting;

  const startLoc = lineIndex.getLoc(fnNode.start);
  const endLoc = lineIndex.getLoc(fnNode.end);
  const sloc = Math.max(1, endLoc.line - startLoc.line + 1);
  const paramsCount = Array.isArray(fnNode.params?.items)
    ? fnNode.params.items.length
    : (Array.isArray(fnNode.params) ? fnNode.params.length : 0);

  /**
   * Recursive AST walker for complexity calculations.
   * @param {any} node
   * @param {number} nesting
   * @param {string|null} prevLogicalOp
   * @param {any} parent
   */
  function walk(node, nesting, prevLogicalOp, parent) {
    if (!node || typeof node !== 'object') return;

    // Skip TypeScript-only type definitions (do not count towards flow complexity)
    if (
      node.type === 'TSTypeAnnotation' ||
      node.type === 'TSTypeAliasDeclaration' ||
      node.type === 'TSInterfaceDeclaration' ||
      node.type === 'TSTypeParameterDeclaration' ||
      node.type === 'TSTypeParameterInstantiation'
    ) {
      return;
    }

    if (nesting > maxNesting) {
      maxNesting = nesting;
    }

    // Direct recursion check
    if (node.type === 'CallExpression') {
      const callee = node.callee;
      if (callee && callee.type === 'Identifier' && callee.name === fnName && fnName) {
        cognitive += 1; // +1 for direct recursion
      }
    }

    // Labeled break or continue: +1
    if ((node.type === 'BreakStatement' || node.type === 'ContinueStatement') && node.label) {
      cognitive += 1;
    }

    // 1. IfStatement
    if (node.type === 'IfStatement') {
      // Is this an "else if"?
      const isElseIf = parent && parent.type === 'IfStatement' && parent.alternate === node;
      if (isElseIf) {
        // "else if" gets +1 structural increment, NO nesting penalty
        cognitive += 1;
      } else {
        // Standard "if" gets +1 structural + current nesting penalty
        cognitive += 1 + nesting;
      }
      cyclomatic += 1;

      // Walk test condition
      walk(node.test, nesting, null, node);

      // Walk consequent with nesting + 1
      walk(node.consequent, nesting + 1, null, node);

      // Walk alternate (else / else if)
      if (node.alternate) {
        if (node.alternate.type === 'IfStatement') {
          // Pass same nesting to else if
          walk(node.alternate, nesting, null, node);
        } else {
          // "else" gets +1 structural, no nesting penalty
          cognitive += 1;
          walk(node.alternate, nesting + 1, null, node);
        }
      }
      return;
    }

    // 2. Conditional (ternary) Expression: condition ? consequent : alternate
    if (node.type === 'ConditionalExpression') {
      cognitive += 1 + nesting;
      cyclomatic += 1;

      walk(node.test, nesting, null, node);
      walk(node.consequent, nesting + 1, null, node);
      walk(node.alternate, nesting + 1, null, node);
      return;
    }

    // 3. Loops: ForStatement, ForInStatement, ForOfStatement, WhileStatement, DoWhileStatement
    if (
      node.type === 'ForStatement' ||
      node.type === 'ForInStatement' ||
      node.type === 'ForOfStatement' ||
      node.type === 'WhileStatement' ||
      node.type === 'DoWhileStatement'
    ) {
      cognitive += 1 + nesting;
      cyclomatic += 1;

      for (const [key, val] of Object.entries(node)) {
        if (key === 'body') {
          walk(val, nesting + 1, null, node);
        } else if (key !== 'type' && key !== 'start' && key !== 'end') {
          walk(val, nesting, null, node);
        }
      }
      return;
    }

    // 4. SwitchStatement & SwitchCase
    if (node.type === 'SwitchStatement') {
      cognitive += 1 + nesting;
      walk(node.discriminant, nesting, null, node);
      for (const switchCase of node.cases || []) {
        if (switchCase.test) {
          cyclomatic += 1;
        }
        walk(switchCase, nesting + 1, null, node);
      }
      return;
    }

    // 5. CatchClause
    if (node.type === 'CatchClause') {
      cognitive += 1 + nesting;
      cyclomatic += 1;
      walk(node.param, nesting, null, node);
      walk(node.body, nesting + 1, null, node);
      return;
    }

    // 6. Logical operators: &&, ||, ??
    if (
      node.type === 'LogicalExpression' ||
      (node.type === 'BinaryExpression' && (node.operator === '&&' || node.operator === '||' || node.operator === '??'))
    ) {
      const op = node.operator;
      cyclomatic += 1;

      // Logical sequences: contiguous chain of same operator is +1 once; different operator starts new sequence
      if (prevLogicalOp !== op) {
        cognitive += 1; // +1 without nesting penalty
      }

      walk(node.left, nesting, op, node);
      walk(node.right, nesting, op, node);
      return;
    }

    // 7. Nested functions / closures / lambdas / callbacks
    // If we encounter a nested function inside our current function, its internal complexity is
    // calculated separately as its own function, but its presence increases nesting for inner calls!
    if (isFunctionNode(node) && node !== fnNode) {
      // Walk nested function body with nesting + 1
      walk(node.body, nesting + 1, null, node);
      return;
    }

    // Default: walk all child AST properties
    for (const [key, value] of Object.entries(node)) {
      if (key === 'type' || key === 'start' || key === 'end' || key === 'loc') continue;
      if (Array.isArray(value)) {
        for (const child of value) {
          walk(child, nesting, null, node);
        }
      } else if (value && typeof value === 'object') {
        walk(value, nesting, null, node);
      }
    }
  }

  // Walk the function body (starts at initialNesting)
  walk(fnNode.body, initialNesting, null, fnNode);

  return {
    name: fnName,
    cognitive,
    cyclomatic,
    maxNesting,
    sloc,
    paramsCount,
    start: startLoc,
    end: endLoc,
  };
}

/**
 * Infers an appropriate function name from its AST node and enclosing parent.
 * @param {any} node
 * @param {any} parent
 * @param {number} line
 * @returns {string}
 */
function inferFunctionName(node, parent, line) {
  if (node.id?.name) {
    return node.id.name;
  }
  if (parent) {
    if (parent.type === 'VariableDeclarator' && parent.id?.name) {
      return parent.id.name;
    }
    if (parent.type === 'Property' || parent.type === 'ObjectProperty') {
      const key = parent.key;
      if (key?.name) return key.name;
      if (key?.value) return String(key.value);
    }
    if (parent.type === 'MethodDefinition') {
      const key = parent.key;
      const isStatic = parent.static ? 'static ' : '';
      if (key?.name) return `${isStatic}${key.name}`;
      if (key?.value) return `${isStatic}${key.value}`;
    }
    if (parent.type === 'AssignmentExpression') {
      const left = parent.left;
      if (left?.name) return left.name;
      if (left?.property?.name) return left.property.name;
    }
    if (parent.type === 'ExportDefaultDeclaration') {
      return 'default';
    }
  }
  return `<anonymous@L${line}>`;
}

/**
 * Analyzes JavaScript/TypeScript source code to compute Cognitive and Cyclomatic Complexity.
 * @param {string} filename
 * @param {string} sourceText
 * @returns {object} structured file complexity analysis
 */
export function analyzeSourceComplexity(filename, sourceText) {
  const lineIndex = createLineIndex(sourceText);
  const parseResult = parseSource(filename, sourceText);

  if (!parseResult.ok || !parseResult.program) {
    return {
      ok: false,
      filename,
      error: parseResult.errors?.join('; ') || 'Parse failed',
      sloc: lineIndex.totalLines,
      functionsCount: 0,
      cognitiveSum: 0,
      cognitiveMax: 0,
      cyclomaticSum: 0,
      cyclomaticMax: 0,
      functions: [],
    };
  }

  const functions = [];
  const program = parseResult.program;

  /**
   * Traverses the AST looking for function definitions.
   * @param {any} node
   * @param {any} parent
   * @param {number} nesting
   */
  function findFunctions(node, parent, nesting = 0) {
    if (!node || typeof node !== 'object') return;

    if (isFunctionNode(node)) {
      const startLoc = lineIndex.getLoc(node.start);
      const name = inferFunctionName(node, parent, startLoc.line);
      const fnMetrics = analyzeFunction(node, name, lineIndex, sourceText, nesting);
      functions.push(fnMetrics);

      // Look for inner functions with nesting + 1
      findFunctions(node.body, node, nesting + 1);
      return;
    }

    for (const [key, value] of Object.entries(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      if (Array.isArray(value)) {
        for (const child of value) {
          findFunctions(child, node, nesting);
        }
      } else if (value && typeof value === 'object') {
        findFunctions(value, node, nesting);
      }
    }
  }

  findFunctions(program, null, 0);

  let cognitiveSum = 0;
  let cognitiveMax = 0;
  let cyclomaticSum = 0;
  let cyclomaticMax = 0;

  for (const fn of functions) {
    cognitiveSum += fn.cognitive;
    if (fn.cognitive > cognitiveMax) cognitiveMax = fn.cognitive;
    cyclomaticSum += fn.cyclomatic;
    if (fn.cyclomatic > cyclomaticMax) cyclomaticMax = fn.cyclomatic;
  }

  return {
    ok: true,
    filename,
    sloc: lineIndex.totalLines,
    functionsCount: functions.length,
    cognitiveSum,
    cognitiveMax,
    cyclomaticSum,
    cyclomaticMax,
    functions,
  };
}
