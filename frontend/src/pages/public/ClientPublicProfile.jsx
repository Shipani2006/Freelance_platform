import { useParams } from 'react-router-dom';
import { MapPin, Globe, Building2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import Avatar from '../../components/ui/Avatar.jsx';
import Card from '../../components/ui/Card.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import ReviewList from '../../components/common/ReviewList.jsx';
import { date } from '../../utils/format.js';

export default function ClientPublicProfile() {
  const { id } = useParams();
  const { data: c, loading, error, reload } = useFetch(() => profileService.client(id), [id]);
  if (loading && !c) return <PageLoader />;
  if (error) return <div className="container-page py-10"><div className="card"><ErrorState message={error} onRetry={reload} /></div></div>;
  return (
    <div className="container-page max-w-4xl py-10">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={c.avatar_url} name={c.full_name} size="lg" />
          <div>
            <h1 className="text-2xl font-bold">{c.company_name || c.full_name}</h1>
            <p className="text-sm text-slate-500">{c.full_name} · Client since {date(c.created_at)}</p>
            <div className="mt-1"><Stars value={c.rating_avg} count={c.rating_count} /></div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
          {c.industry && <span className="inline-flex items-center gap-1"><Building2 className="h-4 w-4" />{c.industry}</span>}
          {c.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{c.location}</span>}
          {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 link"><Globe className="h-4 w-4" />Website</a>}
        </div>
        {c.company_description && <p className="mt-4 text-sm text-slate-700">{c.company_description}</p>}
        <div className="mt-4 flex gap-6 text-sm"><span><b>{c.jobs_posted}</b> jobs posted</span><span><b>{c.hires}</b> hires</span></div>
      </Card>
      <Card title="Reviews from freelancers" className="mt-6"><ReviewList reviews={c.reviews} /></Card>
    </div>
  );
}
