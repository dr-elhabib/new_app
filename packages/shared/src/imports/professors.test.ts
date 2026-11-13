import { describe, expect, it } from 'vitest';
import { parseProfessorClasses } from './professors';

describe('professors import', () => {
  it('classes column splits "1AS1 - 1AS2,1AS3"', () => {
    const res = parseProfessorClasses('1AS1 - 1AS2,1AS3');
    expect(res).toEqual(['1AS1', '1AS2', '1AS3']);
  });

  it('tolerates spaces, dashes, commas, semicolons and arabic and/waw', () => {
    const res = parseProfessorClasses(' 2AS1 ، 2AS2 ; 3AS1 و 3AS2 ');
    expect(res).toEqual(['2AS1', '2AS2', '3AS1', '3AS2']);
  });

  it('returns empty array for empty or undefined input', () => {
    expect(parseProfessorClasses('')).toEqual([]);
    expect(parseProfessorClasses(null as unknown as string)).toEqual([]);
  });
});
