import { useEffect } from 'react';
import { Briefcase, Users, Home } from 'lucide-react';
import Button from '../../components/ui/Button.jsx';

export default function NotFound() {
  useEffect(() => { document.title = 'Page not found - FreelanceHub'; }, []);
  return (
    <div className="container-page flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
      <p className="num font-display text-[7rem] font-extrabold leading-none tracking-tighter text-navy-100 sm:text-[9rem]" aria-hidden="true">404</p>
      <h1 className="-mt-4 text-display-sm font-bold sm:text-display-md">This page does not exist</h1>
      <p className="mt-3 max-w-md text-ink-500">The link may be broken, or the page may have moved. These are good places to continue:</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Button to="/" icon={Home}>Home</Button>
        <Button to="/jobs" variant="secondary" icon={Briefcase}>Browse jobs</Button>
        <Button to="/freelancers" variant="secondary" icon={Users}>Find freelancers</Button>
      </div>
    </div>
  );
}
