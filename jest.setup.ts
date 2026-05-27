import '@testing-library/jest-dom';

// Silence console.error for expected test errors
const originalError = console.error.bind(console);
beforeAll(() => {
  console.error = (...args: unknown[]) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';
    // Suppress known noise from tests
    if (
      msg.includes('Warning: ReactDOM.render') ||
      msg.includes('[APIMaster]') ||
      msg.includes('[Dashboard]') ||
      msg.includes('[Admin]')
    ) {
      return;
    }
    originalError(...args);
  };
});

afterAll(() => {
  console.error = originalError;
});
