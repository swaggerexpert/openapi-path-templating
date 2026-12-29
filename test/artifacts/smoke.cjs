/**
 * Smoke test of the built artifacts, as consumers load them: CommonJS, ES module, UMD (require and browser global).
 * Resolves the package by its name, so it runs both inside this repository (self-reference)
 * and in a project the packed tarball is installed into.
 * Written in syntax supported by the oldest supported Node.js version (see engines in package.json).
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const name = 'openapi-path-templating';
const root = path.dirname(require.resolve(`${name}/package.json`));

const errorNames = ['OpenAPIPathTemplatingError', 'OpenAPIPathTemplatingParseError'];

const check = (label, lib) => {
  assert.strictEqual(lib.test('/pets/{petId}'), true);
  assert.strictEqual(lib.test('/pets?a'), false);
  assert.strictEqual(lib.resolve('/pets/{petId}', { petId: 'a/b' }), '/pets/a%2Fb');
  assert.strictEqual(lib.match('/pets/{petId}')('/pets/1').parameters.petId, '1');
  assert.strictEqual(lib.expandURITemplate('/pets{?limit}', { limit: 10 }), '/pets?limit=10');

  errorNames.forEach((errorName) => {
    assert.strictEqual(lib[errorName].name, errorName);
    assert.strictEqual(new lib[errorName]('message').name, errorName);
  });

  assert.strictEqual(typeof new lib.Grammar().toString(), 'string');

  const { trace } = lib.parse('pets', { trace: true });
  assert.strictEqual(trace.inferExpectations().toString(), '"/"');

  // apg-lite >= 1.0.7 escapes XML special characters, also in the bundled copies
  const xml = lib.parse('/{a<b&c}', { translator: new lib.XMLTranslator() }).tree;
  assert.ok(xml.includes('a&lt;b&amp;c'), 'XML special characters are escaped');

  console.log(`ok ${label}`);
};

const main = async () => {
  check('CommonJS', require(name));
  check('ES module', await import(name));

  // UMD bundles target browsers (browser-production in .browserslistrc), so the oldest
  // supported Node.js versions can't parse them
  const [major] = process.versions.node.split('.').map(Number);
  if (major < 14) {
    console.log('skip UMD bundles on Node.js < 14');
    return;
  }

  // dist/ is not exported, so the bundles are required as consumers vendoring them do:
  // copied into a CommonJS context (the package itself is "type": "module")
  const vendorDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openapi-path-templating-'));

  ['openapi-path-templating.browser.js', 'openapi-path-templating.browser.min.js'].forEach(
    (file) => {
      const bundlePath = path.join(root, 'dist', file);
      const vendoredPath = path.join(vendorDir, file.replace(/\.js$/, '.cjs'));

      fs.copyFileSync(bundlePath, vendoredPath);
      check(`UMD require ${file}`, require(vendoredPath));

      const context = {};
      context.self = context;
      vm.createContext(context);
      vm.runInContext(fs.readFileSync(bundlePath, 'utf8'), context);
      check(`UMD browser global ${file}`, context.OpenAPIPathTemplating);
    },
  );
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
