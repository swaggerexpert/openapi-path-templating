// ES module consumer: resolved through the "import" export condition
import {
  parse,
  resolve,
  testURITemplate,
  Grammar,
  OpenAPIPathTemplatingError,
} from 'openapi-path-templating';

const { tree, trace } = parse('/pets/{petId}', { trace: true });
const path: string = resolve('/pets/{petId}', { petId: 1 });
const expectations: string[] | undefined = trace?.inferExpectations();
const error: Error = new OpenAPIPathTemplatingError('message');

// Grammar is constructed with new, as documented
const grammar: Grammar = new Grammar();
const abnf: string = grammar.toString();

export { tree, path, expectations, error, abnf };

// invalid input is not narrowed to never
declare const candidate: string;

if (!testURITemplate(candidate)) {
  const invalid: string = candidate;
  // @ts-expect-error invalid URI Template is still a string
  const impossible: never = candidate;
}
