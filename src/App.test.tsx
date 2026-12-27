import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import App from './App';

test('the app renders its main sections', () => {
  const html = renderToString(<App />);
  for (const section of ['Parking', 'Hazards', 'Events', 'Weather']) {
    expect(html).toContain(section);
  }
});
