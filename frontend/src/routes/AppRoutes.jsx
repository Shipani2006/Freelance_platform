import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import ProtectedRoute, { GuestRoute, RoleHome } from './ProtectedRoute.jsx';
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';
import ForgotPassword from '../pages/auth/ForgotPassword.jsx';
import ResetPassword from '../pages/auth/ResetPassword.jsx';
import VerifyEmail from '../pages/auth/VerifyEmail.jsx';
import NotFound from '../pages/shared/NotFound.jsx';
import Home from '../pages/public/Home.jsx';
import BrowseJobs from '../pages/public/BrowseJobs.jsx';
import JobDetails from '../pages/public/JobDetails.jsx';
import FindFreelancers from '../pages/public/FindFreelancers.jsx';
import FreelancerProfile from '../pages/public/FreelancerProfile.jsx';
import ClientPublicProfile from '../pages/public/ClientPublicProfile.jsx';
import About from '../pages/public/About.jsx';
import Contact from '../pages/public/Contact.jsx';
import ClientDashboard from '../pages/client/ClientDashboard.jsx';
import ClientProfile from '../pages/client/ClientProfile.jsx';
import PostJob from '../pages/client/PostJob.jsx';
import MyJobs from '../pages/client/MyJobs.jsx';
import JobProposals from '../pages/client/JobProposals.jsx';
import FreelancerDashboard from '../pages/freelancer/FreelancerDashboard.jsx';
import EditProfile from '../pages/freelancer/EditProfile.jsx';
import Portfolio from '../pages/freelancer/Portfolio.jsx';
import SubmitProposal from '../pages/freelancer/SubmitProposal.jsx';
import MyProposals from '../pages/freelancer/MyProposals.jsx';
import AdminDashboard from '../pages/admin/AdminDashboard.jsx';
import Contracts from '../pages/contracts/Contracts.jsx';
import ContractDetails from '../pages/contracts/ContractDetails.jsx';
import Payments from '../pages/payments/Payments.jsx';
import Messages from '../pages/shared/Messages.jsx';
import Notifications from '../pages/shared/Notifications.jsx';
import Settings from '../pages/shared/Settings.jsx';
import LeaveReview from '../pages/reviews/LeaveReview.jsx';
import MyReviews from '../pages/reviews/MyReviews.jsx';
import Reports from '../pages/reports/Reports.jsx';
import Disputes from '../pages/disputes/Disputes.jsx';
import NewDispute from '../pages/disputes/NewDispute.jsx';
import DisputeDetails from '../pages/disputes/DisputeDetails.jsx';
import AdminUsers from '../pages/admin/AdminUsers.jsx';
import AdminVerifications from '../pages/admin/AdminVerifications.jsx';
import AdminJobs from '../pages/admin/AdminJobs.jsx';
import AdminCatalog from '../pages/admin/AdminCatalog.jsx';
import AdminReviews from '../pages/admin/AdminReviews.jsx';
import AdminSettings from '../pages/admin/AdminSettings.jsx';
import AdminLogs from '../pages/admin/AdminLogs.jsx';

const CLIENT = ['client'];
const FREELANCER = ['freelancer'];
const ADMIN = ['admin'];
const USERS = ['client', 'freelancer'];
const PARTIES = ['client', 'freelancer', 'admin'];

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/jobs" element={<BrowseJobs />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route path="/freelancers" element={<FindFreelancers />} />
        <Route path="/freelancers/:id" element={<FreelancerProfile />} />
        <Route path="/clients/:id" element={<ClientPublicProfile />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Route>

      <Route element={<ProtectedRoute roles={CLIENT} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/client" element={<Navigate to="/client/dashboard" replace />} />
          <Route path="/client/dashboard" element={<ClientDashboard />} />
          <Route path="/client/profile" element={<ClientProfile />} />
          <Route path="/client/jobs" element={<MyJobs />} />
          <Route path="/client/jobs/new" element={<PostJob />} />
          <Route path="/client/jobs/:id/edit" element={<PostJob />} />
          <Route path="/client/jobs/:id/proposals" element={<JobProposals />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={FREELANCER} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/freelancer" element={<Navigate to="/freelancer/dashboard" replace />} />
          <Route path="/freelancer/dashboard" element={<FreelancerDashboard />} />
          <Route path="/freelancer/profile/edit" element={<EditProfile />} />
          <Route path="/freelancer/portfolio" element={<Portfolio />} />
          <Route path="/freelancer/proposals" element={<MyProposals />} />
          <Route path="/freelancer/reviews" element={<MyReviews />} />
          <Route path="/jobs/:id/apply" element={<SubmitProposal />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={PARTIES} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/contracts/:id" element={<ContractDetails />} />
          <Route path="/disputes/:id" element={<DisputeDetails />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={USERS} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/reviews" element={<MyReviews />} />
          <Route path="/contracts/:id/review" element={<LeaveReview />} />
          <Route path="/disputes" element={<Disputes />} />
          <Route path="/disputes/new" element={<NewDispute />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<RoleHome />} />
        <Route element={<DashboardLayout />}>
          <Route path="/messages" element={<Messages />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={ADMIN} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/contracts" element={<Contracts />} />
          <Route path="/admin/payments" element={<Payments />} />
          <Route path="/admin/reports" element={<Reports />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/verifications" element={<AdminVerifications />} />
          <Route path="/admin/jobs" element={<AdminJobs />} />
          <Route path="/admin/categories" element={<AdminCatalog kind="categories" />} />
          <Route path="/admin/skills" element={<AdminCatalog kind="skills" />} />
          <Route path="/admin/disputes" element={<Disputes />} />
          <Route path="/admin/disputes/:id" element={<DisputeDetails />} />
          <Route path="/admin/reviews" element={<AdminReviews />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/logs" element={<AdminLogs />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
