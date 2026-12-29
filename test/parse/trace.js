import { assert } from 'chai';
import { Parser } from 'apg-lite';

import { parse, Grammar, Trace } from '../../src/index.js';

describe('parse', function () {
  context('trace', function () {
    specify('should not produce trace by default', function () {
      const parseResult = parse('/pets');

      assert.isUndefined(parseResult.trace);
    });

    specify('should produce trace when requested', function () {
      const parseResult = parse('/pets', { trace: true });

      assert.instanceOf(parseResult.trace, Trace);
      assert.isString(parseResult.trace.displayTrace());
    });

    specify('should infer expectations for missing leading slash', function () {
      const { result, trace } = parse('pets', { trace: true });

      assert.isFalse(result.success);
      assert.strictEqual(trace.inferExpectations().toString(), '"/"');
    });

    specify('should infer expectations for unterminated template expression', function () {
      const { result, trace } = parse('/pets/{petId', { trace: true });

      assert.isFalse(result.success);
      assert.include(trace.inferExpectations(), '}');
    });

    context('inferExpectations', function () {
      const HEXDIG = ['0-9', 'A', 'B', 'C', 'D', 'E', 'F'];
      const NAME = ['\\x00-z', '|', '~-\\u{10FFFF}'];
      const expectationsOf = (pathTemplate) => {
        const { result, trace } = parse(pathTemplate, { trace: true });

        assert.isFalse(result.success);
        return [...trace.inferExpectations()];
      };

      specify('should include character ranges', function () {
        const expectations = expectationsOf('/a}');

        assert.includeMembers(expectations, ['A-Z', 'a-z', '0-9', '-', '{', '/']);
      });

      specify('should not include terminals tried before the failure offset', function () {
        assert.deepEqual(expectationsOf('/pets/{id'), [...NAME, '}']);
        assert.deepEqual(expectationsOf('/{}'), NAME);
      });

      specify('should infer expectations at the end of the input', function () {
        assert.deepEqual(expectationsOf(''), ['/']);
        assert.deepEqual(expectationsOf('/a%'), HEXDIG);
        assert.deepEqual(expectationsOf('/a%4'), HEXDIG);
      });

      specify('should not infer any expectations after a successful parse', function () {
        ['/', '/pets', '/pets/{id}', '/pets/{id}/'].forEach((pathTemplate) => {
          const { result, trace } = parse(pathTemplate, { trace: true });

          assert.isTrue(result.success);
          assert.deepEqual([...trace.inferExpectations()], []);
        });
      });

      specify('should stringify to a quoted list', function () {
        const { trace } = parse('/{}', { trace: true });

        assert.strictEqual(trace.inferExpectations().toString(), '"\\x00-z", "|", "~-\\u{10FFFF}"');
      });

      specify('should start afresh when an instance is reused for another parse', function () {
        const grammar = new Grammar();
        const parser = new Parser();
        parser.trace = new Trace();

        parser.parse(grammar, 'path-template', '/a%4');
        parser.parse(grammar, 'path-template', 'pets');

        assert.deepEqual([...parser.trace.inferExpectations()], ['/']);
      });
    });
  });
});
