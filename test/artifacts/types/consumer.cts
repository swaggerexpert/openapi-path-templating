// CommonJS consumer: resolved through the "require" export condition
import { parse, resolve, Grammar, OpenAPIPathTemplatingError } from 'openapi-path-templating';

const { tree } = parse('/pets/{petId}');
const path: string = resolve('/pets/{petId}', { petId: 1 });
const grammar: Grammar = new Grammar();
const error: Error = new OpenAPIPathTemplatingError('message');

export { tree, path, grammar, error };
