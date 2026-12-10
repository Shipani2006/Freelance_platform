import { useState } from 'react';
import toast from 'react-hot-toast';
import { Mail, MapPin, Send } from 'lucide-react';
import { catalogService } from '../../services/catalogService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';

const EMPTY = { name: '', email: '', subject: '', message: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email';
    if (form.subject.trim().length < 3) errs.subject = 'Enter a subject';
    if (form.message.trim().length < 10) errs.message = 'Message must be at least 10 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await catalogService.contact(form);
      toast.success('Thanks! Your message has been sent.');
      setForm(EMPTY);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-page grid max-w-5xl gap-8 py-14 lg:grid-cols-[1fr_320px]">
      <Card title="Contact us">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={form.name} onChange={set('name')} error={errors.name} required />
            <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} required />
          </div>
          <Input label="Subject" value={form.subject} onChange={set('subject')} error={errors.subject} required />
          <Textarea label="Message" rows={6} value={form.message} onChange={set('message')} error={errors.message} required />
          <Button type="submit" icon={Send} loading={loading}>Send message</Button>
        </form>
      </Card>
      <div className="space-y-4">
        <div className="card p-5"><Mail className="h-5 w-5 text-accent-600" /><p className="mt-2 font-semibold">Support</p><p className="text-sm text-slate-500">We reply within one business day.</p></div>
        <div className="card p-5"><MapPin className="h-5 w-5 text-accent-600" /><p className="mt-2 font-semibold">Department of IT</p><p className="text-sm text-slate-500">Chennai Institute of Technology, Chennai 600069</p></div>
      </div>
    </div>
  );
}
