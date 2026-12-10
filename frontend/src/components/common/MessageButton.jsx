import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MessageSquare } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { messageService } from '../../services/messageService.js';
import { errorMessage } from '../../services/api.js';

/** Opens (or creates) a conversation with another user, optionally linked to a job/contract. */
export default function MessageButton({ userId, jobId, contractId, label = 'Message', variant = 'secondary', size = 'md' }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const open = async () => {
    setLoading(true);
    try {
      const conv = await messageService.start({ userId, jobId, contractId });
      navigate(`/messages?c=${conv.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };
  return <Button variant={variant} size={size} icon={MessageSquare} loading={loading} onClick={open}>{label}</Button>;
}
