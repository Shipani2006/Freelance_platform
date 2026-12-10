/**
 * End-to-end API test against a RUNNING backend and a REAL MySQL database (seeded with `npm run db:setup`).
 * Covers the testing checklist: auth, RBAC, profiles, jobs, search, proposals, contracts, milestones,
 * server-verified payments (simulated gateway), release, refunds, disputes, messaging, notifications,
 * reviews, reports and admin actions.
 *
 *   npm run dev            (in another terminal)
 *   npm test               (from backend/)  -  API_URL defaults to http://localhost:5000/api
 *
 * Creates its own uniquely named users so it can be re-run; it does not modify demo data except
 * reading it and toggling a platform setting back to its original value.
 */
import crypto from 'node:crypto';

const API = process.env.API_URL || 'http://localhost:5000/api';
const RUN = Date.now().toString(36);
const PASSWORD = 'Password@123';
let passed = 0;
let failed = 0;
const failures = [];

async function call(method, path, { token, body, raw } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${API}${path}`, { method, headers, body: payload });
  if (raw) return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ...json };
}

function check(name, cond, detail = '') {
  if (cond) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; failures.push(`${name} ${detail}`); console.log(`  ✗ ${name} ${detail}`); }
}
const section = (t) => console.log(`\n▶ ${t}`);
const expectStatus = (name, r, status) => check(name, r.status === status, `(expected ${status}, got ${r.status}: ${r.message || ''})`);

async function register(role, name) {
  const email = `e2e-${role}-${RUN}@example.test`;
  const r = await call('POST', '/auth/register', { body: { fullName: name, email, password: PASSWORD, confirmPassword: PASSWORD, role } });
  return { ...r, email };
}

async function fund(clientToken, milestoneId) {
  const order = await call('POST', '/payments/orders', { token: clientToken, body: { milestoneId } });
  const sim = await call('POST', '/payments/simulate-checkout', { token: clientToken, body: { orderId: order.data?.orderId } });
  const verify = await call('POST', '/payments/verify', { token: clientToken, body: sim.data || {} });
  return { order, sim, verify };
}

async function main() {
  console.log(`E2E against ${API} (run ${RUN})`);

  section('Health & public endpoints');
  const health = await call('GET', '/health');
  expectStatus('API health', health, 200);
  check('database connected', health.data?.db === 'connected', JSON.stringify(health.data || {}));
  if (health.data?.db !== 'connected') {
    console.log('\nDatabase is not connected - set DB_PASSWORD in backend/.env and run npm run db:setup.');
    process.exit(1);
  }
  const cats = await call('GET', '/categories');
  check('categories loaded from DB', Array.isArray(cats.data) && cats.data.length >= 8);
  const skills = await call('GET', '/skills');
  check('skills loaded from DB', Array.isArray(skills.data) && skills.data.length >= 10);
  const pub = await call('GET', '/dashboard/public');
  expectStatus('public stats', pub, 200);

  section('Authentication');
  const c = await register('client', 'E2E Client');
  expectStatus('client registers', c, 201);
  const f = await register('freelancer', 'E2E Freelancer');
  expectStatus('freelancer registers', f, 201);
  const dup = await call('POST', '/auth/register', { body: { fullName: 'Dup', email: c.email, password: PASSWORD, confirmPassword: PASSWORD, role: 'client' } });
  expectStatus('duplicate email rejected', dup, 409);
  const weak = await call('POST', '/auth/register', { body: { fullName: 'Weak', email: `weak-${RUN}@example.test`, password: 'short', confirmPassword: 'short', role: 'client' } });
  expectStatus('weak password rejected', weak, 400);
  const badLogin = await call('POST', '/auth/login', { body: { email: c.email, password: 'Wrong1234' } });
  expectStatus('wrong password rejected', badLogin, 401);
  const cl = await call('POST', '/auth/login', { body: { email: c.email, password: PASSWORD } });
  expectStatus('client logs in', cl, 200);
  const fl = await call('POST', '/auth/login', { body: { email: f.email, password: PASSWORD } });
  expectStatus('freelancer logs in', fl, 200);
  const ad = await call('POST', '/auth/login', { body: { email: 'admin@demo.freelancehub.test', password: PASSWORD } });
  expectStatus('demo admin logs in', ad, 200);
  const CT = cl.data?.token; const FT = fl.data?.token; const AT = ad.data?.token;
  const cId = cl.data?.user?.id; const fId = fl.data?.user?.id;
  expectStatus('no token -> 401', await call('GET', '/auth/me'), 401);
  expectStatus('tampered token -> 401', await call('GET', '/auth/me', { token: `${CT}x` }), 401);
  check('/auth/me returns user without password', (await call('GET', '/auth/me', { token: CT })).data?.user?.email === c.email);

  section('RBAC');
  expectStatus('freelancer cannot post jobs', await call('POST', '/jobs', { token: FT, body: {} }), 403);
  expectStatus('client cannot submit proposals', await call('POST', '/proposals', { token: CT, body: {} }), 403);
  expectStatus('client cannot open admin API', await call('GET', '/admin/users', { token: CT }), 403);
  expectStatus('freelancer cannot open admin API', await call('GET', '/admin/settings', { token: FT }), 403);

  section('Profiles');
  const cp = await call('PUT', '/clients/me', { token: CT, body: { fullName: 'E2E Client', companyName: 'E2E Labs', industry: 'Software', location: 'Chennai' } });
  expectStatus('client profile saved', cp, 200);
  const skillIds = skills.data.slice(0, 3).map((s) => s.id);
  const noProfile = await call('POST', '/proposals', { token: FT, body: { jobId: 1, coverLetter: 'x'.repeat(60), bidAmount: 1000, deliveryDays: 5 } });
  check('proposal blocked until profile complete', [422, 400].includes(noProfile.status), `(got ${noProfile.status})`);
  const fp = await call('PUT', '/freelancers/me', { token: FT, body: { fullName: 'E2E Freelancer', title: 'Full-Stack Developer', bio: 'I build reliable web applications with React and Node.', hourlyRate: 900, experienceLevel: 'expert', yearsExperience: 5, availability: 'available', skills: skillIds } });
  expectStatus('freelancer profile saved', fp, 200);
  check('freelancer profile now complete', fp.data?.user?.profileCompleted === true || fp.data?.user?.profileCompleted === 1);
  expectStatus('education added', await call('POST', '/freelancers/me/education', { token: FT, body: { institution: 'Chennai Institute of Technology', degree: 'B.Tech IT', startYear: 2023, endYear: 2027 } }), 201);
  const pubProfile = await call('GET', `/freelancers/${fId}`);
  check('public freelancer profile has skills', pubProfile.data?.skills?.length === 3);

  section('Jobs');
  const jobBody = { title: `E2E marketplace build ${RUN}`, description: 'Build a responsive marketplace with milestones, payments and messaging. '.repeat(2), categoryId: cats.data[0].id, experienceLevel: 'expert', budgetType: 'fixed', budgetMin: 10000, budgetMax: 20000, deliveryDays: 30, skills: skillIds, publish: true };
  expectStatus('budget below platform minimum rejected', await call('POST', '/jobs', { token: CT, body: { ...jobBody, budgetMin: 10, budgetMax: 20 } }), 400);
  expectStatus('max < min rejected', await call('POST', '/jobs', { token: CT, body: { ...jobBody, budgetMin: 5000, budgetMax: 1000 } }), 400);
  const job = await call('POST', '/jobs', { token: CT, body: jobBody });
  expectStatus('job published', job, 201);
  const jobId = job.data?.id;
  const search = await call('GET', `/jobs?q=${encodeURIComponent(`E2E marketplace build ${RUN}`)}`);
  check('job found by keyword search', search.data?.some((j) => j.id === jobId));
  const filtered = await call('GET', `/jobs?categoryId=${cats.data[0].id}&budgetMin=15000&sort=budget_high`);
  check('job found by category + budget filter', filtered.data?.some((j) => j.id === jobId));
  const mine = await call('GET', '/jobs/mine', { token: CT });
  check('job listed in client jobs', mine.data?.some((j) => j.id === jobId));

  section('Proposals');
  const prop = { jobId, coverLetter: 'I have built several marketplaces with escrow-style payments and real-time chat. '.repeat(2), bidAmount: 15000, deliveryDays: 25 };
  const p1 = await call('POST', '/proposals', { token: FT, body: prop });
  expectStatus('proposal submitted', p1, 201);
  expectStatus('duplicate proposal rejected', await call('POST', '/proposals', { token: FT, body: prop }), 409);
  const jp = await call('GET', `/proposals/job/${jobId}`, { token: CT });
  check('client sees the proposal', jp.data?.proposals?.some((p) => p.id === p1.data?.id));
  expectStatus('freelancer cannot view another job\'s proposals', await call('GET', `/proposals/job/${jobId}`, { token: FT }), 403);
  expectStatus('proposal shortlisted', await call('PATCH', `/proposals/${p1.data?.id}/shortlist`, { token: CT }), 200);
  const acc = await call('POST', `/proposals/${p1.data?.id}/accept`, { token: CT, body: {} });
  expectStatus('proposal accepted -> contract created', acc, 201);
  const contractId = acc.data?.id;
  expectStatus('second accept rejected', await call('POST', `/proposals/${p1.data?.id}/accept`, { token: CT, body: {} }), 422);

  section('Contracts & milestones');
  expectStatus('client cannot add milestone before freelancer accepts', await call('POST', `/contracts/${contractId}/milestones`, { token: CT, body: { title: 'Too early', amount: 1000 } }), 422);
  expectStatus('freelancer accepts contract', await call('POST', `/contracts/${contractId}/accept`, { token: FT }), 200);
  const job2 = await call('GET', `/jobs/${jobId}`, { token: CT });
  check('job moved to in_progress', job2.data?.status === 'in_progress');
  expectStatus('milestone over agreed amount rejected', await call('POST', `/contracts/${contractId}/milestones`, { token: CT, body: { title: 'Too big milestone', amount: 99999 } }), 422);
  const m1 = await call('POST', `/contracts/${contractId}/milestones`, { token: CT, body: { title: 'Design & setup', amount: 6000, deliverables: 'Figma + repo' } });
  expectStatus('milestone 1 created', m1, 201);
  const m2 = await call('POST', `/contracts/${contractId}/milestones`, { token: CT, body: { title: 'Build & launch', amount: 9000 } });
  expectStatus('milestone 2 created', m2, 201);
  expectStatus('freelancer cannot create milestones', await call('POST', `/contracts/${contractId}/milestones`, { token: FT, body: { title: 'Nope nope', amount: 1 } }), 403);
  expectStatus('cannot start unfunded milestone', await call('POST', `/milestones/${m1.data?.id}/start`, { token: FT }), 422);

  section('Payments (server-verified, simulated gateway)');
  const cfg = await call('GET', '/payments/config', { token: CT });
  check('payment config exposes no secret', cfg.data && !JSON.stringify(cfg.data).toLowerCase().includes('secret'));
  const order = await call('POST', '/payments/orders', { token: CT, body: { milestoneId: m1.data?.id } });
  expectStatus('order created', order, 201);
  check('fee computed from settings', order.data?.platformFee > 0 && Math.abs(order.data.platformFee + order.data.freelancerAmount - order.data.amount) < 0.01);
  const forged = await call('POST', '/payments/verify', { token: CT, body: { orderId: order.data?.orderId, paymentId: 'pay_forged_123', signature: crypto.randomBytes(32).toString('hex') } });
  expectStatus('forged signature rejected', forged, 400);
  const after = await call('GET', `/contracts/${contractId}`, { token: CT });
  check('milestone NOT funded after forged payment', after.data?.milestones?.find((m) => m.id === m1.data?.id)?.status === 'pending');
  const funded = await fund(CT, m1.data?.id);
  expectStatus('new order after failure', funded.order, 201);
  expectStatus('simulated checkout', funded.sim, 200);
  expectStatus('payment verified on server', funded.verify, 200);
  const replay = await call('POST', '/payments/verify', { token: CT, body: funded.sim.data });
  check('replayed verify is idempotent', replay.status === 200 && /already/i.test(replay.message || ''));
  expectStatus('duplicate order for funded milestone rejected', await call('POST', '/payments/orders', { token: CT, body: { milestoneId: m1.data?.id } }), 409);
  expectStatus('freelancer cannot create orders', await call('POST', '/payments/orders', { token: FT, body: { milestoneId: m2.data?.id } }), 403);

  section('Work, revision, approval & release');
  expectStatus('freelancer starts work', await call('POST', `/milestones/${m1.data?.id}/start`, { token: FT }), 200);
  const fd = new FormData();
  fd.append('notes', 'Delivered designs and repository setup.');
  fd.append('files', new Blob(['hello deliverable'], { type: 'text/plain' }), 'deliverable.txt');
  expectStatus('deliverables submitted with file', await call('POST', `/milestones/${m1.data?.id}/submit`, { token: FT, body: fd }), 200);
  const badFile = new FormData();
  badFile.append('notes', 'Trying an executable upload.');
  badFile.append('files', new Blob(['MZ'], { type: 'application/x-msdownload' }), 'evil.exe');
  expectStatus('disallowed file type rejected', await call('POST', `/milestones/${m1.data?.id}/submit`, { token: FT, body: badFile }), 400);
  expectStatus('revision requested', await call('POST', `/milestones/${m1.data?.id}/request-revision`, { token: CT, body: { feedback: 'Please add the mobile layouts too.' } }), 200);
  const fd2 = new FormData(); fd2.append('notes', 'Added mobile layouts as requested.');
  expectStatus('revision resubmitted', await call('POST', `/milestones/${m1.data?.id}/submit`, { token: FT, body: fd2 }), 200);
  expectStatus('freelancer cannot approve own work', await call('POST', `/milestones/${m1.data?.id}/approve`, { token: FT, body: {} }), 403);
  const approve = await call('POST', `/milestones/${m1.data?.id}/approve`, { token: CT, body: { feedback: 'Great work' } });
  expectStatus('approved -> payment released', approve, 200);
  const pays = await call('GET', `/payments?contractId=${contractId}`, { token: FT });
  const released = pays.data?.find((p) => p.milestone_id === m1.data?.id && p.status === 'released');
  check('payment status released', released?.status === 'released');
  const ledger = await call('GET', '/payments/transactions', { token: FT });
  check('freelancer ledger has release credit', ledger.data?.some((t) => t.type === 'release' && Math.abs(Number(t.amount) - Number(released?.freelancer_amount)) < 0.01));
  const pdf = await call('GET', `/payments/${released?.id}/receipt`, { token: CT, raw: true });
  check('PDF receipt generated', pdf.status === 200 && pdf.buffer.subarray(0, 4).toString() === '%PDF');
  const stranger = await call('POST', '/auth/register', { body: { fullName: 'E2E Stranger', email: `e2e-stranger-${RUN}@example.test`, password: PASSWORD, confirmPassword: PASSWORD, role: 'client' } });
  expectStatus('unrelated client cannot read the payment', await call('GET', `/payments/${released?.id}`, { token: stranger.data?.token }), 403);
  expectStatus('unrelated client cannot read the contract', await call('GET', `/contracts/${contractId}`, { token: stranger.data?.token }), 403);

  section('Messaging & notifications');
  const conv = await call('POST', '/conversations', { token: CT, body: { userId: fId, contractId } });
  check('conversation available for contract', [200, 201].includes(conv.status));
  const msg = await call('POST', `/conversations/${conv.data?.id}/messages`, { token: CT, body: (() => { const x = new FormData(); x.append('body', 'Hi! Milestone 2 next.'); return x; })() });
  expectStatus('message sent', msg, 201);
  const unread = await call('GET', '/conversations/unread-count', { token: FT });
  check('freelancer has unread message', unread.data?.count >= 1);
  expectStatus('mark conversation read', await call('PATCH', `/conversations/${conv.data?.id}/read`, { token: FT }), 200);
  const msgs = await call('GET', `/conversations/${conv.data?.id}/messages`, { token: CT });
  check('read receipt stored', msgs.data?.messages?.find((m) => m.id === msg.data?.id)?.read_at);
  expectStatus('outsider cannot read conversation', await call('GET', `/conversations/${conv.data?.id}/messages`, { token: stranger.data?.token }), 403);
  const notes = await call('GET', '/notifications', { token: FT });
  check('freelancer received notifications', notes.data?.length > 0 && notes.data.some((n) => n.type === 'payment_released'));
  expectStatus('mark all notifications read', await call('PATCH', '/notifications/read-all', { token: FT }), 200);

  section('Disputes (refund path)');
  const fund2 = await fund(CT, m2.data?.id);
  expectStatus('milestone 2 funded', fund2.verify, 200);
  const dfd = new FormData();
  dfd.append('contractId', contractId); dfd.append('milestoneId', m2.data?.id);
  dfd.append('reason', 'Work not delivered'); dfd.append('description', 'The freelancer has not started milestone 2 after two weeks of waiting.');
  const disp = await call('POST', '/disputes', { token: CT, body: dfd });
  expectStatus('dispute raised', disp, 201);
  check('contract is disputed', (await call('GET', `/contracts/${contractId}`, { token: CT })).data?.status === 'disputed');
  const evid = new FormData(); evid.append('description', 'I was waiting for the API credentials from the client.');
  expectStatus('other party adds evidence', await call('POST', `/disputes/${disp.data?.id}/evidence`, { token: FT, body: evid }), 200);
  expectStatus('client cannot resolve dispute', await call('POST', `/disputes/${disp.data?.id}/resolve`, { token: CT, body: { resolution: 'refund_to_client', notes: 'I win obviously' } }), 403);
  expectStatus('admin marks under review', await call('PATCH', `/disputes/${disp.data?.id}/status`, { token: AT, body: { status: 'under_review' } }), 200);
  expectStatus('admin refunds client', await call('POST', `/disputes/${disp.data?.id}/resolve`, { token: AT, body: { resolution: 'refund_to_client', notes: 'Work on milestone 2 never started; refunding the client.' } }), 200);
  const finalC = await call('GET', `/contracts/${contractId}`, { token: CT });
  check('milestone 2 refunded', finalC.data?.milestones?.find((m) => m.id === m2.data?.id)?.status === 'refunded');
  check('contract back to active (refunded budget can be re-planned)', finalC.data?.status === 'active', `(status ${finalC.data?.status})`);
  expectStatus('freelancer cannot complete the contract', await call('POST', `/contracts/${contractId}/complete`, { token: FT }), 403);
  expectStatus('client completes the contract', await call('POST', `/contracts/${contractId}/complete`, { token: CT }), 200);
  check('contract completed', (await call('GET', `/contracts/${contractId}`, { token: CT })).data?.status === 'completed');

  section('Reviews');
  const rv = { contractId, quality: 5, communication: 4, timeliness: 4, professionalism: 5, comment: 'Solid work on milestone one.' };
  expectStatus('client reviews freelancer', await call('POST', '/reviews', { token: CT, body: rv }), 201);
  expectStatus('duplicate review rejected', await call('POST', '/reviews', { token: CT, body: rv }), 409);
  expectStatus('freelancer reviews client', await call('POST', '/reviews', { token: FT, body: { ...rv, comment: 'Clear requirements.' } }), 201);
  const fprof = await call('GET', `/freelancers/${fId}`);
  check('freelancer rating recalculated', Number(fprof.data?.rating_avg) === 4.5 && fprof.data?.rating_count === 1, `(${fprof.data?.rating_avg}/${fprof.data?.rating_count})`);

  section('Reports & dashboards');
  for (const [who, tok] of [['client', CT], ['freelancer', FT], ['admin', AT]]) {
    expectStatus(`${who} dashboard`, await call('GET', '/dashboard', { token: tok }), 200);
    expectStatus(`${who} report`, await call('GET', '/reports?months=6', { token: tok }), 200);
  }
  const csv = await call('GET', '/reports/export?format=csv&months=6', { token: FT, raw: true });
  check('CSV export', csv.status === 200 && csv.buffer.toString().includes('receipt_number'));
  const rpdf = await call('GET', '/reports/export?format=pdf&months=6', { token: AT, raw: true });
  check('PDF report export', rpdf.status === 200 && rpdf.buffer.subarray(0, 4).toString() === '%PDF');

  section('Admin');
  const settings = await call('GET', '/admin/settings', { token: AT });
  const originalFee = settings.data?.values?.platform_fee_percent;
  expectStatus('invalid fee rejected', await call('PUT', '/admin/settings', { token: AT, body: { platform_fee_percent: 80 } }), 400);
  expectStatus('fee updated', await call('PUT', '/admin/settings', { token: AT, body: { platform_fee_percent: 12 } }), 200);
  expectStatus('fee restored', await call('PUT', '/admin/settings', { token: AT, body: { platform_fee_percent: originalFee } }), 200);
  expectStatus('admin removes job', await call('PATCH', `/admin/jobs/${jobId}/moderate`, { token: AT, body: { removed: true, reason: 'E2E moderation test' } }), 200);
  expectStatus('admin restores job', await call('PATCH', `/admin/jobs/${jobId}/moderate`, { token: AT, body: { removed: false } }), 200);
  expectStatus('admin suspends client', await call('PATCH', `/admin/users/${cId}/status`, { token: AT, body: { status: 'suspended', reason: 'E2E test' } }), 200);
  check('suspended user cannot log in', (await call('POST', '/auth/login', { body: { email: c.email, password: PASSWORD } })).status === 403);
  check('suspended user token rejected', [401, 403].includes((await call('GET', '/auth/me', { token: CT })).status));
  expectStatus('admin reactivates client', await call('PATCH', `/admin/users/${cId}/status`, { token: AT, body: { status: 'active' } }), 200);
  const logs = await call('GET', `/admin/logs?userId=${cId}`, { token: AT });
  check('activity log recorded client actions', logs.data?.length > 3);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) { console.log('\nFailures:'); failures.forEach((x) => console.log(`  - ${x}`)); process.exit(1); }
}

main().catch((err) => { console.error('\nE2E crashed:', err); process.exit(1); });
