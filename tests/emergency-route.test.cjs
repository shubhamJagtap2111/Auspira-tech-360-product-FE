const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('Emergency resolves once to the protected emergency workspace before the wildcard', async () => {
  const source = fs.readFileSync('src/app/app.routes.ts', 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  const guards = { authGuard() {}, permissionGuard() {}, pendingChangesGuard() {} };
  const workspace = class PhaseFiveWorkspaceComponent {};
  const context = {
    exports: {},
    require(path) {
      if (path.startsWith('./core/guards/')) return guards;
      assert.equal(path, './features/phase-five/phase-five-workspace.component');
      return { PhaseFiveWorkspaceComponent: workspace };
    }
  };
  vm.runInNewContext(outputText, context);
  const { routes } = context.exports;
  const matches = routes.filter(route => route.path === 'emergency');
  assert.equal(matches.length, 1);
  const [route] = matches;
  assert.equal(routes.find(r => r.path === 'emergency' || r.path === '**'), route);
  assert.equal(route.redirectTo, undefined);
  assert.deepEqual([...route.canActivate], [guards.authGuard, guards.permissionGuard]);
  assert.equal(route.data.permission, 'Emergency.View');
  assert.equal(route.data.mode, 'emergency');
  assert.equal(await route.loadComponent(), workspace);
});
