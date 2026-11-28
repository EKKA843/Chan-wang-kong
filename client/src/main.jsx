import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { ClerkProvider } from '@clerk/react';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ChatProvider } from './context/ChatContext.jsx';
import { ShopProvider } from './context/ShopContext.jsx';
import { registerServiceWorker } from './lib/push.js';
import './index.css';

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error('ยังไม่ได้ตั้งค่า VITE_CLERK_PUBLISHABLE_KEY ใน client/.env');
}

// ปรับหน้าตา modal ของ Clerk ให้เข้ากับธีมของร้าน
const clerkAppearance = {
  variables: {
    colorPrimary: '#0d0d0d',
    colorBackground: '#fffffe',
    colorText: '#0d0d0d',
    borderRadius: '0.6rem',
    fontFamily: "'IBM Plex Sans Thai', sans-serif",
  },
};

registerServiceWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ClerkProvider publishableKey={publishableKey} appearance={clerkAppearance} afterSignOutUrl="/">
        <BrowserRouter>
          <ShopProvider>
            <ChatProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </ChatProvider>
          </ShopProvider>
        </BrowserRouter>
      </ClerkProvider>
    </ErrorBoundary>
  </StrictMode>,
);
