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
      const HEXDIG = ['%x30-39', 'A', 'B', 'C', 'D', 'E', 'F'];
      const NAME = ['%x00-7A', '|', '%x7E-10FFFF'];
      const expectationsOf = (pathTemplate) => {
        const { result, trace } = parse(pathTemplate, { trace: true });

        assert.isFalse(result.success);
        return [...trace.inferExpectations()];
      };

      specify('should include character ranges', function () {
        const expectations = expectationsOf('/a}');

        assert.includeMembers(expectations, ['%x41-5A', '%x61-7A', '%x30-39', '-', '{', '/']);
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
