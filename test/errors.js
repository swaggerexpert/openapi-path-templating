import { assert } from 'chai';

import { OpenAPIPathTemplatingError, OpenAPIPathTemplatingParseError } from '../src/index.js';

describe('errors', function () {
  Object.entries({ OpenAPIPathTemplatingError, OpenAPIPathTemplatingParseError }).forEach(
    ([name, ErrorClass]) => {
      specify(`${name} should have explicit name`, function () {
        assert.strictEqual(ErrorClass.name, name);
        assert.strictEqual(new ErrorClass('message').name, name);
      });
    },
  );

  specify('should name instances of subclasses after the subclass', function () {
    class CustomError extends OpenAPIPathTemplatingParseError {}

    assert.strictEqual(new CustomError('message').name, 'CustomError');
  });
});
