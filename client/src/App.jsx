import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import PagePlaceholder from './components/PagePlaceholder.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';

// Placeholder routes - each will be replaced by a real page as modules are built.
const P = (title, module) => <PagePlaceholder title={title} module={module} />;

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={P('Login', 'Authentication')} />
        <Route path="/register" element={P('Register', 'Authentication')} />
        <Route path="/jobs" element={P('Browse Jobs', 'Search & Proposals')} />
        <Route path="/jobs/:id" element={P('Job Details', 'Job Posting')} />
        <Route path="/freelancers" element={P('Find Freelancers', 'Search & Proposals')} />
        <Route path="/freelancers/:id" element={P('Freelancer Profile', 'Profiles')} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={P('Dashboard', 'Dashboard')} />
          <Route path="/profile" element={P('My Profile', 'Profiles')} />
          <Route path="/contracts" element={P('Contracts', 'Contracts & Milestones')} />
          <Route path="/contracts/:id" element={P('Contract Details', 'Contracts & Milestones')} />
          <Route path="/payments" element={P('Payments', 'Payments & Escrow')} />
          <Route path="/messages" element={P('Messages', 'Messaging')} />
          <Route path="/notifications" element={P('Notifications', 'Notifications')} />
          <Route path="/reports" element={P('Reports', 'Reports & Insights')} />
        </Route>

        <Route element={<ProtectedRoute roles={['client']} />}>
          <Route path="/jobs/new" element={P('Post a Job', 'Job Posting')} />
          <Route path="/my-jobs" element={P('My Jobs', 'Job Posting')} />
        </Route>

        <Route element={<ProtectedRoute roles={['freelancer']} />}>
          <Route path="/proposals" element={P('My Proposals', 'Search & Proposals')} />
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={P('Admin Panel', 'System Administration')} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
