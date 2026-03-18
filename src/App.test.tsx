import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders GAIFARE demo header', () => {
  render(<App />);
  expect(screen.getByText(/GAIFARE Demo/i)).toBeInTheDocument();
});

test('renders simulation status indicator on startup', () => {
  render(<App />);
  // Should show Simulation badge by default (APIS not running in test env)
  expect(screen.getByText(/Simulation/i)).toBeInTheDocument();
});
