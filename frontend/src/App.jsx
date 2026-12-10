import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ConfirmProvider>
          <AppRoutes />
          <Toaster
            position="top-right"
            gutter={10}
            containerStyle={{ top: 76 }}
            toastOptions={{
              duration: 3500,
              className: 'fh-toast',
              style: { fontSize: '14px', borderRadius: '12px', padding: '10px 14px', color: '#1b2433', border: '1px solid #e3e8ef', boxShadow: '0 12px 28px -8px rgba(6,18,36,.25)', maxWidth: 420 },
              success: { iconTheme: { primary: '#16a34a', secondary: '#fff' }, style: { borderLeft: '4px solid #16a34a' } },
              error: { duration: 5000, iconTheme: { primary: '#dc2626', secondary: '#fff' }, style: { borderLeft: '4px solid #dc2626' } },
            }}
          />
        </ConfirmProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
