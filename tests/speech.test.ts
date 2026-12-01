import { describe, expect, it } from 'vitest';
import { QUESTIONS_2025, DEFAULT_OFFICIALS } from '../src/domain/questions';
import { splitForSpeech } from '../src/services/speech';
import { audioScript } from '../src/ui/views/audioView';

describe('speech helpers', () => {
  it('splits long text at sentence and word boundaries, never losing words', () => {
    const long = 'Terrorists took over two planes and crashed them into the World Trade Center in New York City. ' +
      'Terrorists took over a plane and crashed into the Pentagon in Arlington, Virginia, and another plane crashed in a field in Pennsylvania after passengers fought back against the hijackers on board.';
    const parts = splitForSpeech(long, 120);
    parts.forEach((p) => expect(p.length).toBeLessThanOrEqual(120));
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(long.replace(/\s+/g, ' ').trim());
    expect(splitForSpeech('  ')).toEqual([]);
  });

  it('listen mode says the number, the question, then the answers', () => {
    const q = QUESTIONS_2025.find((x) => x.id === 1)!;
    const script = audioScript(q, 1, DEFAULT_OFFICIALS, { others: true, why: 'Porque…' });
    expect(script.question.map((s) => s.text)).toEqual(['Question 1.', q.question]);
    const said = script.answer.map((s) => s.text);
    expect(said[0]).toBe('Answer.');
    expect(said[1]).toBe('Republic.');
    expect(said.join(' ')).toContain('Representative democracy');
    expect(script.answer.at(-1)).toMatchObject({ text: 'Porque…', lang: 'es' });
    const plain = audioScript(q, 1, DEFAULT_OFFICIALS, { others: false, why: undefined });
    expect(plain.answer.map((s) => s.text)).toEqual(['Answer.', 'Republic.']);
  });
});
