import { Outlet } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import Logo from '../components/layout/Logo.jsx';

const POINTS = ['Verified freelancer profiles and two-way reviews', 'Milestone contracts with clear scope and deadlines', 'Funds held per milestone until you approve the work'];

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" />
        <Logo light />
        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight text-white">Great work starts with the right people.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => <li key={p} className="flex items-center gap-3 text-navy-100"><CheckCircle2 className="h-5 w-5 text-accent-400" />{p}</li>)}
          </ul>
        </div>
        <p className="relative text-sm text-navy-300">CS8611 Mini Project · Chennai Institute of Technology</p>
      </div>
      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
