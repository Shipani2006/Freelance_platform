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
          <Toaster position="top-right" toastOptions={{ duration: 3500, style: { fontSize: '14px' } }} />
        </ConfirmProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
