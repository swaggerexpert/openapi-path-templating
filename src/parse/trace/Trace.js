import { Trace as BaseTrace, identifiers as id } from 'apg-lite';

import Grammar from '../../grammar.js';
import Expectations from './Expectations.js';

// TLS (case-insensitive literal) opcodes store the string lowercased; the grammar source
// keeps the spelling it is written with (e.g. "A" of HEXDIG), so expectations use that.
const literalSpellings = new Map();
for (const [, literal] of String(new Grammar()).matchAll(/"([^"\n]*)"/g)) {
  const key = literal.toLowerCase();
  if (!literalSpellings.has(key)) literalSpellings.set(key, literal);
}

/**
 * Printable ASCII characters are shown as they are, except for `"` and `\`, which would be
 * ambiguous in quoted expectations (see Expectations.toString). Other characters are shown
 * as `\xHH` (up to 0xFF) or `\u{H...}`.
 */
const describeCharacter = (code) => {
  if (code >= 0x21 && code <= 0x7e && code !== 0x22 && code !== 0x5c) {
    return String.fromCharCode(code);
  }
  if (code <= 0xff) return `\\x${code.toString(16).toUpperCase().padStart(2, '0')}`;
  return `\\u{${code.toString(16).toUpperCase()}}`;
};

const describeString = (string) =>
  Array.from(string, (character) => describeCharacter(character.codePointAt(0))).join('');

const describeTerminal = (op) => {
  if (op.type === id.TRG) return `${describeCharacter(op.min)}-${describeCharacter(op.max)}`;

  const literal = String.fromCodePoint(...op.string);
  return describeString(op.type === id.TLS ? literalSpellings.get(literal) : literal);
};

const isTerminal = (op) => [id.TLS, id.TBS, id.TRG].includes(op.type);

/**
 * Terminals a match of an opcode can start with (FIRST set). The path template grammar has
 * no recursive rules, look-ahead operators or rules matching an empty phrase, so these are
 * not handled.
 */
const firstTerminals = (rules, opcodes, index) => {
  const op = opcodes[index];

  switch (op.type) {
    case id.ALT:
      return op.children.flatMap((child) => firstTerminals(rules, opcodes, child));
    case id.CAT:
      return firstTerminals(rules, opcodes, op.children[0]);
    case id.REP:
      return firstTerminals(rules, opcodes, index + 1);
    case id.RNM:
      return firstTerminals(rules, rules[op.index].opcodes, 0);
    default:
      return [op];
  }
};

const stateSymbol = Symbol('trace state');

class Trace extends BaseTrace {
  constructor() {
    super();

    const baseInit = this.init;
    const baseDown = this.down;
    const baseUp = this.up;
    let rules = [];
    let inputLength = 0;
    let repetitions = new Map();
    // repetitions in progress: where each one has got to and how many times its child matched
    let progress = [];
    const state = { maxMatched: 0, failures: [], succeeded: false };
    this[stateSymbol] = state;

    // only failures at the furthest offset are ever reported, so only those are kept
    const recordFailure = (op, offset) => {
      if (offset === state.maxMatched) state.failures.push(op);
    };

    this.init = (r, u, c) => {
      rules = r;
      inputLength = c.length;
      // the opcodes of a repetition's rule, and its position there, to find its child
      repetitions = new Map();
      for (const rule of r) {
        rule.opcodes.forEach((op, index) => {
          if (op.type === id.REP) repetitions.set(op, { opcodes: rule.opcodes, index });
        });
      }
      // a Trace instance may be reused for another parse
      progress = [];
      state.maxMatched = 0;
      state.failures = [];
      state.succeeded = false;
      baseInit(r, u, c);
    };

    this.down = (op, offset) => {
      if (op.type === id.REP) {
        const { opcodes, index } = repetitions.get(op);
        progress.push({ child: opcodes[index + 1], opcodes, index, position: offset, count: 0 });
      }
      baseDown(op, offset);
    };

    this.up = (op, opState, offset, phraseLength) => {
      if (opState === id.MATCH && offset + phraseLength > state.maxMatched) {
        state.maxMatched = offset + phraseLength;
        state.failures = [];
      }
      if (opState === id.NOMATCH && isTerminal(op)) recordFailure(op, offset);

      const repetition = progress[progress.length - 1];
      if (repetition && op === repetition.child && opState === id.MATCH) {
        repetition.position = offset + phraseLength;
        repetition.count += 1;
      }

      if (op.type === id.REP) {
        progress.pop();
        // at the end of the input a repetition stops without trying its child again, so the
        // terminals that could have continued it are never tried; add them from its FIRST set
        if (repetition.position === inputLength && repetition.count < op.max) {
          const { opcodes, index } = repetition;
          firstTerminals(rules, opcodes, index + 1).forEach((terminal) =>
            recordFailure(terminal, inputLength),
          );
        }
      }

      // the last operator to finish is the start rule
      state.succeeded = opState !== id.NOMATCH && phraseLength === inputLength;

      baseUp(op, opState, offset, phraseLength);
    };
  }

  /**
   * Terminals the grammar could have accepted at the offset where parsing stopped
   * (`result.maxMatched`), in the order the parser tried them. Character ranges are given
   * as their first and last character (e.g. `0-9`).
   *
   * Nothing is expected after a successful parse.
   */
  inferExpectations() {
    const { failures, succeeded } = this[stateSymbol];

    if (succeeded) return new Expectations();

    return Expectations.from(new Set(failures.map(describeTerminal)));
  }
}

export default Trace;
