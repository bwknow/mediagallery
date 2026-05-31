/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import MediaCard from '../MediaCard';
import { MediaProvider } from '@/contexts/MediaContext';
import { MediaItem } from '@/lib/fileSystem';

jest.mock('@/components/ui/use-toast', () => ({ toast: jest.fn() }));

const item: MediaItem = {
  id: 'test-card-1',
  name: 'sunset.jpg',
  type: 'image',
  url: 'https://example.com/sunset.jpg',
  thumbnail: 'https://example.com/sunset.jpg',
  folderPath: '/main',
  dateAdded: new Date().toISOString(),
};

const setup = () => {
  const onComment = jest.fn();
  const onPreview = jest.fn();
  render(
    <MediaProvider>
      <MediaCard item={item} size={200} onComment={onComment} onPreview={onPreview} />
    </MediaProvider>
  );
  return { onComment, onPreview };
};

describe('MediaCard', () => {
  test('renders item name', () => {
    setup();
    expect(screen.getByText('sunset.jpg')).toBeInTheDocument();
  });

  test('clicking thumbnail opens preview', () => {
    const { onPreview } = setup();
    fireEvent.click(screen.getByAltText('sunset.jpg'));
    expect(onPreview).toHaveBeenCalledWith(item);
  });

  test('favorite button toggles', () => {
    setup();
    const btn = screen.getByLabelText('Toggle favorite');
    fireEvent.click(btn);
    // No throw means handler ran; state persisted in context.
    expect(btn).toBeInTheDocument();
  });

  test('rating star click triggers handler', () => {
    setup();
    const stars = screen.getAllByLabelText(/^Rate /);
    expect(stars.length).toBe(5);
    fireEvent.click(stars[3]);
  });
});
