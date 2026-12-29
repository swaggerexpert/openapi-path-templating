import { assert } from 'chai';

import { resolve, encodePathComponent } from '../src/index.js';

describe('resolve', function () {
  it('should resolve path template with parameter', function () {
    const result = resolve('/pets/{petId}', { petId: '123' });

    assert.equal(result, '/pets/123');
  });

  it('should resolve multiple path templates with single parameter', function () {
    const result = resolve('/pets/{petId}/{petId}', { petId: '123' });

    assert.equal(result, '/pets/123/123');
  });

  it('should resolve multiple path templates with multiple parameters', function () {
    const result = resolve('/pets/{param1}/{param2}', { param1: 1, param2: 2 });

    assert.equal(result, '/pets/1/2');
  });

  it('should encode characters using encodeURIComponent', function () {
    const result = resolve('/pets/{petId}', { petId: '/?#' });

    assert.equal(result, '/pets/%2F%3F%23');
  });

  it('should encode "[" and "]" characters', function () {
    const result = resolve('/pets/{petId}', { petId: '[]' });

    assert.equal(result, '/pets/%5B%5D');
  });

  it('should resolve parameters one by one', function () {
    const result = resolve('/pets/{petId}/{name}', { petId: 'q[0]' });

    assert.equal(result, '/pets/q%5B0%5D/{name}');
    assert.equal(resolve(result, { name: '[a]' }), '/pets/q%5B0%5D/%5Ba%5D');
  });

  it('should encode "generic syntax" characters described by RFC3986', function () {
    const result = resolve('/pets/{petId}', { petId: '/?#' });

    assert.equal(result, '/pets/%2F%3F%23');
  });

  it('should keep percent-encoded characters and encode the rest', function () {
    [
      ['a%2Fb', 'a%2Fb'],
      ['a%2fb', 'a%2fb'],
      ['%5Ba%5D', '%5Ba%5D'],
      ['%2520', '%2520'],
      ['[a%20b]', '%5Ba%20b%5D'],
      ['50%25 off', '50%25%20off'],
      ['a%20b?x=1', 'a%20b%3Fx%3D1'],
      ['a%20b#c', 'a%20b%23c'],
      ['a%20b/../../admin', 'a%20b%2F..%2F..%2Fadmin'],
      ['%C5%BE ž', '%C5%BE%20%C5%BE'],
      ['a+b;c%20d', 'a%2Bb%3Bc%20d'],
    ].forEach(([name, expected]) => {
      assert.strictEqual(resolve('/files/{name}', { name }), `/files/${expected}`);
    });
  });

  it('should encode all of the value with malformed percent-encoding', function () {
    [
      ['100%', '100%25'],
      ['a%20b/100%', 'a%2520b%2F100%25'],
      ['%FF', '%25FF'],
    ].forEach(([name, expected]) => {
      assert.strictEqual(resolve('/files/{name}', { name }), `/files/${expected}`);
    });
  });

  it('should throw on malformed Unicode', function () {
    ['a\uD800', 'a%20b\uD800'].forEach((name) => {
      assert.throws(() => resolve('/files/{name}', { name }), URIError);
    });
  });

  it('should resolve path template with empty value', function () {
    const result = resolve('/pets/{petId}/test', { petId: '' });

    assert.equal(result, '/pets//test');
  });

  it('should do nothing on missing parameter', function () {
    const result = resolve('/pets/{petId}?limit={limit}');

    assert.equal(result, '/pets/{petId}?limit={limit}');
  });

  it('should resolve path template with non-string parameter', function () {
    const result = resolve('/pets/{petId}', { petId: 1 });

    assert.equal(result, '/pets/1');
  });

  it('should not resolve path template with query string template expressions', function () {
    const result = resolve('/pets?offset={offset}&limit={limit}', { offset: 0, limit: 10 });

    assert.equal(result, '/pets?offset={offset}&limit={limit}');
  });

  it('should not resolve path template with fragment template expressions', function () {
    const result = resolve('/pets#{fragment}', { fragment: 'value' });

    assert.equal(result, '/pets#{fragment}');
  });

  it('should accept custom encoding function', function () {
    const result = resolve(
      '/pets/{petId}',
      { petId: '/?#' },
      {
        encoder: (component) => component,
      },
    );

    assert.equal(result, '/pets//?#');
  });

  it('should export encodePathComponent function', function () {
    assert.isFunction(encodePathComponent);
  });

  context('given parameterObjects option', function () {
    specify('should serialize values using Parameter Objects', function () {
      const parameterObjects = [{ name: 'petId', style: 'matrix', explode: true }];

      assert.strictEqual(
        resolve('/pets/{petId}', { petId: [3, 4] }, { parameterObjects }),
        '/pets/;petId=3;petId=4',
      );
    });

    specify('should abstract illegal variable names', function () {
      const parameterObjects = [{ name: 'pet-id', style: 'label' }];

      assert.strictEqual(
        resolve('/pets/{pet-id}', { 'pet-id': 7 }, { parameterObjects }),
        '/pets/.7',
      );
    });

    specify('should serialize values without Parameter Object using simple style', function () {
      assert.strictEqual(
        resolve('/pets/{petId}', { petId: '[a%20b]' }, { parameterObjects: [] }),
        '/pets/%5Ba%2520b%5D',
      );
    });

    specify('should use template expression names in serialized values', function () {
      const parameterObjects = [{ name: 'user-id', style: 'matrix' }];

      assert.strictEqual(
        resolve('/users/{user-id}', { 'user-id': 5 }, { parameterObjects }),
        '/users/;user-id=5',
      );
    });

    specify('should keep template expressions with undefined values', function () {
      ['', undefined, null, [], {}].slice(1).forEach((value) => {
        assert.strictEqual(
          resolve('/pets/{id}', { id: value }, { parameterObjects: [] }),
          '/pets/{id}',
        );
      });
      assert.strictEqual(resolve('/pets/{id}', { id: '' }, { parameterObjects: [] }), '/pets/');
    });

    specify('should serialize non-plain objects as strings', function () {
      assert.strictEqual(
        resolve(
          '/pets/{id}',
          {
            id: new (class {
              toString = () => 'y';
            })(),
          },
          { parameterObjects: [] },
        ),
        '/pets/y',
      );
    });

    specify('should consider null parameterObjects as not provided', function () {
      assert.strictEqual(
        resolve('/pets/{id}', { id: '[x]' }, { parameterObjects: null, encoder: String }),
        '/pets/[x]',
      );
    });

    specify('should keep template expressions without values', function () {
      assert.strictEqual(
        resolve('/pets/{petId}/{name}', { petId: 7 }, { parameterObjects: [] }),
        '/pets/7/{name}',
      );
    });

    specify('should return invalid path template unchanged', function () {
      assert.strictEqual(resolve('/{', { a: 1 }, { parameterObjects: [] }), '/{');
    });

    specify('should throw when used together with encoder option', function () {
      assert.throws(
        () => resolve('/pets/{petId}', { petId: 1 }, { parameterObjects: [], encoder: String }),
        TypeError,
      );
    });
  });
});
