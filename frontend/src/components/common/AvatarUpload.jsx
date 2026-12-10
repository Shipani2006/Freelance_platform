import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import { profileService } from '../../services/profileService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AvatarUpload({ user }) {
  const { setUser } = useAuth();
  const ref = useRef(null);
  const [loading, setLoading] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5 MB');
    setLoading(true);
    try {
      const { avatarUrl } = await profileService.uploadAvatar(file);
      setUser((u) => ({ ...u, avatarUrl }));
      toast.success('Profile picture updated');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center text-center">
      <Avatar src={user.avatarUrl} name={user.fullName} size="xl" />
      <p className="mt-3 font-semibold">{user.fullName}</p>
      <p className="text-xs text-slate-500">{user.email}</p>
      <Button variant="secondary" size="sm" className="mt-4" icon={Camera} loading={loading} onClick={() => ref.current?.click()}>Change photo</Button>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={pick} />
      <p className="mt-2 text-xs text-slate-400">JPG, PNG, WEBP or GIF · max 5 MB</p>
    </div>
  );
}
