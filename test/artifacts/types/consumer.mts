// ES module consumer: resolved through the "import" export condition
import {
  parse,
  resolve,
  testURITemplate,
  Grammar,
  Trace,
  OpenAPIPathTemplatingError,
} from 'openapi-path-templating';

const { tree } = parse('/pets/{petId}');
const path: string = resolve('/pets/{petId}', { petId: 1 });
const error: Error = new OpenAPIPathTemplatingError('message');

// Grammar is constructed with new, as documented
const grammar: Grammar = new Grammar();
const abnf: string = grammar.toString();

// Trace is constructed with new, e.g. for apg-lite parser
const trace: Trace = new Trace();
const expectations: string[] = trace.inferExpectations();

export { tree, path, expectations, error, abnf };

// invalid input is not narrowed to never
declare const candidate: string;

if (!testURITemplate(candidate)) {
  const invalid: string = candidate;
  // @ts-expect-error invalid URI Template is still a string
  const impossible: never = candidate;
}
