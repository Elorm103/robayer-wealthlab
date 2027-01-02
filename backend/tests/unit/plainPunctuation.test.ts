import { describe, it, expect } from 'vitest';
import { withoutLongDashes } from '../../utils/plainPunctuation';
import { isWholeBookQuestion } from '../../services/libraryKnowledge/answerService';

describe('withoutLongDashes()', () => {
  it.each([
    ['Save first \u2014 then spend.', 'Save first, then spend.'],
    ['Save first\u2014then spend.', 'Save first, then spend.'],
    ['Wait. \u2014 Ama', 'Wait. Ama'],
    ['\u2014 one\n\u2014 two', '- one\n- two'],
    ['2024\u20132026', '2024\u20132026'],
  ])('%j becomes %j', (from, to) => expect(withoutLongDashes(from)).toBe(to));
});

describe('isWholeBookQuestion()', () => {
  it.each(['Summarize the book', 'What is this book about?', 'give me an overview of the whole book', 'Key lessons from this book'])('%s: yes', (q) =>
    expect(isWholeBookQuestion(q)).toBe(true));
  it.each(['Summarize this chapter', 'What does the book say on page 12?', 'How do I open a CSD account?', 'Where in the book is the first chapter?'])('%s: no', (q) =>
    expect(isWholeBookQuestion(q)).toBe(false));
});
