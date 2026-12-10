import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CreditCard, FlaskConical, ShieldCheck, XCircle } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Spinner from '../ui/Spinner.jsx';
import { paymentService } from '../../services/contractService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { money } from '../../utils/format.js';

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * Funding flow: create order on the server -> checkout (Razorpay test mode or the labelled simulator)
 * -> send the signed result back to the server for verification. Only the server marks a payment successful.
 */
export default function FundMilestoneModal({ milestone, onClose, onFunded }) {
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [step, setStep] = useState('loading'); // loading | ready | paying | verifying | error
  const [error, setError] = useState('');

  useEffect(() => {
    paymentService.createOrder(milestone.id)
      .then((o) => { setOrder(o); setStep('ready'); })
      .catch((err) => { setError(errorMessage(err)); setStep('error'); });
  }, [milestone.id]);

  const verify = async (result) => {
    setStep('verifying');
    try {
      await paymentService.verify(result);
      toast.success('Payment verified. Funds are held until you approve the work.');
      onFunded();
    } catch (err) {
      setError(errorMessage(err));
      setStep('error');
    }
  };

  const payRazorpay = async () => {
    setStep('paying');
    if (!(await loadRazorpay())) { setError('Could not load Razorpay Checkout. Check your connection.'); setStep('error'); return; }
    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: order.amountSubunits,
      currency: order.currency,
      order_id: order.orderId,
      name: 'FreelanceHub',
      description: order.description,
      prefill: { name: user.fullName, email: user.email },
      theme: { color: '#16a34a' },
      handler: (r) => verify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => setStep((s) => (s === 'paying' ? 'ready' : s)) },
    });
    rzp.on('payment.failed', (r) => {
      paymentService.reportFailure(order.orderId, r.error?.description).catch(() => {});
      setError(r.error?.description || 'Payment failed');
      setStep('error');
    });
    rzp.open();
  };

  const paySimulated = async (outcome) => {
    setStep('paying');
    try {
      const result = await paymentService.simulate(order.orderId, outcome);
      await verify(result);
    } catch (err) {
      setError(errorMessage(err));
      setStep('error');
    }
  };

  return (
    <Modal open onClose={step === 'verifying' ? () => {} : onClose} title="Fund milestone">
      {step === 'loading' && <div className="flex justify-center py-10"><Spinner /></div>}
      {step === 'error' && (
        <div className="space-y-4 text-center">
          <XCircle className="mx-auto h-12 w-12 text-red-500" />
          <p className="font-semibold">Payment not completed</p>
          <p className="text-sm text-slate-600">{error}</p>
          <p className="text-xs text-slate-500">No funds were marked as held. You can try again.</p>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      )}
      {['ready', 'paying', 'verifying'].includes(step) && order && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <p className="font-semibold">{milestone.title}</p>
            <dl className="mt-3 space-y-1.5">
              <div className="flex justify-between"><dt className="text-slate-500">Milestone amount</dt><dd className="font-semibold">{money(order.amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Platform fee (deducted on release)</dt><dd>{money(order.platformFee)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Freelancer receives on approval</dt><dd>{money(order.freelancerAmount)}</dd></div>
              <div className="flex justify-between text-xs text-slate-400"><dt>Receipt</dt><dd>{order.receiptNumber}</dd></div>
            </dl>
          </div>
          <p className="flex gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4 shrink-0 text-accent-600" />Funds are held in the platform's escrow-style ledger and released only when you approve the delivered work. This is not a regulated escrow service.</p>
          {step === 'verifying' ? (
            <div className="flex items-center justify-center gap-2 py-3 text-sm text-slate-600"><Spinner className="h-4 w-4" />Verifying payment with the server…</div>
          ) : order.mode === 'razorpay' ? (
            <Button variant="accent" size="lg" className="w-full" icon={CreditCard} loading={step === 'paying'} onClick={payRazorpay}>Pay {money(order.amount)} with Razorpay (test mode)</Button>
          ) : (
            <div className="space-y-2 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800"><FlaskConical className="h-4 w-4" />Simulated test gateway</p>
              <p className="text-xs text-amber-700">Razorpay keys are not configured, so a built-in test gateway is used. No real money moves; the server still verifies a signed result before holding funds.</p>
              <div className="flex gap-2 pt-1">
                <Button variant="accent" className="flex-1" loading={step === 'paying'} onClick={() => paySimulated('success')}>Simulate successful payment</Button>
                <Button variant="secondary" disabled={step === 'paying'} onClick={() => paySimulated('fail')}>Simulate failure</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
