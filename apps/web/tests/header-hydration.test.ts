import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

// Windows CRLF inside a JSX string attribute can be preserved in client JS but
// normalized by the browser in server HTML, producing a hydration mismatch.
test('header JSX class strings stay single-line even with CRLF checkout', async () => {
  const source = (await readFile(new URL('../src/widgets/header/ui/header.tsx', import.meta.url), 'utf8'))
    .replace(/\r?\n/g, '\r\n');
  const file = ts.createSourceFile('header.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let literals = 0;
  function visit(node: ts.Node) {
    if (ts.isJsxAttribute(node) && node.name.getText(file) === 'className' && node.initializer && ts.isStringLiteral(node.initializer)) {
      literals++;
      assert.doesNotMatch(node.initializer.getText(file), /[\r\n]/, `multiline className at line ${file.getLineAndCharacterOfPosition(node.pos).line + 1}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  assert.ok(literals >= 2);
  assert.match(source, /bg-forest text-cream transition-transform/);
  assert.match(source, /z-50 pt-3 opacity-0 translate-y-2/);
});
