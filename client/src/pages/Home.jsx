import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <section className="container page hero">
      <h1>Hire skilled freelancers. Get work done safely.</h1>
      <p className="muted">Post jobs, compare proposals, work through milestone contracts and pay securely.</p>
      <div className="actions">
        <Link to="/jobs" className="btn">Find Work</Link>
        <Link to="/freelancers" className="btn btn-outline">Find Talent</Link>
      </div>
    </section>
  );
}
