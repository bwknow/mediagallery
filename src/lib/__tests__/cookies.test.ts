/**
 * @jest-environment jsdom
 */
import { setCookie, getCookie, deleteCookie, setJSONCookie, getJSONCookie } from '../cookies';

describe('cookies utility', () => {
  beforeEach(() => {
    document.cookie.split(';').forEach((c) => {
      const name = c.split('=')[0].trim();
      if (name) document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
    });
  });

  test('sets and reads a string cookie', () => {
    setCookie('foo', 'bar');
    expect(getCookie('foo')).toBe('bar');
  });

  test('returns null for missing cookie', () => {
    expect(getCookie('missing')).toBeNull();
  });

  test('deletes a cookie', () => {
    setCookie('temp', '123');
    deleteCookie('temp');
    expect(getCookie('temp')).toBeNull();
  });

  test('JSON cookie round-trip', () => {
    const data = { a: 1, b: ['x', 'y'], c: true };
    setJSONCookie('obj', data);
    expect(getJSONCookie('obj', {})).toEqual(data);
  });

  test('JSON cookie returns fallback on missing/invalid', () => {
    expect(getJSONCookie('nope', { fallback: true })).toEqual({ fallback: true });
    document.cookie = 'broken=not-json;path=/';
    expect(getJSONCookie('broken', [])).toEqual([]);
  });

  test('URL-encodes special characters', () => {
    setCookie('special', 'a b=c;d');
    expect(getCookie('special')).toBe('a b=c;d');
  });
});
