/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Sidebar from '../Sidebar';
import { MediaProvider } from '@/contexts/MediaContext';

describe('Sidebar', () => {
  test('renders SkyRiver brand', () => {
    render(<MediaProvider><Sidebar onOpenSettings={() => {}} /></MediaProvider>);
    expect(screen.getByText('SkyRiver')).toBeInTheDocument();
    expect(screen.getByText('Media Gallery')).toBeInTheDocument();
  });

  test('renders top-level folders', () => {
    render(<MediaProvider><Sidebar onOpenSettings={() => {}} /></MediaProvider>);
    expect(screen.getByText('Photos')).toBeInTheDocument();
    expect(screen.getByText('Videos')).toBeInTheDocument();
  });

  test('settings button fires callback', () => {
    const open = jest.fn();
    render(<MediaProvider><Sidebar onOpenSettings={open} /></MediaProvider>);
    fireEvent.click(screen.getByText('Settings'));
    expect(open).toHaveBeenCalled();
  });
});
