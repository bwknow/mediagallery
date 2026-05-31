/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, act } from '@testing-library/react';
import { MediaProvider, useMedia } from '../MediaContext';

let api: ReturnType<typeof useMedia>;
const Probe: React.FC = () => {
  api = useMedia();
  return null;
};

const renderProvider = () => render(<MediaProvider><Probe /></MediaProvider>);

beforeEach(() => {
  // wipe cookies between tests
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim();
    if (name) document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
  });
});

describe('MediaContext', () => {
  test('exposes initial tree and items', () => {
    renderProvider();
    expect(api.tree.name).toBe('main');
    expect(api.visibleItems.length).toBeGreaterThan(0);
  });

  test('toggleFavorite flips a favorite flag', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.toggleFavorite(id));
    expect(api.favorites[id]).toBe(true);
    act(() => api.toggleFavorite(id));
    expect(api.favorites[id]).toBe(false);
  });

  test('setRating stores a rating', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.setRating(id, 4));
    expect(api.ratings[id]).toBe(4);
  });

  test('setComment stores a comment', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.setComment(id, 'Nice shot'));
    expect(api.comments[id]).toBe('Nice shot');
  });

  test('search filter reduces visible items', () => {
    renderProvider();
    const before = api.visibleItems.length;
    act(() => api.setSearch('zzz-never-matches'));
    expect(api.visibleItems.length).toBeLessThan(before);
  });

  test('favorites-only filter narrows results', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.toggleFavorite(id));
    act(() => api.setShowFavoritesOnly(true));
    expect(api.visibleItems.every((i) => api.favorites[i.id])).toBe(true);
  });

  test('addYouTube returns false for bad URLs and true for valid', () => {
    renderProvider();
    let ok = true;
    act(() => { ok = api.addYouTube('not a url', '/main'); });
    expect(ok).toBe(false);
    act(() => { ok = api.addYouTube('https://youtu.be/dQw4w9WgXcQ', '/main'); });
    expect(ok).toBe(true);
  });

  test('deleteItem removes from visible list', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.deleteItem(id));
    expect(api.visibleItems.some((i) => i.id === id)).toBe(false);
  });

  test('renameItem updates name', () => {
    renderProvider();
    const id = api.visibleItems[0].id;
    act(() => api.renameItem(id, 'renamed.png'));
    expect(api.visibleItems.find((i) => i.id === id)?.name).toBe('renamed.png');
  });

  test('theme toggles dark class on root', () => {
    renderProvider();
    act(() => api.setTheme('dark'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    act(() => api.setTheme('light'));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
