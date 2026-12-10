import { ShieldCheck, Wallet, Scale, Users } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';

export default function About() {
  return (
    <div>
      <section className="bg-navy-900 py-16 text-white">
        <div className="container-page max-w-3xl text-center">
          <h1 className="text-4xl font-bold text-white">About FreelanceHub</h1>
          <p className="mt-4 text-lg text-navy-100">A full-stack freelance marketplace that manages the complete lifecycle of a project, from job posting to payment and feedback, on one secure platform.</p>
        </div>
      </section>
      <div className="container-page max-w-5xl space-y-10 py-14">
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="The problem">
            <p className="text-sm leading-relaxed text-slate-600">Informal hiring through social media or personal contacts lacks verified profiles, written scope and payment protection. Clients risk paying for incomplete work; freelancers risk not being paid after delivering.</p>
          </Card>
          <Card title="Our approach">
            <p className="text-sm leading-relaxed text-slate-600">Verified profiles, structured proposals, milestone contracts, escrow-style payment holding, real-time messaging, two-way reviews and admin-mediated dispute resolution, all in one place.</p>
          </Card>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[[Users, 'Three roles', 'Clients, freelancers and administrators with strict role-based access.'], [ShieldCheck, 'Security first', 'JWT auth, bcrypt hashing, validation, rate limiting and secure uploads.'], [Wallet, 'Milestone payments', 'Funds are verified by the backend and tracked per milestone.'], [Scale, 'Fair disputes', 'Evidence from both parties, decided and logged by admins.']].map(([Icon, t, d]) => (
            <div key={t} className="card p-5"><Icon className="h-6 w-6 text-accent-600" /><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-500">{d}</p></div>
          ))}
        </div>
        <Card title="Payments & fees" className="scroll-mt-24" bodyClass="p-5 text-sm text-slate-600 space-y-2">
          <p id="payments">Clients fund each milestone before work starts. The payment is verified on our server with the payment provider (Razorpay test mode, or a clearly labelled simulated gateway in development) and recorded as <b>held</b> in the platform ledger.</p>
          <p>When the client approves the delivered work, the milestone amount minus the platform service fee (configured by administrators) is released to the freelancer. Refunds are issued according to dispute decisions.</p>
          <p className="rounded-lg bg-amber-50 p-3 text-amber-800">Important: escrow-style holding is tracked by the platform ledger for this academic project. It is not a regulated escrow service.</p>
        </Card>
        <Card title="Project team">
          <p className="text-sm text-slate-600">CS8611 Mini Project · Department of Information Technology, Chennai Institute of Technology.</p>
          <p className="mt-2 text-sm text-slate-600">Shipani (23IT157) · V Keerthana (23IT173) · Supervisor: Dr. A R Kavitha, Professor & Head of the Department.</p>
        </Card>
        <div className="text-center"><Button to="/register" variant="accent" size="lg">Join FreelanceHub</Button></div>
      </div>
    </div>
  );
}
