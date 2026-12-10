import { Compass } from 'lucide-react';
import Button from '../../components/ui/Button.jsx';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <Compass className="h-12 w-12 text-slate-300" />
      <h1 className="mt-4 text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-slate-500">The page you are looking for does not exist or has moved.</p>
      <Button to="/" className="mt-6">Back to home</Button>
    </div>
  );
}
