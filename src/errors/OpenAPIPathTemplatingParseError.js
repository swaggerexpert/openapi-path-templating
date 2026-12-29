import OpenAPIPathTemplatingError from './OpenAPIPathTemplatingError.js';

class OpenAPIPathTemplatingParseError extends OpenAPIPathTemplatingError {}

Object.defineProperty(OpenAPIPathTemplatingParseError, 'name', {
  value: 'OpenAPIPathTemplatingParseError',
});

export default OpenAPIPathTemplatingParseError;
