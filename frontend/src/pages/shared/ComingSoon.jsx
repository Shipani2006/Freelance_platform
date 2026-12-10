import { Construction } from 'lucide-react';
import EmptyState from '../../components/ui/EmptyState.jsx';

/** Temporary placeholder for modules built in later phases (contracts, payments, messages...). */
export default function ComingSoon({ title }) {
  return <div className="card"><EmptyState icon={Construction} title={title} message="This module is implemented in a later development phase." /></div>;
}
