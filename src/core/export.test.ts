import { describe, expect, it } from 'vitest';
import { csvEscape, toCsv, toJson } from './export';

describe('csvEscape', () => {
  it('leaves simple values untouched', () => {
    expect(csvEscape('hello')).toBe('hello');
    expect(csvEscape(42)).toBe('42');
  });

  it('quotes values with commas, quotes or newlines', () => {
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('line1\nline2')).toBe('"line1\nline2"');
  });

  it('renders null/undefined as empty', () => {
    expect(csvEscape(null)).toBe('');
    expect(csvEscape(undefined)).toBe('');
  });
});

describe('toCsv', () => {
  it('emits a header row and escapes fields', () => {
    const rows = [
      { name: 'Chai', amount: 25 },
      { name: 'Lunch, big', amount: 300 },
    ];
    const csv = toCsv(rows, ['name', 'amount']);
    expect(csv).toBe('name,amount\r\nChai,25\r\n"Lunch, big",300');
  });
});

describe('toJson', () => {
  it('pretty prints', () => {
    expect(toJson({ a: 1 })).toBe('{\n  "a": 1\n}');
  });
});
