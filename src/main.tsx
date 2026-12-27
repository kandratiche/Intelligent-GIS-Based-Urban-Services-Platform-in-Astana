import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest/index.css';
import 'leaflet/dist/leaflet.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import './styles/forms.css';
import App from './App';
import Moderation from './Moderation';

// Two pages do not need a router: the server gives index.html for both addresses.
const Page = window.location.pathname === '/moderation' ? Moderation : App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* "user": with reduced motion on, Motion keeps only the changes of opacity. */}
    <MotionConfig reducedMotion="user">
      <Page />
    </MotionConfig>
  </StrictMode>,
);
