/**
 * Deterministic DEMO data generator for FreelanceHub.
 *
 *   node scripts/demoData.js          -> writes database/demo_data.sql (also done by `npm run db:setup`)
 *
 * - Fixed pseudo-random seed: the output is identical on every run.
 * - Every timestamp is written relative to the moment the SQL is loaded (@now = NOW(), @today = CURDATE()),
 *   so the data always looks fresh: "submitted 7 hours ago", monthly charts covering the last 12 months, ...
 * - Money follows backend/services/escrowService.js exactly: one payment per funded milestone, fee = 10 %
 *   (platform_fee_percent in database/seed.sql), ledger rows deposit + escrow_hold when funded,
 *   release + platform_fee when approved, refund (+ refunds row) when refunded. Failed / pending checkout
 *   attempts write no ledger rows.
 * - Denormalised counters (jobs.proposals_count, *_profiles.rating_avg/rating_count,
 *   freelancer_profiles.completed_projects) are computed the same way the app recomputes them.
 *
 * Every demo user has users.is_demo = 1 and an @demo.freelancehub.test e-mail; password Password@123.
 * Remove all demo data with:  DELETE FROM users WHERE is_demo = 1;  (most rows cascade)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2';

const PASSWORD_HASH = '$2a$10$IJTAmmif/NSSqRmr4OeEG.xLLLgKkJTMvsjtvc0vxdAeimbf/C5Tu'; // Password@123
const FEE_PCT = 10; // must match platform_fee_percent in database/seed.sql
const H = 60;
const D = 1440;
const EMAIL_DOMAIN = 'demo.freelancehub.test';
const UNREAD_WINDOW = 30 * H; // messages newer than this stay unread
const ADMIN_ID = 1;

// ------------------------------------------------------------------ deterministic random
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rnd = mulberry32(20261210);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const usedHex = new Set();
function hex(n, lower = false) {
  for (;;) {
    let s = '';
    for (let i = 0; i < n; i += 1) s += '0123456789ABCDEF'[Math.floor(rnd() * 16)];
    if (lower) s = s.toLowerCase();
    if (!usedHex.has(s)) { usedHex.add(s); return s; }
  }
}
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
const first = (name) => name.split(' ')[0];

// ------------------------------------------------------------------ SQL value helpers
class Raw { constructor(s) { this.s = s; } }
/** Timestamp `ago` minutes before load time (negative = in the future). */
const at = (ago) => {
  const m = Math.round(ago);
  return new Raw(m >= 0 ? `@now - INTERVAL ${m} MINUTE` : `@now + INTERVAL ${-m} MINUTE`);
};
const dateAt = (ago) => new Raw(`DATE(${at(ago).s})`);
const ref = (prefix, ago) => new Raw(`CONCAT('${prefix}-', DATE_FORMAT(${at(ago).s}, '%Y%m%d'), '-${hex(8)}')`);
const sqlVal = (v) => {
  if (v === undefined) return 'DEFAULT';
  if (v === null) return 'NULL';
  if (v instanceof Raw) return v.s;
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'object') return mysql.escape(JSON.stringify(v));
  return mysql.escape(String(v));
};
/** Pick a time strictly after `ago` (by ~delta minutes) that is still in the past. */
const later = (ago, delta) => Math.max(ago - delta, ago * 0.3);

// ------------------------------------------------------------------ table buffers
const TABLE_ORDER = [
  'users', 'client_profiles', 'freelancer_profiles', 'freelancer_skills', 'portfolio_projects', 'education', 'certifications',
  'user_verifications', 'jobs', 'job_skills', 'proposals', 'contracts', 'milestones', 'milestone_submissions', 'payments',
  'transactions', 'disputes', 'refunds', 'dispute_evidence', 'reviews', 'conversations', 'conversation_participants',
  'messages', 'notifications', 'activity_logs',
];
let T;
const add = (table, row) => { T[table].push(row); return row; };

// ------------------------------------------------------------------ reference data (ids match database/seed.sql)
const SKILL = {
  React: 1, 'Node.js': 2, MySQL: 3, 'HTML/CSS': 4, JavaScript: 5, PHP: 6, 'Express.js': 7, Flutter: 8, Android: 9, iOS: 10,
  'React Native': 11, 'UI/UX Design': 12, Figma: 13, 'Logo Design': 14, 'Graphic Design': 15, 'Content Writing': 16,
  'Technical Writing': 17, Copywriting: 18, Translation: 19, Python: 20, 'Machine Learning': 21, 'Data Analysis': 22,
  'Power BI': 23, SEO: 24, 'Social Media Marketing': 25, 'Google Ads': 26, 'Video Editing': 27, 'Motion Graphics': 28,
  AWS: 29, Docker: 30, Linux: 31, Cybersecurity: 32, TypeScript: 33, 'Next.js': 34, Laravel: 35, WordPress: 36, Django: 37,
  Kotlin: 38, Swift: 39, Firebase: 40, 'Adobe Illustrator': 41, 'Adobe Photoshop': 42, Illustration: 43, Proofreading: 44,
  'Blog Writing': 45, SQL: 46, Tableau: 47, 'Deep Learning': 48, 'Email Marketing': 49, 'Meta Ads': 50, 'Content Marketing': 51,
  'Adobe Premiere Pro': 52, 'After Effects': 53, Blender: 54, Kubernetes: 55, 'Microsoft Azure': 56, 'Network Administration': 57, 'CI/CD': 58,
};
const skillIds = (names) => names.map((n) => {
  if (!SKILL[n]) throw new Error(`Unknown skill ${n}`);
  return SKILL[n];
});

// ------------------------------------------------------------------ people
// join = desired "registered N days ago" (pulled earlier automatically if the user was active before that)
const CLIENTS = [
  { key: 'arjun', id: 2, name: 'Arjun Mehta', join: 362, company: 'ShopKart Retail', industry: 'E-commerce', location: 'Chennai, Tamil Nadu',
    desc: 'Chennai-based online store for handcrafted home decor, brass lamps and festive gift hampers, shipping across India. We hire freelancers for our web, app, design and content work.',
    website: 'https://shopkart.example', phone: '+91 98400 12002' },
  { key: 'priya', id: 3, name: 'Priya Nair', join: 365, company: 'PixelWorks Studio', industry: 'Software / SaaS', location: 'Bengaluru, Karnataka',
    desc: 'Product studio building TaskNest, a project management SaaS for small agencies. We work with specialist freelancers for design, docs and backend work.',
    website: 'https://pixelworks.example', phone: '+91 99000 12003' },
  { key: 'rahul', id: 4, name: 'Rahul Verma', join: 220, company: 'DataLeaf Analytics', industry: 'Consulting', location: 'Pune, Maharashtra',
    desc: 'Analytics consulting for retail and D2C brands: dashboards, forecasting and customer analytics.', website: 'https://dataleaf.example', phone: '+91 98220 12004' },
  { key: 'meera', id: 10, name: 'Meera Subramaniam', join: 300, company: 'Kaveri Organics', industry: 'Agriculture & FMCG', location: 'Coimbatore, Tamil Nadu',
    desc: 'Farmer-owned brand selling cold-pressed oils, millets and organic staples online and in 40 stores across Tamil Nadu.', website: 'https://kaveriorganics.example', phone: '+91 94430 12010' },
  { key: 'siddharth', id: 11, name: 'Siddharth Rao', join: 250, company: 'Finomic Technologies', industry: 'Fintech', location: 'Hyderabad, Telangana',
    desc: 'RBI-registered lending platform offering instant personal loans to salaried professionals. Security and reliability come first.', website: 'https://finomic.example', phone: '+91 90000 12011' },
  { key: 'kavya', id: 12, name: 'Kavya Reddy', join: 270, company: 'EduSpark Learning', industry: 'EdTech', location: 'Hyderabad, Telangana',
    desc: 'Bilingual online courses for school students preparing for board exams, with 25,000+ learners in Telangana and Andhra Pradesh.', website: 'https://eduspark.example', phone: '+91 91000 12012' },
  { key: 'aditya', id: 13, name: 'Aditya Kulkarni', join: 130, company: 'TravelTrail Holidays', industry: 'Travel & Hospitality', location: 'Mumbai, Maharashtra',
    desc: 'Curated domestic holiday packages - Kerala backwaters, Ladakh, Rajasthan forts - for families and small groups.', website: 'https://traveltrail.example', phone: '+91 98200 12013' },
  { key: 'fatima', id: 14, name: 'Fatima Sheikh', join: 190, company: 'CareBridge Clinics', industry: 'Healthcare', location: 'Chennai, Tamil Nadu',
    desc: 'Chain of 6 multi-speciality clinics in Chennai going digital: online appointments, patient app and secure records.', website: 'https://carebridge.example', phone: '+91 98410 12014' },
  { key: 'rohan', id: 15, name: 'Rohan Kapoor', join: 100, company: 'UrbanNest Realty', industry: 'Real Estate', location: 'Gurugram, Haryana',
    desc: 'Residential real estate brokerage in Delhi NCR focused on verified rental and resale listings.', website: 'https://urbannest.example', phone: '+91 98110 12015' },
  { key: 'lakshmi', id: 16, name: 'Lakshmi Venkatesh', join: 150, company: 'Thread & Loom', industry: 'Fashion & Apparel', location: 'Madurai, Tamil Nadu',
    desc: 'Handloom saree and cotton kurta boutique working directly with weavers from Madurai and Kanchipuram.', website: 'https://threadandloom.example', phone: '+91 94420 12016' },
  { key: 'nikhil', id: 17, name: 'Nikhil Joshi', join: 60, company: 'GreenGrid Energy', industry: 'Renewable Energy', location: 'Ahmedabad, Gujarat',
    desc: 'Rooftop solar installer for homes and small factories in Gujarat, with 1,200+ installations.', website: 'https://greengrid.example', phone: '+91 98250 12017' },
  { key: 'pooja', id: 18, name: 'Pooja Agarwal', join: 290, company: 'Spice Route Kitchens', industry: 'Food & Beverage', location: 'Kolkata, West Bengal',
    desc: 'Cloud kitchen brand serving Bengali and North Indian meals across Kolkata through our own app and aggregators.', website: 'https://spiceroute.example', phone: '+91 98300 12018' },
  { key: 'tarun', id: 44, name: 'Tarun Bhatia', join: 3, company: null, industry: null, location: 'New Delhi, Delhi', desc: null, website: null, phone: null,
    fresh: true },
  { key: 'vinod', id: 47, name: 'Vinod Malhotra', join: 26, company: 'QuickEarn Solutions', industry: 'Other', location: 'Mumbai, Maharashtra',
    desc: 'Work from home opportunities.', website: null, phone: null, suspended: { ago: 11 * D, reason: 'Posted misleading "earn from home" job requiring an upfront registration fee' } },
];

const FREELANCERS = [
  { key: 'divya', id: 5, name: 'Divya Krishnan', join: 355, city: 'Chennai, Tamil Nadu', cat: 1, title: 'Full-Stack MERN Developer', level: 'expert', years: 6, rate: 1200,
    avail: 'available', verified: true, q: 4.8,
    skills: ['React', 'Node.js', 'Express.js', 'MySQL', 'JavaScript', 'TypeScript', 'Next.js', 'HTML/CSS'],
    bio: 'Full-stack developer from Chennai building fast, accessible web apps with React, Node.js and MySQL. I care about clean code, clear communication and shipping on time - you get a demo link every week.',
    summary: '6 years building production web apps for startups and SMEs. Previously tech lead at a Chennai fintech startup, leading a team of 4. 30+ projects delivered, from e-commerce stores to clinic management systems.',
    portfolio: [['Grocery delivery web app', 'React + Node.js app with live order tracking, Razorpay payments and an admin panel for 3 stores.'],
      ['Clinic appointment system', 'Online booking, SMS reminders and doctor schedules for a 4-branch clinic chain.'],
      ['School fee management portal', 'Fee collection, receipts and reports for a CBSE school with 2,000 students.']],
    edu: [['Anna University', 'B.E.', 'Computer Science and Engineering', 2014, 2018]],
    certs: [['AWS Certified Developer - Associate', 'Amazon Web Services', '2023-04-10'], ['Meta Front-End Developer Professional Certificate', 'Meta / Coursera', '2022-09-12']] },
  { key: 'karthik', id: 6, name: 'Karthik Raj', join: 330, city: 'Coimbatore, Tamil Nadu', cat: 1, title: 'Backend & Database Engineer', level: 'intermediate', years: 4, rate: 800,
    avail: 'busy', verified: true, q: 4.6,
    skills: ['Node.js', 'Express.js', 'MySQL', 'PHP', 'AWS', 'Docker', 'Linux'],
    bio: 'Backend engineer who loves well-designed schemas and boring, reliable APIs. Node.js, MySQL tuning and Docker deployments on AWS.',
    summary: 'Designed REST APIs and MySQL schemas for logistics and ed-tech products handling 1M+ requests a day. Comfortable owning deployment and monitoring.',
    portfolio: [['Fleet tracking API', 'Node.js + MySQL API ingesting GPS pings from 800 trucks with sub-second queries.'],
      ['Exam result processing service', 'Batch processing of 50,000 results with PDF mark sheets for an ed-tech client.']],
    edu: [['PSG College of Technology', 'B.Tech', 'Information Technology', 2016, 2020]],
    certs: [['Oracle Certified Professional, MySQL 8.0 Database Developer', 'Oracle', '2022-06-18']] },
  { key: 'sneha', id: 7, name: 'Sneha Iyer', join: 320, city: 'Bengaluru, Karnataka', cat: 3, title: 'UI/UX & Brand Designer', level: 'expert', years: 5, rate: 1000,
    avail: 'busy', verified: true, q: 4.9,
    skills: ['UI/UX Design', 'Figma', 'Logo Design', 'Graphic Design', 'Adobe Illustrator'],
    bio: 'I design clean interfaces and memorable brands for SaaS and consumer apps. Research-led, Figma-native and obsessed with design systems.',
    summary: 'Designed products for 20+ SaaS companies, including two that raised Series A. Figma community contributor with 3 popular UI kits.',
    portfolio: [['Fintech mobile banking UI', 'Complete design system and 60+ screens in Figma for a neo-bank.'],
      ['Admin dashboard UI kit', 'Open Figma kit with 120 components, light and dark mode.'],
      ['Ayurveda brand identity', 'Logo, packaging and website design for a D2C wellness brand.']],
    edu: [['National Institute of Design', 'B.Des', 'Communication Design', 2015, 2019]],
    certs: [['Google UX Design Professional Certificate', 'Google', '2022-08-15']] },
  { key: 'vikram', id: 8, name: 'Vikram Singh', join: 300, city: 'New Delhi, Delhi', cat: 2, title: 'Flutter Mobile Developer', level: 'intermediate', years: 3, rate: 750,
    avail: 'busy', verified: true, q: 4.5,
    skills: ['Flutter', 'Android', 'React Native', 'Firebase'],
    bio: 'Cross-platform apps with beautiful UI and smooth animations. One Flutter codebase, published to both stores.',
    summary: 'Published 8 apps on Play Store and App Store, including a food delivery app with 50k+ downloads.',
    portfolio: [['Fitness tracker app', 'Flutter app with charts, reminders and wearable sync.'], ['Food delivery customer app', 'Restaurant listing, cart, Razorpay and live order status.']],
    edu: [['Guru Gobind Singh Indraprastha University', 'B.Tech', 'Computer Science', 2018, 2022]],
    certs: [['Google Associate Android Developer', 'Google', '2023-02-01']] },
  { key: 'ananya', id: 9, name: 'Ananya Das', join: 130, city: 'Kolkata, West Bengal', cat: 5, title: 'Data Analyst & Python Developer', level: 'entry', years: 1, rate: 450,
    avail: 'available', verified: false, q: 4.4,
    skills: ['Python', 'Data Analysis', 'Power BI', 'SQL', 'Machine Learning'],
    bio: 'Turning messy spreadsheets into clear decisions with Python and Power BI. Final-year IT student, quick learner and very responsive.',
    summary: 'Internships in retail and banking analytics. Built sales dashboards, cohort analyses and a simple demand forecasting model.',
    portfolio: [['Retail sales dashboard', 'Power BI dashboard with monthly trends and store comparison for a 12-store chain.']],
    edu: [['Chennai Institute of Technology', 'B.Tech', 'Information Technology', 2023, 2027]],
    certs: [['Google Data Analytics Professional Certificate', 'Google', '2025-11-02']] },
  { key: 'harish', id: 19, name: 'Harish Kumar', join: 310, city: 'Madurai, Tamil Nadu', cat: 1, title: 'WordPress & PHP Developer', level: 'intermediate', years: 5, rate: 600,
    avail: 'available', verified: true, q: 4.6,
    skills: ['PHP', 'WordPress', 'Laravel', 'MySQL', 'HTML/CSS'],
    bio: 'WooCommerce stores and Laravel back-offices for small businesses. Fast, SEO-friendly and easy for you to manage.',
    summary: '60+ WordPress and WooCommerce sites delivered for shops, schools and NGOs across Tamil Nadu.',
    portfolio: [['Silk saree WooCommerce store', 'Store with 900 products, COD + UPI payments and Tamil/English content.'], ['NGO donation portal', 'Laravel portal with 80G receipts.']],
    edu: [['Thiagarajar College of Engineering', 'B.E.', 'Computer Science', 2015, 2019]], certs: [] },
  { key: 'neha', id: 20, name: 'Neha Gupta', join: 200, city: 'Noida, Uttar Pradesh', cat: 1, title: 'Senior Frontend Engineer (React/TypeScript)', level: 'expert', years: 8, rate: 1500,
    avail: 'available', verified: true, q: 4.9,
    skills: ['React', 'TypeScript', 'Next.js', 'JavaScript', 'HTML/CSS'],
    bio: 'Senior frontend engineer specialising in design systems, performance and accessibility for large React apps.',
    summary: '8 years at product companies including a unicorn ed-tech. Led the migration of a 300-screen app to TypeScript.',
    portfolio: [['Design system for an ed-tech', '80 accessible React components with Storybook and visual tests.'], ['Marketing site on Next.js', 'Lighthouse 100 marketing site with CMS.']],
    edu: [['IIIT Delhi', 'B.Tech', 'Computer Science', 2012, 2016]], certs: [] },
  { key: 'arvind', id: 21, name: 'Arvind Swaminathan', join: 365, city: 'Chennai, Tamil Nadu', cat: 1, title: 'Python / Django Backend Developer', level: 'expert', years: 7, rate: 1300,
    avail: 'unavailable', verified: true, q: 4.7,
    skills: ['Django', 'Python', 'MySQL', 'Docker', 'AWS'],
    bio: 'Django REST APIs, background jobs and clean architecture. Currently fully booked until next quarter.',
    summary: 'Built multi-tenant SaaS backends, billing systems and integrations with Razorpay, Zoho and Tally.',
    portfolio: [['Multi-tenant SaaS backend', 'Django + Celery backend for a B2B invoicing product.']],
    edu: [['College of Engineering, Guindy', 'B.E.', 'Information Technology', 2013, 2017]],
    certs: [['AWS Certified Solutions Architect - Associate', 'Amazon Web Services', '2021-10-05']] },
  { key: 'ritika', id: 22, name: 'Ritika Sharma', join: 150, city: 'Jaipur, Rajasthan', cat: 1, title: 'Junior Frontend Developer', level: 'entry', years: 1, rate: 350,
    avail: 'available', verified: false, q: 3.9,
    skills: ['HTML/CSS', 'JavaScript', 'React', 'WordPress'],
    bio: 'Junior frontend developer building responsive websites for small businesses. Affordable, eager and improving every project.',
    summary: 'Completed a 6-month frontend bootcamp and built websites for local boutiques and cafes in Jaipur.',
    portfolio: [['Cafe website', 'Responsive one-page site with menu and Google Maps.']],
    edu: [['Manipal University Jaipur', 'BCA', 'Computer Applications', 2021, 2024]], certs: [] },
  { key: 'manoj', id: 23, name: 'Manoj Pillai', join: 280, city: 'Kochi, Kerala', cat: 2, title: 'Senior Android Engineer (Kotlin)', level: 'expert', years: 9, rate: 1400,
    avail: 'available', verified: true, q: 4.8,
    skills: ['Android', 'Kotlin', 'Firebase', 'Flutter'],
    bio: 'Native Android apps in Kotlin and Jetpack Compose. Secure fintech and banking apps are my speciality.',
    summary: '9 years of Android, 4 of them building lending and wallet apps used by 2M+ customers.',
    portfolio: [['Lending app', 'KYC, e-mandate and EMI tracking app with biometric login.'], ['Bus ticketing app', 'Seat selection and UPI payments for a Kerala bus operator.']],
    edu: [['Cochin University of Science and Technology', 'B.Tech', 'Computer Science', 2011, 2015]],
    certs: [['Google Associate Android Developer', 'Google', '2019-05-20']] },
  { key: 'shreya', id: 24, name: 'Shreya Banerjee', join: 230, city: 'Kolkata, West Bengal', cat: 2, title: 'iOS Developer (Swift / SwiftUI)', level: 'intermediate', years: 4, rate: 1000,
    avail: 'busy', verified: true, q: 4.6,
    skills: ['iOS', 'Swift', 'Firebase'],
    bio: 'iOS apps in Swift and SwiftUI with a focus on smooth UX and App Store approval on the first try.',
    summary: 'Shipped 6 iOS apps including a telemedicine app with video consultations.',
    portfolio: [['Telemedicine iOS app', 'Video consults, prescriptions and HealthKit integration.']],
    edu: [['Jadavpur University', 'B.E.', 'Information Technology', 2016, 2020]], certs: [] },
  { key: 'deepak', id: 25, name: 'Deepak Yadav', join: 95, city: 'Lucknow, Uttar Pradesh', cat: 2, title: 'React Native Developer', level: 'entry', years: 2, rate: 500,
    avail: 'busy', verified: false, q: 4.3,
    skills: ['React Native', 'React', 'JavaScript', 'Firebase'],
    bio: 'React Native developer building cross-platform apps for startups on a budget.',
    summary: '2 years at a Lucknow agency building React Native apps for local businesses.',
    portfolio: [['Gym membership app', 'Class booking and payments in React Native.']],
    edu: [['AKTU (Dr. A.P.J. Abdul Kalam Technical University)', 'B.Tech', 'Computer Science', 2019, 2023]], certs: [] },
  { key: 'aishwarya', id: 26, name: 'Aishwarya Menon', join: 260, city: 'Kochi, Kerala', cat: 3, title: 'Brand Identity Designer', level: 'expert', years: 6, rate: 900,
    avail: 'available', verified: true, q: 4.9,
    skills: ['Logo Design', 'Graphic Design', 'Adobe Illustrator', 'Figma'],
    bio: 'Logos and brand systems with a story. I work with founders to build identities that feel premium and stay consistent.',
    summary: 'Brand identities for 70+ startups, restaurants and D2C labels in India and the Gulf.',
    portfolio: [['Coffee roaster identity', 'Logo, packaging and cafe signage for a Kerala roaster.'], ['SaaS rebrand', 'New logo, colour system and guideline for a B2B SaaS.']],
    edu: [['Srishti Manipal Institute of Art, Design and Technology', 'B.Des', 'Visual Communication', 2014, 2018]], certs: [] },
  { key: 'farhan', id: 27, name: 'Farhan Qureshi', join: 240, city: 'Hyderabad, Telangana', cat: 3, title: 'Graphic Designer & Illustrator', level: 'intermediate', years: 4, rate: 650,
    avail: 'available', verified: true, q: 4.5,
    skills: ['Graphic Design', 'Illustration', 'Adobe Photoshop', 'Adobe Illustrator'],
    bio: 'Social media creatives, illustrations and print design that stop the scroll.',
    summary: 'In-house designer at a Hyderabad agency for 3 years; now freelancing for D2C brands.',
    portfolio: [['Festive campaign creatives', '45 Instagram creatives for a Diwali sale.'], ['Children\'s book illustrations', '24 illustrations for a bilingual picture book.']],
    edu: [['JNAFAU Hyderabad', 'BFA', 'Applied Art', 2017, 2021]], certs: [] },
  { key: 'tanvi', id: 28, name: 'Tanvi Desai', join: 210, city: 'Ahmedabad, Gujarat', cat: 3, title: 'Product Designer (UI/UX)', level: 'intermediate', years: 3, rate: 750,
    avail: 'available', verified: false, q: 4.6,
    skills: ['UI/UX Design', 'Figma', 'Graphic Design'],
    bio: 'Product designer making apps simple for first-time internet users. Wireframes to polished Figma prototypes.',
    summary: 'Designed ordering and loyalty apps for restaurants and retail chains in Gujarat.',
    portfolio: [['Restaurant ordering app', 'Figma prototype for a QR-based dine-in ordering flow.']],
    edu: [['CEPT University', 'B.Des', 'Interaction Design', 2018, 2022]], certs: [] },
  { key: 'gokul', id: 29, name: 'Gokul Raman', join: 110, city: 'Tiruchirappalli, Tamil Nadu', cat: 3, title: 'Logo & Packaging Designer', level: 'entry', years: 1, rate: 400,
    avail: 'available', verified: false, q: 4.2,
    skills: ['Logo Design', 'Graphic Design', 'Adobe Photoshop', 'Adobe Illustrator'],
    bio: 'Logo and packaging designer for small food and FMCG brands. Quick turnaround, unlimited small tweaks.',
    summary: 'Designed labels and pouches for 15 local snack and spice brands.',
    portfolio: [['Spice brand labels', 'Label system for 12 masala variants.']],
    edu: [['Bishop Heber College', 'B.Sc.', 'Visual Communication', 2021, 2024]], certs: [] },
  { key: 'nandini', id: 30, name: 'Nandini Rao', join: 270, city: 'Mysuru, Karnataka', cat: 4, title: 'Technical Writer (APIs & Developer Docs)', level: 'expert', years: 7, rate: 900,
    avail: 'available', verified: true, q: 4.8,
    skills: ['Technical Writing', 'Content Writing', 'Proofreading'],
    bio: 'I write API references, developer guides and knowledge bases that developers actually read.',
    summary: 'Ex-Infosys technical writer. Documented payment, logistics and SaaS APIs; docs-as-code with Markdown and OpenAPI.',
    portfolio: [['Payments API reference', 'OpenAPI-based reference and quick-start guides for a payment gateway.']],
    edu: [['University of Mysore', 'M.A.', 'English Literature', 2013, 2015]],
    certs: [['Technical Writing Certification', 'Society for Technical Communication', '2020-03-14']] },
  { key: 'joseph', id: 31, name: 'Joseph Fernandes', join: 220, city: 'Panaji, Goa', cat: 4, title: 'Copywriter for D2C Brands', level: 'intermediate', years: 5, rate: 700,
    avail: 'available', verified: true, q: 4.3,
    skills: ['Copywriting', 'Content Writing', 'Blog Writing', 'SEO'],
    bio: 'Product descriptions, landing pages and email copy that sound human and sell.',
    summary: 'Wrote copy for 40+ D2C brands - fashion, home decor and travel.',
    portfolio: [['Home decor product copy', '600 product descriptions for an online decor store.']],
    edu: [['Goa University', 'B.A.', 'English', 2014, 2017]], certs: [] },
  { key: 'swati', id: 32, name: 'Swati Mishra', join: 190, city: 'Varanasi, Uttar Pradesh', cat: 4, title: 'Hindi-English-Tamil Translator', level: 'intermediate', years: 6, rate: 550,
    avail: 'busy', verified: true, q: 4.7,
    skills: ['Translation', 'Proofreading', 'Content Writing'],
    bio: 'Accurate, natural translations between Hindi, English and Tamil for education, legal and marketing content.',
    summary: 'Translated 3,000+ pages of course material and government documents.',
    portfolio: [['Board exam notes translation', 'Class 10 science notes translated to Hindi and Tamil.']],
    edu: [['Banaras Hindu University', 'M.A.', 'Linguistics', 2016, 2018]], certs: [] },
  { key: 'priyanka', id: 33, name: 'Priyanka Chatterjee', join: 140, city: 'Kolkata, West Bengal', cat: 4, title: 'Content Writer & Blogger', level: 'entry', years: 2, rate: 400,
    avail: 'available', verified: false, q: 4.4,
    skills: ['Content Writing', 'Blog Writing', 'SEO', 'Copywriting'],
    bio: 'Travel, food and lifestyle blogs written with research and personality.',
    summary: 'Runs a travel blog with 15k monthly readers; writes for two travel startups.',
    portfolio: [['Northeast travel guides', '10 long-form guides on Meghalaya and Sikkim.']],
    edu: [['University of Calcutta', 'B.A.', 'Mass Communication', 2019, 2022]], certs: [] },
  { key: 'varun', id: 34, name: 'Varun Krishnamurthy', join: 250, city: 'Bengaluru, Karnataka', cat: 5, title: 'Machine Learning Engineer', level: 'expert', years: 8, rate: 2000,
    avail: 'busy', verified: true, q: 4.9,
    skills: ['Python', 'Machine Learning', 'Deep Learning', 'Data Analysis', 'SQL'],
    bio: 'Production ML: churn, fraud, recommendations and forecasting models that ship and get monitored.',
    summary: 'Ex-data scientist at a Bengaluru e-commerce unicorn; IIT Madras alumnus.',
    portfolio: [['Churn prediction for a telecom', 'Gradient-boosting model with SHAP explanations; 18% lift in retention campaigns.']],
    edu: [['IIT Madras', 'M.Tech', 'Data Science', 2014, 2016]],
    certs: [['TensorFlow Developer Certificate', 'Google', '2021-07-22']] },
  { key: 'ishita', id: 35, name: 'Ishita Jain', join: 270, city: 'Pune, Maharashtra', cat: 5, title: 'Power BI & Analytics Consultant', level: 'intermediate', years: 4, rate: 900,
    avail: 'available', verified: true, q: 4.7,
    skills: ['Power BI', 'Data Analysis', 'SQL', 'Tableau', 'Python'],
    bio: 'Dashboards that leadership teams actually open every morning. Power BI, SQL and a lot of listening.',
    summary: 'Built 40+ Power BI dashboards for retail, manufacturing and energy companies.',
    portfolio: [['Plant OEE dashboard', 'Real-time Power BI dashboard for a manufacturing plant.']],
    edu: [['Savitribai Phule Pune University', 'MBA', 'Business Analytics', 2018, 2020]],
    certs: [['Microsoft Certified: Power BI Data Analyst Associate', 'Microsoft', '2022-01-11']] },
  { key: 'sanjay', id: 36, name: 'Sanjay Patel', join: 170, city: 'Vadodara, Gujarat', cat: 5, title: 'Data Engineer (ETL & SQL)', level: 'intermediate', years: 5, rate: 1000,
    avail: 'available', verified: false, q: 4.5,
    skills: ['Python', 'SQL', 'Data Analysis', 'AWS'],
    bio: 'Reliable data pipelines from messy sources into clean warehouses.',
    summary: 'Built ETL pipelines on AWS for retail and logistics companies.',
    portfolio: [['Retail data warehouse', 'Daily ETL from 3 POS systems into a MySQL warehouse.']],
    edu: [['The Maharaja Sayajirao University of Baroda', 'B.E.', 'Computer Engineering', 2015, 2019]], certs: [] },
  { key: 'kiran', id: 37, name: 'Kiran Shetty', join: 180, city: 'Mangaluru, Karnataka', cat: 6, title: 'SEO Specialist', level: 'intermediate', years: 5, rate: 700,
    avail: 'busy', verified: true, q: 4.6,
    skills: ['SEO', 'Content Marketing', 'Google Ads', 'Content Writing'],
    bio: 'Technical and on-page SEO for e-commerce and SaaS. Clear monthly reports, no black-hat tricks.',
    summary: 'Grew organic traffic 3x for a home decor store and 2x for a SaaS in 6 months.',
    portfolio: [['E-commerce SEO case study', 'Fixed crawl issues and category pages; +210% organic revenue.']],
    edu: [['NITK Surathkal', 'B.Tech', 'Electronics', 2014, 2018]],
    certs: [['Google Analytics Certification', 'Google', '2024-02-09']] },
  { key: 'megha', id: 38, name: 'Megha Arora', join: 200, city: 'Chandigarh', cat: 6, title: 'Social Media Marketer', level: 'intermediate', years: 3, rate: 600,
    avail: 'available', verified: false, q: 4.0,
    skills: ['Social Media Marketing', 'Meta Ads', 'Content Marketing', 'Copywriting'],
    bio: 'Instagram and Facebook growth for food, fashion and wellness brands.',
    summary: 'Managed social media for 12 brands; content calendars, reels and paid campaigns.',
    portfolio: [['Wellness brand Instagram', 'Grew from 2k to 25k followers in 8 months.']],
    edu: [['Panjab University', 'BBA', 'Marketing', 2018, 2021]], certs: [] },
  { key: 'abhishek', id: 39, name: 'Abhishek Tiwari', join: 160, city: 'Indore, Madhya Pradesh', cat: 6, title: 'Google Ads & Performance Marketing Expert', level: 'expert', years: 6, rate: 1100,
    avail: 'available', verified: true, q: 4.7,
    skills: ['Google Ads', 'Meta Ads', 'Email Marketing', 'SEO'],
    bio: 'Performance marketing with a focus on ROAS, not vanity metrics.',
    summary: 'Managed Rs 3 crore+ in ad spend for travel, education and D2C brands.',
    portfolio: [['Travel lead generation', 'Search + Performance Max campaigns at Rs 180 cost per lead.']],
    edu: [['Devi Ahilya Vishwavidyalaya', 'MBA', 'Marketing', 2015, 2017]],
    certs: [['Google Ads Search Certification', 'Google', '2025-06-30']] },
  { key: 'prakash', id: 40, name: 'Prakash Murugan', join: 290, city: 'Chennai, Tamil Nadu', cat: 7, title: 'Video Editor & Colourist', level: 'intermediate', years: 5, rate: 700,
    avail: 'available', verified: true, q: 4.8,
    skills: ['Video Editing', 'Adobe Premiere Pro', 'Motion Graphics', 'After Effects'],
    bio: 'Promo videos, course videos and reels edited with pace, clean colour and good sound.',
    summary: 'Edited 500+ videos for brands, YouTubers and ed-tech companies.',
    portfolio: [['Ed-tech course promos', 'Series of 10 promo videos for an online course platform.']],
    edu: [['Loyola College, Chennai', 'B.Sc.', 'Visual Communication', 2014, 2017]], certs: [] },
  { key: 'zoya', id: 41, name: 'Zoya Khan', join: 180, city: 'Mumbai, Maharashtra', cat: 7, title: 'Motion Graphics Designer', level: 'intermediate', years: 4, rate: 850,
    avail: 'busy', verified: true, q: 4.5,
    skills: ['Motion Graphics', 'After Effects', 'Blender', 'Video Editing'],
    bio: 'Animated explainers, logo reveals and Instagram reels with personality.',
    summary: 'Motion designer at a Mumbai ad agency for 3 years; now freelancing for fashion and tech brands.',
    portfolio: [['Fashion reels pack', '20 animated reels for a sustainable fashion label.']],
    edu: [['Whistling Woods International', 'Diploma', 'Animation and VFX', 2017, 2019]], certs: [] },
  { key: 'suresh', id: 42, name: 'Suresh Babu', join: 280, city: 'Visakhapatnam, Andhra Pradesh', cat: 8, title: 'DevOps & AWS Engineer', level: 'expert', years: 9, rate: 1600,
    avail: 'busy', verified: true, q: 4.8,
    skills: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'CI/CD'],
    bio: 'Cloud infrastructure that is secure, cheap and boring. Terraform, Kubernetes and CI/CD pipelines.',
    summary: 'Cut AWS bills by 40% for three startups; set up SOC2-ready infrastructure for a health-tech.',
    portfolio: [['Kubernetes migration', 'Moved 14 services from EC2 to EKS with zero downtime.']],
    edu: [['Andhra University', 'B.Tech', 'Computer Science', 2011, 2015]],
    certs: [['AWS Certified DevOps Engineer - Professional', 'Amazon Web Services', '2023-09-14'], ['Certified Kubernetes Administrator (CKA)', 'CNCF', '2022-11-03']] },
  { key: 'anil', id: 43, name: 'Anil Nambiar', join: 230, city: 'Thiruvananthapuram, Kerala', cat: 8, title: 'Cybersecurity & Network Consultant', level: 'expert', years: 10, rate: 1800,
    avail: 'available', verified: true, q: 4.4,
    skills: ['Cybersecurity', 'Network Administration', 'Linux', 'Microsoft Azure'],
    bio: 'VAPT, network hardening and security reviews for fintech and healthcare companies.',
    summary: 'CEH and OSCP certified; 10 years in security consulting for banks and hospitals.',
    portfolio: [['Bank VAPT engagement', 'Web and network penetration test for a co-operative bank.']],
    edu: [['College of Engineering Trivandrum', 'B.Tech', 'Electronics and Communication', 2008, 2012]],
    certs: [['Certified Ethical Hacker (CEH)', 'EC-Council', '2016-05-12'], ['Offensive Security Certified Professional (OSCP)', 'OffSec', '2019-08-27']] },
  { key: 'bharath', id: 45, name: 'Bharath Reddy', join: 64, city: 'Hyderabad, Telangana', cat: 1, title: 'Full Stack Developer', level: 'intermediate', years: 3, rate: 300,
    avail: 'unavailable', verified: false, q: 4,
    skills: ['React', 'Node.js'],
    bio: 'Full stack developer. Cheap and fast.', summary: 'Many projects.', portfolio: [], edu: [], certs: [],
    suspended: { ago: 20 * D, reason: 'Portfolio items copied from other freelancers (reported by 3 clients)' } },
  { key: 'yamini', id: 46, name: 'Yamini Sundaram', join: 2, city: null, cat: 1, fresh: true },
];

CLIENTS.forEach((c) => { c.role = 'client'; });
FREELANCERS.forEach((f) => { f.role = 'freelancer'; });
const ALL_PEOPLE = [...CLIENTS, ...FREELANCERS];
const P = Object.fromEntries(ALL_PEOPLE.map((p) => [p.key, p]));
const byId = Object.fromEntries(ALL_PEOPLE.map((p) => [p.id, p]));
const email = (p) => `${p.key}@${EMAIL_DOMAIN}`;

// Who applies to jobs in each category (primary specialists first, then adjacent skills).
const POOL = {
  1: ['divya', 'karthik', 'harish', 'neha', 'arvind', 'ritika', 'deepak', 'sanjay'],
  2: ['vikram', 'manoj', 'shreya', 'deepak', 'divya'],
  3: ['sneha', 'aishwarya', 'farhan', 'tanvi', 'gokul'],
  4: ['nandini', 'joseph', 'swati', 'priyanka', 'kiran'],
  5: ['ananya', 'varun', 'ishita', 'sanjay', 'karthik'],
  6: ['kiran', 'megha', 'abhishek', 'joseph', 'priyanka'],
  7: ['prakash', 'zoya', 'farhan'],
  8: ['suresh', 'anil', 'karthik', 'arvind'],
};

// ------------------------------------------------------------------ milestone phases per category
const PHASES = {
  1: [['Requirements & wireframes', 'Clickable wireframes and a signed-off feature list'], ['Frontend development', 'Responsive React screens wired to the API'],
    ['Backend & integrations', 'REST APIs, database and third-party integrations'], ['Testing, deployment & handover', 'Live deployment, README and a walkthrough call']],
  2: [['UI screens & navigation', 'All screens built with navigation and state management'], ['Core features', 'Core user flows working against the live API'],
    ['Notifications & payments', 'Push notifications, payments and analytics'], ['Store release', 'Signed builds published to Play Store / App Store']],
  3: [['Research & initial concepts', 'Moodboard and 3 initial concepts'], ['Concept refinement', 'Chosen concept refined over 2 revision rounds'],
    ['Final designs', 'Final source files (Figma / AI) and exports'], ['Guidelines & handover', 'Guideline PDF and organised asset library']],
  4: [['Outline & samples', 'Content outline and 2 approved samples'], ['First batch', 'First half of the content, edited'],
    ['Second batch', 'Remaining content, edited and proofread'], ['Final edits & SEO', 'Final edits, meta descriptions and formatting']],
  5: [['Data audit & cleaning', 'Cleaned dataset with a data dictionary'], ['Analysis & model build', 'Notebook with analysis / trained model and metrics'],
    ['Dashboard & visuals', 'Interactive dashboard published'], ['Documentation & handover', 'Report, documentation and handover call']],
  6: [['Audit & strategy', 'Audit report and 90-day plan'], ['Month 1 execution', 'Month 1 campaigns / content with report'],
    ['Month 2 execution', 'Month 2 execution and optimisation'], ['Month 3 & final report', 'Month 3 execution and final performance report']],
  7: [['Script & storyboard', 'Approved script and storyboard'], ['First cut', 'First edit with music, captions and graphics'],
    ['Final cut', 'Colour-graded final video in 16:9 and 9:16'], ['Social cut-downs', '15s and 30s versions for social media']],
  8: [['Assessment & plan', 'Current-state assessment and implementation plan'], ['Implementation', 'Infrastructure / configuration changes implemented'],
    ['Hardening & monitoring', 'Security hardening, alerts and dashboards'], ['Documentation & handover', 'Runbooks and a handover session']],
};
const SPLITS = { 1: [100], 2: [40, 60], 3: [25, 40, 35], 4: [20, 30, 30, 20] };

// ------------------------------------------------------------------ jobs
// st: job status for jobs without a contract. k: contract spec. ago: days since the job was created (jobs without contract).
// Contract codes per milestone: R released, RR released after a revision, P pending, F funded, I in progress, S submitted,
// V revision requested, X refunded (cancelled while funded), DX refunded by dispute, DR released by dispute,
// DI / DS / DV in progress / submitted / revision requested with an OPEN dispute.
// end: days since the last contract event (completion for completed contracts).
const JOBS = [
  // ---------------- Arjun / ShopKart
  { key: 'A1', c: 'arjun', cat: 1, title: 'Company landing page redesign', skills: ['React', 'HTML/CSS', 'JavaScript'], lvl: 'intermediate', min: 15000, max: 25000, days: 30,
    desc: 'Redesign and rebuild our marketing landing page in React with smooth animations, a festive offers section and a contact form that posts to our CRM. Must score 90+ on Lighthouse mobile.',
    k: { f: 'divya', sc: 'completed', ms: ['R', 'RR'], bid: 22000, end: 288 } },
  { key: 'A2', c: 'arjun', cat: 1, title: 'Inventory management dashboard for our warehouse', skills: ['Node.js', 'MySQL', 'React', 'Express.js'], lvl: 'intermediate', min: 40000, max: 60000, days: 45,
    desc: 'We need an internal dashboard to track stock across our Chennai warehouse and 2 pickup points: SKU master, inward/outward entries, low-stock alerts and a daily Excel export.',
    k: { f: 'karthik', sc: 'completed', ms: ['R', 'R', 'R'], bid: 48000, end: 206 } },
  { key: 'A3', c: 'arjun', cat: 3, title: 'Instagram creatives for the Diwali sale', skills: ['Graphic Design', 'Adobe Photoshop', 'Illustration'], lvl: 'intermediate', min: 10000, max: 18000, days: 14,
    desc: '30 static posts and 15 story creatives for our Diwali home decor sale, using our product photos. Warm, festive look; Tamil and English text variants.',
    k: { f: 'farhan', sc: 'completed', ms: ['R', 'R'], bid: 14000, end: 41, noClientReview: true } },
  { key: 'A4', c: 'arjun', cat: 3, title: 'Mobile shopping app UI/UX design', skills: ['UI/UX Design', 'Figma'], lvl: 'expert', min: 30000, max: 45000, days: 35,
    desc: 'Design the complete UI for our upcoming shopping app: onboarding, catalogue, product page, cart, checkout, order tracking and account. Deliver a Figma prototype and a small design system.',
    k: { f: 'sneha', sc: 'completed', ms: ['R', 'RR', 'R'], bid: 36000, end: 100 } },
  { key: 'A5', c: 'arjun', cat: 1, title: 'Build an e-commerce website in React and Node.js', skills: ['React', 'Node.js', 'MySQL', 'Express.js'], lvl: 'expert', min: 60000, max: 100000, days: 60,
    req: 'Code must be on GitHub with a README and seed data. Razorpay test mode for payments.',
    desc: 'Responsive online store with product catalogue, search and filters, cart, checkout with Razorpay, order tracking, coupon codes and an admin panel to manage products, orders and inventory. Should reuse the app designs we already have in Figma.',
    k: { f: 'divya', sc: 'active', ms: ['R', 'R', 'S', 'P'], bid: 85000, end: 0.3,
      ping: [{ by: 'f', h: 7, text: 'Hi Arjun, I have submitted "Backend & integrations" - Razorpay test payments, coupons and order emails are working on staging. Could you review it when you get a moment?' }] } },
  { key: 'A6', c: 'arjun', cat: 2, title: 'Flutter shopping app for ShopKart', skills: ['Flutter', 'Firebase', 'Android'], lvl: 'intermediate', min: 50000, max: 80000, days: 50,
    desc: 'Build our Android + iOS shopping app in Flutter using the Figma designs and our existing REST API: catalogue, wishlist, cart, Razorpay checkout, order tracking and push notifications.',
    k: { f: 'vikram', sc: 'active', ms: ['R', 'I', 'P'], bid: 65000, end: 4,
      ping: [{ by: 'f', h: 20, text: 'Quick update: cart and wishlist are done, checkout is in progress. Can you share the Razorpay test key for the app build?' }] } },
  { key: 'A7', c: 'arjun', cat: 6, title: 'SEO setup and on-page optimisation for ShopKart', skills: ['SEO', 'Content Marketing'], lvl: 'intermediate', min: 12000, max: 20000, days: 45,
    desc: 'Technical SEO audit, keyword research for 40 category pages, on-page fixes, schema markup for products and a 3-month content plan. Monthly report required.',
    k: { f: 'kiran', sc: 'active', ms: ['F', 'P'], bid: 18000, end: 1 } },
  { key: 'A8', c: 'arjun', cat: 4, title: 'Product description copywriting for 250 SKUs', skills: ['Copywriting', 'Content Writing'], lvl: 'intermediate', min: 12000, max: 18000, days: 21,
    desc: 'Write engaging, SEO-friendly descriptions (80-120 words) for 250 home decor products, plus 5 bullet points each. Tone: warm, crafted, premium but not pretentious.',
    k: { f: 'joseph', sc: 'disputed', ms: ['R', 'DI'], bid: 15000, end: 2 } },
  { key: 'A9', c: 'arjun', cat: 7, title: 'Pongal sale promo video (30 seconds)', skills: ['Video Editing', 'Motion Graphics'], lvl: 'intermediate', min: 8000, max: 15000, days: 10,
    desc: 'A 30-second promo video for our Pongal sale using product footage we will shoot on our phone: kinetic text, festive music (licensed), Tamil and English versions, 9:16 and 16:9.',
    k: { f: 'prakash', sc: 'pending', bid: 12000, end: 1.1,
      ping: [{ by: 'f', h: 3, text: 'Thanks for the offer, Arjun! Reviewing the contract now - will accept today. Can you share the product footage on Drive?' }] } },
  { key: 'A10', c: 'arjun', cat: 1, title: 'WhatsApp order notifications integration', skills: ['Node.js', 'Express.js', 'MySQL'], lvl: 'intermediate', min: 15000, max: 25000, days: 15, st: 'open', ago: 3,
    desc: 'Integrate the WhatsApp Business Cloud API with our Node.js backend to send order confirmation, shipping and delivery updates, and a simple opt-in flow. Templates are approved already.',
    apps: ['divya', 'karthik', 'neha', 'harish', 'sanjay', 'ritika'] },
  { key: 'A11', c: 'arjun', cat: 5, title: 'Customer support chatbot for our website (draft)', skills: ['Python', 'Machine Learning'], lvl: 'intermediate', min: 20000, max: 35000, days: 30, st: 'draft', ago: 1,
    desc: 'Draft: a chatbot that answers order status and return questions from our FAQ and order database, with hand-off to a human agent.' },
  { key: 'A12', c: 'arjun', cat: 3, title: 'Logo refresh for ShopKart', skills: ['Logo Design', 'Graphic Design'], lvl: 'intermediate', min: 6000, max: 12000, days: 10, st: 'closed', ago: 160,
    desc: 'Refresh our existing logo for better legibility on mobile and packaging. Keep the lamp motif.', apps: ['aishwarya', 'gokul', 'farhan', 'tanvi'] },
  { key: 'A13', c: 'arjun', cat: 6, title: 'Monthly social media management (Instagram + Facebook)', skills: ['Social Media Marketing', 'Meta Ads'], lvl: 'intermediate', type: 'hourly', min: 400, max: 800, days: 30, st: 'open', ago: 6,
    desc: 'Plan and post 16 posts + 8 reels a month, reply to comments and run small Meta ad campaigns for new collections. Approx. 30 hours/month.', apps: ['megha', 'abhishek', 'kiran', 'priyanka'] },

  // ---------------- Priya / PixelWorks
  { key: 'P1', c: 'priya', cat: 1, title: 'Django REST API for our SaaS billing module', skills: ['Django', 'Python', 'MySQL'], lvl: 'expert', min: 50000, max: 70000, days: 45,
    desc: 'Build the subscription billing module for TaskNest: plans, trials, GST invoices, Razorpay subscriptions and webhooks, with tests and API docs.',
    k: { f: 'arvind', sc: 'completed', ms: ['R', 'R', 'R'], bid: 60000, end: 318 } },
  { key: 'P2', c: 'priya', cat: 1, title: 'SaaS marketing website in Next.js', skills: ['Next.js', 'React', 'TypeScript'], lvl: 'expert', min: 35000, max: 50000, days: 30,
    desc: 'Build our new marketing site from Figma: home, pricing, features, blog (MDX) and a signup flow. Must be fast, accessible and easy for our team to edit.',
    k: { f: 'divya', sc: 'completed', ms: ['R', 'R'], bid: 42000, end: 236 } },
  { key: 'P3', c: 'priya', cat: 3, title: 'Logo and brand identity for a SaaS product', skills: ['Logo Design', 'Figma', 'Graphic Design'], lvl: 'intermediate', min: 8000, max: 15000, days: 14,
    req: 'Provide 3 initial concepts.',
    desc: 'Looking for a modern logo, colour palette, typography and a one-page brand guideline for TaskNest, our project management tool for agencies.',
    k: { f: 'aishwarya', sc: 'completed', ms: ['RR', 'R'], bid: 13500, end: 176 } },
  { key: 'P4', c: 'priya', cat: 4, title: 'Developer documentation for the TaskNest API', skills: ['Technical Writing'], lvl: 'expert', min: 15000, max: 25000, days: 21,
    desc: 'Write getting-started guides, authentication docs and a full API reference (from our OpenAPI spec) with examples in cURL and JavaScript.',
    k: { f: 'nandini', sc: 'completed', ms: ['R', 'R'], bid: 20000, end: 121 } },
  { key: 'P5', c: 'priya', cat: 3, title: 'Admin dashboard UI kit in Figma', skills: ['UI/UX Design', 'Figma'], lvl: 'expert', min: 12000, max: 18000, days: 30,
    desc: 'Design a reusable admin dashboard UI kit with components, dark mode and 12 key screens for TaskNest. Auto-layout and variants throughout.',
    k: { f: 'sneha', sc: 'active', ms: ['R', 'I'], bid: 16000, end: 3 } },
  { key: 'P6', c: 'priya', cat: 6, title: 'SEO audit and on-page optimisation for SaaS website', skills: ['SEO', 'Content Marketing'], lvl: 'intermediate', type: 'hourly', min: 500, max: 1200, days: 30, st: 'open', ago: 5,
    desc: 'Full technical SEO audit, keyword research and on-page fixes for 25 pages. Monthly report required. Around 20 hours per month.', apps: ['kiran', 'abhishek', 'joseph', 'priyanka', 'megha'] },
  { key: 'P7', c: 'priya', cat: 2, title: 'React Native companion app for TaskNest', skills: ['React Native', 'Firebase'], lvl: 'intermediate', min: 60000, max: 90000, days: 60, st: 'open', ago: 2,
    desc: 'Companion mobile app for TaskNest: task lists, comments, push notifications and offline support. API and designs are ready.', apps: ['deepak', 'vikram', 'manoj', 'divya'] },
  { key: 'P8', c: 'priya', cat: 4, title: 'Onboarding email sequence copywriting', skills: ['Copywriting', 'Email Marketing'], lvl: 'intermediate', min: 6000, max: 10000, days: 10, st: 'paused', ago: 25,
    desc: 'A 7-email onboarding sequence for trial users that drives activation. Paused while we finalise pricing.', apps: ['joseph', 'priyanka', 'nandini'] },

  // ---------------- Rahul / DataLeaf
  { key: 'R1', c: 'rahul', cat: 5, title: 'Power BI dashboard for a retail client', skills: ['Power BI', 'SQL', 'Data Analysis'], lvl: 'intermediate', min: 20000, max: 30000, days: 21,
    desc: 'Build a Power BI dashboard on top of a SQL Server sales database for a 25-store retail chain: sales, margin, inventory ageing and store comparison with row-level security.',
    k: { f: 'ishita', sc: 'completed', ms: ['R', 'R'], bid: 26000, end: 186 } },
  { key: 'R2', c: 'rahul', cat: 5, title: 'Sales analytics dashboard with Python', skills: ['Python', 'Data Analysis', 'Power BI'], lvl: 'entry', min: 10000, max: 20000, days: 21,
    desc: 'Clean our sales CSV exports and build an interactive dashboard (Streamlit or Power BI) with monthly trends, top products and a simple forecast.',
    k: { f: 'ananya', sc: 'completed', ms: ['R', 'RR'], bid: 14000, end: 46, noFreelancerReview: true } },
  { key: 'R3', c: 'rahul', cat: 5, title: 'Customer churn prediction model', skills: ['Python', 'Machine Learning', 'SQL'], lvl: 'expert', min: 55000, max: 80000, days: 45,
    desc: 'Build and explain a churn prediction model for a subscription meal-kit client (18 months of data), with a scoring pipeline and a short report for the business team.',
    k: { f: 'varun', sc: 'active', ms: ['R', 'F', 'P'], bid: 70000, end: 0.8 } },
  { key: 'R4', c: 'rahul', cat: 4, title: 'Technical blog articles on cloud computing', skills: ['Technical Writing', 'Blog Writing'], lvl: 'entry', type: 'hourly', min: 400, max: 800, days: 20, st: 'open', ago: 1,
    desc: 'Four in-depth articles (1500+ words each) on AWS, Docker and CI/CD for beginners, with diagrams.', apps: ['nandini', 'priyanka', 'swati'] },
  { key: 'R5', c: 'rahul', cat: 8, title: 'Set up CI/CD pipeline on AWS (draft)', skills: ['AWS', 'Docker', 'CI/CD'], lvl: 'intermediate', min: 8000, max: 12000, days: 15, st: 'draft', ago: 4,
    desc: 'Draft: GitHub Actions pipeline deploying a Node app to AWS EC2 with Docker, with staging and production environments.' },
  { key: 'R6', c: 'rahul', cat: 5, title: 'Excel VBA automation for monthly invoices', skills: ['Data Analysis'], lvl: 'entry', min: 5000, max: 8000, days: 7, st: 'closed', ago: 130,
    desc: 'Automate our monthly invoice workbook: pull data from 3 sheets, generate PDFs and email them. Closed - we moved to Zoho Books.', apps: ['ananya', 'sanjay', 'ishita'] },

  // ---------------- Meera / Kaveri Organics
  { key: 'M1', c: 'meera', cat: 1, title: 'WooCommerce store for organic products', skills: ['WordPress', 'PHP', 'MySQL'], lvl: 'intermediate', min: 25000, max: 40000, days: 30,
    desc: 'WooCommerce store for 120 products with weight-based variants, pincode-based delivery charges, UPI/COD payments and Tamil + English content.',
    k: { f: 'harish', sc: 'completed', ms: ['R', 'R', 'R'], bid: 32000, end: 262 } },
  { key: 'M2', c: 'meera', cat: 6, title: 'Social media management for 3 months', skills: ['Social Media Marketing', 'Meta Ads'], lvl: 'intermediate', min: 20000, max: 30000, days: 90,
    desc: 'Grow our Instagram and Facebook: content calendar, 20 posts and 6 reels per month, community replies and Rs 15,000/month in Meta ads.',
    k: { f: 'megha', sc: 'completed', ms: ['R', 'R', 'DX'], bid: 27000, end: 74, hiddenFreelancerReview: true } },
  { key: 'M3', c: 'meera', cat: 3, title: 'Label and pouch design for millet snacks', skills: ['Logo Design', 'Graphic Design', 'Adobe Illustrator'], lvl: 'intermediate', min: 10000, max: 16000, days: 14, st: 'open', ago: 4,
    desc: 'Design front and back labels for 6 millet snack pouches (FSSAI-compliant back panel), print-ready with dielines.', apps: ['gokul', 'aishwarya', 'farhan', 'tanvi', 'sneha'] },
  { key: 'M4', c: 'meera', cat: 7, title: '60-second brand story video', skills: ['Video Editing', 'Motion Graphics'], lvl: 'intermediate', min: 15000, max: 25000, days: 21, st: 'open', ago: 8,
    desc: 'Edit a 60-second brand film from farm footage we shot in Pollachi, with Tamil voice-over, subtitles and music.', apps: ['prakash', 'zoya', 'farhan'] },

  // ---------------- Siddharth / Finomic
  { key: 'S1', c: 'siddharth', cat: 1, title: 'Loan EMI calculator web app', skills: ['React', 'JavaScript', 'HTML/CSS'], lvl: 'intermediate', min: 20000, max: 30000, days: 20,
    desc: 'An embeddable EMI and eligibility calculator with amortisation schedule, PDF download and lead capture to our CRM.',
    k: { f: 'divya', sc: 'completed', ms: ['R', 'R'], bid: 28000, end: 160 } },
  { key: 'S2', c: 'siddharth', cat: 2, title: 'Android app for loan tracking', skills: ['Android', 'Kotlin', 'Firebase'], lvl: 'expert', min: 80000, max: 120000, days: 75,
    desc: 'Native Android app for borrowers: loan summary, EMI calendar, payments via UPI AutoPay, statements and support tickets. Biometric login and certificate pinning required.',
    k: { f: 'manoj', sc: 'completed', ms: ['R', 'R', 'RR', 'R'], bid: 95000, end: 150 } },
  { key: 'S3', c: 'siddharth', cat: 8, title: 'VAPT security audit of our web platform', skills: ['Cybersecurity', 'Linux'], lvl: 'expert', min: 35000, max: 50000, days: 21,
    desc: 'Vulnerability assessment and penetration testing of our borrower web app and admin panel (OWASP Top 10), with a remediation report and one re-test.',
    k: { f: 'anil', sc: 'completed', ms: ['R', 'DR'], bid: 45000, end: 56, noFreelancerReview: true } },
  { key: 'S4', c: 'siddharth', cat: 1, title: 'Payment reconciliation microservice', skills: ['Node.js', 'MySQL', 'Docker'], lvl: 'expert', min: 45000, max: 65000, days: 40,
    desc: 'A Node.js service that reconciles Razorpay settlements, bank statements and our loan ledger daily, flags mismatches and produces a finance report.',
    k: { f: 'karthik', sc: 'active', ms: ['R', 'R', 'I'], bid: 55000, end: 2, rejectedDispute: true } },
  { key: 'S5', c: 'siddharth', cat: 5, title: 'Fraud detection model on transaction data', skills: ['Python', 'Machine Learning', 'SQL'], lvl: 'expert', min: 60000, max: 90000, days: 45, st: 'open', ago: 2,
    desc: 'Build a fraud scoring model on 2 years of anonymised loan application and repayment data, with explainability and a REST scoring endpoint.', apps: ['varun', 'sanjay', 'ananya', 'ishita'] },
  { key: 'S6', c: 'siddharth', cat: 8, title: 'Kubernetes migration of our microservices', skills: ['Kubernetes', 'Docker', 'AWS'], lvl: 'expert', min: 70000, max: 100000, days: 45, st: 'paused', ago: 18,
    desc: 'Move 9 Node.js services from EC2 to EKS with Helm charts, autoscaling and zero-downtime deploys. Paused until next quarter budget approval.', apps: ['suresh', 'karthik'] },

  // ---------------- Kavya / EduSpark
  { key: 'K1', c: 'kavya', cat: 7, title: 'Promo videos for 3 online courses', skills: ['Video Editing', 'Adobe Premiere Pro'], lvl: 'intermediate', min: 25000, max: 35000, days: 21,
    desc: 'Edit three 90-second promo videos for our Class 10 Maths, Science and English courses from teacher recordings, with animated titles and subtitles.',
    k: { f: 'prakash', sc: 'completed', ms: ['R', 'R', 'R'], bid: 30000, end: 214 } },
  { key: 'K2', c: 'kavya', cat: 1, title: 'LMS student portal with progress tracking', skills: ['React', 'Node.js', 'MySQL'], lvl: 'expert', min: 60000, max: 90000, days: 60,
    desc: 'Student portal for our courses: video lessons, quizzes, progress tracking, certificates and a parent view. Integrates with our existing Node.js API and Vimeo.',
    k: { f: 'divya', sc: 'active', ms: ['R', 'X', 'V', 'P'], bid: 75000, end: 0.6,
      ping: [{ by: 'c', h: 9, text: 'Hi Divya, I have requested a few changes on the quiz module - mainly the timer and showing explanations after submission. Rest looks great!' }] } },
  { key: 'K3', c: 'kavya', cat: 4, title: 'Hindi and Tamil translation of course material', skills: ['Translation', 'Proofreading'], lvl: 'intermediate', min: 15000, max: 22000, days: 30,
    desc: 'Translate 120 pages of Class 10 Science notes from English into Hindi and Tamil, keeping formulas and diagrams intact.',
    k: { f: 'swati', sc: 'active', ms: ['R', 'I'], bid: 18000, end: 5 } },
  { key: 'K4', c: 'kavya', cat: 2, title: 'Interactive quiz app in Flutter', skills: ['Flutter', 'Firebase'], lvl: 'intermediate', min: 40000, max: 60000, days: 45, st: 'open', ago: 7,
    desc: 'A gamified quiz app for students with daily challenges, leaderboards and offline mode, backed by Firebase.', apps: ['vikram', 'manoj', 'deepak', 'shreya', 'divya'] },
  { key: 'K5', c: 'kavya', cat: 7, title: 'Animated characters for kids\' courses (draft)', skills: ['Motion Graphics', 'Blender'], lvl: 'expert', min: 30000, max: 50000, days: 30, st: 'draft', ago: 9,
    desc: 'Draft: two friendly 3D mascot characters with 10 short animations each for our primary school courses.' },

  // ---------------- Aditya / TravelTrail
  { key: 'T1', c: 'aditya', cat: 6, title: 'Google Ads campaign setup for holiday packages', skills: ['Google Ads', 'SEO'], lvl: 'expert', min: 12000, max: 20000, days: 30,
    desc: 'Set up and optimise Search and Performance Max campaigns for our Kerala and Ladakh packages, with conversion tracking and a weekly report.',
    k: { f: 'abhishek', sc: 'completed', ms: ['R', 'R'], bid: 16000, end: 35 } },
  { key: 'T2', c: 'aditya', cat: 2, title: 'Travel booking app in React Native', skills: ['React Native', 'Firebase'], lvl: 'intermediate', min: 45000, max: 70000, days: 55,
    desc: 'Customer app to browse packages, customise itineraries, pay a booking amount and receive trip documents. Admin panel exists already.',
    k: { f: 'deepak', sc: 'active', ms: ['P'], bid: 58000, end: 0.2, pendingOrder: true } },
  { key: 'T3', c: 'aditya', cat: 4, title: 'Travel blog content - 20 destination guides', skills: ['Blog Writing', 'Content Writing', 'SEO'], lvl: 'intermediate', min: 15000, max: 25000, days: 30, st: 'open', ago: 9,
    desc: '20 SEO-optimised destination guides (1,200-1,500 words) for Indian destinations with itineraries, budgets and local food tips.', apps: ['priyanka', 'joseph', 'nandini', 'swati', 'kiran', 'megha'] },
  { key: 'T4', c: 'aditya', cat: 1, title: 'Hotel booking API integration', skills: ['Node.js', 'Express.js'], lvl: 'expert', min: 30000, max: 45000, days: 25, st: 'closed', ago: 95,
    desc: 'Integrate a hotel inventory API into our booking backend. Closed - our vendor now provides a ready plugin.', apps: ['karthik', 'divya', 'arvind', 'neha'] },

  // ---------------- Fatima / CareBridge
  { key: 'F1', c: 'fatima', cat: 8, title: 'Patient data security hardening', skills: ['AWS', 'Linux', 'Cybersecurity'], lvl: 'expert', min: 30000, max: 45000, days: 21,
    desc: 'Harden our AWS setup for patient records: encryption at rest, IAM clean-up, backups, VPN access for clinics and audit logging, aligned with DPDP Act requirements.',
    k: { f: 'suresh', sc: 'completed', ms: ['R', 'R'], bid: 38000, end: 146 } },
  { key: 'F2', c: 'fatima', cat: 1, title: 'Clinic appointment booking system', skills: ['React', 'Node.js', 'MySQL'], lvl: 'expert', min: 45000, max: 60000, days: 40,
    desc: 'Online appointment booking for 6 clinics: doctor schedules, slot booking, SMS/WhatsApp reminders, receptionist dashboard and daily reports.',
    k: { f: 'divya', sc: 'completed', ms: ['R', 'R', 'R'], bid: 52000, end: 52, noFreelancerReview: true } },
  { key: 'F3', c: 'fatima', cat: 2, title: 'iOS patient app for appointments and reports', skills: ['iOS', 'Swift'], lvl: 'intermediate', min: 60000, max: 85000, days: 60,
    desc: 'Native iOS app for patients: book appointments, view lab reports, prescriptions and pay bills. Uses our existing booking API.',
    k: { f: 'shreya', sc: 'active', ms: ['R', 'I', 'P'], bid: 72000, end: 6 } },
  { key: 'F4', c: 'fatima', cat: 4, title: 'Health awareness blog articles (English + Tamil)', skills: ['Content Writing', 'Translation'], lvl: 'intermediate', type: 'hourly', min: 400, max: 700, days: 30, st: 'open', ago: 3,
    desc: 'Monthly health awareness articles reviewed by our doctors, published in English and Tamil. Around 15 hours per month.', apps: ['swati', 'priyanka', 'nandini', 'joseph'] },

  // ---------------- Rohan / UrbanNest
  { key: 'O1', c: 'rohan', cat: 7, title: 'Property walkthrough video editing', skills: ['Video Editing', 'Adobe Premiere Pro'], lvl: 'intermediate', min: 8000, max: 14000, days: 10,
    desc: 'Edit 8 property walkthrough videos (2-3 minutes each) from phone footage with stabilisation, music, captions and our branding.',
    k: { f: 'prakash', sc: 'completed', ms: ['R', 'R'], bid: 11000, end: 19 } },
  { key: 'O2', c: 'rohan', cat: 1, title: 'Property listing portal with search and filters', skills: ['React', 'Node.js', 'MySQL'], lvl: 'expert', min: 50000, max: 70000, days: 45,
    desc: 'Listing portal for rental and resale properties in Delhi NCR: map search, filters, photo galleries, verified badges and lead forms that go to our sales team.',
    k: { f: 'divya', sc: 'disputed', ms: ['R', 'DS'], bid: 60000, end: 1.5 } },
  { key: 'O3', c: 'rohan', cat: 3, title: 'Logo design for UrbanNest Realty', skills: ['Logo Design', 'Graphic Design'], lvl: 'entry', min: 5000, max: 9000, days: 10,
    desc: 'A clean, trustworthy logo for our real estate brand with a house/nest motif.',
    k: { f: 'gokul', sc: 'cancelled', ms: ['P'], bid: 7000, end: 40 } },
  { key: 'O4', c: 'rohan', cat: 6, title: 'Lead generation landing page + Meta ads', skills: ['Meta Ads', 'Social Media Marketing'], lvl: 'intermediate', min: 15000, max: 25000, days: 30, st: 'open', ago: 2,
    desc: 'Run Meta lead ads for our Gurugram rental listings with a landing page, CRM integration and a target cost per lead under Rs 250.', apps: ['abhishek', 'megha', 'kiran'] },

  // ---------------- Lakshmi / Thread & Loom
  { key: 'L1', c: 'lakshmi', cat: 1, title: 'Boutique e-commerce website', skills: ['WordPress', 'HTML/CSS'], lvl: 'entry', min: 12000, max: 20000, days: 25,
    desc: 'Simple online store for 80 sarees and kurtas with size guides, WhatsApp chat and UPI payments.',
    k: { f: 'ritika', sc: 'completed', ms: ['R', 'RR'], bid: 18000, end: 108, lowRating: true } },
  { key: 'L2', c: 'lakshmi', cat: 7, title: 'Instagram reels with motion graphics', skills: ['Motion Graphics', 'After Effects'], lvl: 'intermediate', min: 18000, max: 28000, days: 21,
    desc: '12 Instagram reels showcasing our handloom collections with animated text, weaving close-ups and festive music.',
    k: { f: 'zoya', sc: 'disputed', ms: ['R', 'DV'], bid: 24000, end: 1 } },
  { key: 'L3', c: 'lakshmi', cat: 3, title: 'Product photo retouching (150 images)', skills: ['Adobe Photoshop', 'Graphic Design'], lvl: 'entry', min: 5000, max: 9000, days: 7, st: 'open', ago: 5,
    desc: 'Background clean-up, colour correction and consistent cropping for 150 saree product photos.', apps: ['farhan', 'gokul', 'tanvi', 'aishwarya', 'zoya'] },

  // ---------------- Nikhil / GreenGrid
  { key: 'N1', c: 'nikhil', cat: 1, title: 'Solar ROI calculator web app', skills: ['React', 'Node.js', 'TypeScript'], lvl: 'intermediate', min: 25000, max: 40000, days: 30,
    desc: 'Calculator for homeowners: monthly bill, roof area and location in, system size, subsidy under PM Surya Ghar, savings and payback period out, with a lead form.',
    k: { f: 'divya', sc: 'pending', bid: 34000, end: 0.8,
      ping: [{ by: 'c', h: 18, text: 'Hi Divya, I have sent you the contract offer for the ROI calculator. Happy to jump on a quick call if you have questions about the subsidy rules.' }] } },
  { key: 'N2', c: 'nikhil', cat: 5, title: 'Energy monitoring Power BI dashboard', skills: ['Power BI', 'SQL'], lvl: 'intermediate', min: 25000, max: 35000, days: 21,
    desc: 'Dashboard showing generation, savings and inverter alerts across our 1,200 rooftop installations from the monitoring API exports.',
    k: { f: 'ishita', sc: 'active', ms: ['S'], bid: 30000, end: 1.2 } },
  { key: 'N3', c: 'nikhil', cat: 8, title: 'AWS infrastructure setup with Terraform', skills: ['AWS', 'Docker', 'CI/CD'], lvl: 'expert', min: 35000, max: 50000, days: 30,
    desc: 'Set up VPC, ECS, RDS and CI/CD for our customer portal using Terraform, with staging and production environments and cost alerts.',
    k: { f: 'suresh', sc: 'active', ms: ['R', 'V'], bid: 40000, end: 2.5 } },
  { key: 'N4', c: 'nikhil', cat: 4, title: 'ESG sustainability report writing', skills: ['Technical Writing', 'Content Writing'], lvl: 'expert', min: 20000, max: 30000, days: 21, st: 'closed', ago: 52,
    desc: 'Write our first ESG report (25 pages). Closed - handled by our auditors.', apps: ['nandini', 'joseph', 'priyanka'] },

  // ---------------- Pooja / Spice Route
  { key: 'Q1', c: 'pooja', cat: 2, title: 'Food delivery app in Flutter', skills: ['Flutter', 'Firebase'], lvl: 'intermediate', min: 70000, max: 100000, days: 60,
    desc: 'Customer app for our cloud kitchen: menu, cart, Razorpay, live order status, ratings and push notifications. Backend API is ready.',
    k: { f: 'vikram', sc: 'completed', ms: ['R', 'R', 'R', 'R'], bid: 90000, end: 248 } },
  { key: 'Q2', c: 'pooja', cat: 3, title: 'Restaurant menu and brand design', skills: ['UI/UX Design', 'Graphic Design', 'Figma'], lvl: 'intermediate', min: 12000, max: 18000, days: 14,
    desc: 'Menu design for app and print, food category icons and brand colours for our new Spice Route identity.',
    k: { f: 'tanvi', sc: 'completed', ms: ['R', 'R'], bid: 15000, end: 166 } },
  { key: 'Q3', c: 'pooja', cat: 1, title: 'Restaurant website with online ordering', skills: ['React', 'Next.js'], lvl: 'intermediate', min: 30000, max: 45000, days: 30,
    desc: 'Website with menu, online ordering (pickup + delivery), table reservations and an order dashboard for the kitchen.',
    k: { f: 'neha', sc: 'declined', bid: 44000, end: 5 }, apps: ['divya', 'harish', 'ritika', 'karthik'] },
  { key: 'Q4', c: 'pooja', cat: 6, title: 'Email marketing campaigns for the festive season', skills: ['Email Marketing', 'Copywriting'], lvl: 'intermediate', type: 'hourly', min: 500, max: 900, days: 30, st: 'open', ago: 4,
    desc: 'Plan and write 8 email campaigns for Durga Puja and Diwali offers, set up in Mailchimp with segments and A/B tests.', apps: ['abhishek', 'joseph', 'megha'] },

  // ---------------- extra history (spreads the "jobs posted" chart) and fresh web jobs for freelancer recommendations
  { key: 'M5', c: 'meera', cat: 1, title: 'B2B wholesale ordering portal for retailers', skills: ['React', 'Node.js', 'MySQL'], lvl: 'expert', min: 40000, max: 60000, days: 35,
    desc: 'Portal where our 40 retail partners can place bulk orders, see tiered prices, download GST invoices and track deliveries.',
    k: { f: 'divya', sc: 'completed', ms: ['R', 'R', 'R'], bid: 48000, end: 92 } },
  { key: 'X1', c: 'priya', cat: 3, title: 'Illustrations for TaskNest onboarding screens', skills: ['Illustration', 'Graphic Design'], lvl: 'intermediate', min: 8000, max: 14000, days: 14, st: 'closed', ago: 330,
    desc: 'Six friendly spot illustrations for our onboarding flow. Closed - we used an illustration library instead.', apps: ['farhan', 'aishwarya', 'sneha'] },
  { key: 'X2', c: 'pooja', cat: 6, title: 'Zomato and Swiggy listing optimisation', skills: ['Content Marketing', 'Copywriting'], lvl: 'entry', min: 5000, max: 9000, days: 10, st: 'closed', ago: 275,
    desc: 'Rewrite our menu descriptions and fix photos on food delivery apps. Closed - handled in-house.', apps: ['megha', 'joseph', 'priyanka'] },
  { key: 'X3', c: 'kavya', cat: 8, title: 'Office network and Wi-Fi setup for new studio', skills: ['Network Administration', 'Linux'], lvl: 'intermediate', min: 15000, max: 25000, days: 7, st: 'cancelled', ago: 240,
    desc: 'Network cabling plan, Wi-Fi access points and a firewall for our recording studio. Cancelled - studio move postponed.', apps: ['anil', 'suresh'] },
  { key: 'X4', c: 'siddharth', cat: 4, title: 'Privacy policy and terms rewrite in plain English', skills: ['Technical Writing', 'Proofreading'], lvl: 'expert', min: 10000, max: 15000, days: 10, st: 'closed', ago: 205,
    desc: 'Rewrite our privacy policy and loan terms in plain English and Hindi. Closed - our legal team took it over.', apps: ['nandini', 'swati'] },
  { key: 'X5', c: 'fatima', cat: 7, title: 'Doctor introduction videos for the website', skills: ['Video Editing'], lvl: 'entry', min: 6000, max: 10000, days: 10, st: 'closed', ago: 170,
    desc: '12 short doctor introduction videos (60s each). Closed - postponed to next year.', apps: ['prakash', 'zoya'] },
  { key: 'X6', c: 'rahul', cat: 5, title: 'Tableau to Power BI migration', skills: ['Power BI', 'Tableau'], lvl: 'intermediate', min: 20000, max: 30000, days: 21, st: 'closed', ago: 115,
    desc: 'Migrate 6 Tableau dashboards to Power BI. Closed - the client renewed Tableau.', apps: ['ishita', 'ananya', 'sanjay'] },
  { key: 'W1', c: 'fatima', cat: 1, title: 'Patient feedback portal (React + Node.js)', skills: ['React', 'Node.js', 'MySQL'], lvl: 'intermediate', min: 20000, max: 30000, days: 21, st: 'open', ago: 1,
    desc: 'A simple portal where patients rate their visit by QR code, with a dashboard for clinic managers showing trends per doctor and branch.', apps: ['harish', 'ritika'] },
  { key: 'W2', c: 'lakshmi', cat: 1, title: 'Next.js storefront upgrade with TypeScript', skills: ['Next.js', 'TypeScript', 'React'], lvl: 'expert', min: 45000, max: 65000, days: 40, st: 'open', ago: 2,
    desc: 'Move our WordPress boutique store to a fast Next.js storefront with a headless CMS, keeping UPI payments and WhatsApp chat.', apps: ['neha'] },

  // ---------------- spam job removed by admin
  { key: 'V1', c: 'vinod', cat: 4, title: 'Earn Rs 40,000/week - simple data entry from home', skills: ['Content Writing'], lvl: 'entry', min: 500, max: 1000, days: 7, st: 'open', ago: 13, removed: 11.5,
    desc: 'Simple copy paste work from home. Pay Rs 999 registration fee to get started. Unlimited earning!' },
];

// ------------------------------------------------------------------ text pools
const COVER = [
  'Hi {c}, I read your brief for "{job}" carefully. I have delivered very similar work before - most recently {exp} - so I can move fast without cutting corners. I would start with a short call to confirm scope, then share progress every few days. Happy to adjust the milestones to suit you.',
  'Hello {c}! "{job}" is right in my area of expertise. My plan: confirm requirements in the first two days, deliver in clear milestones and keep you updated on chat. Relevant work: {exp}. I am available to start this week.',
  'Hi {c}, thanks for the detailed description. I have {years} years of experience as a {title} and have worked on projects like {exp}. I will break this into milestones with a demo at each step so there are no surprises. Looking forward to discussing it.',
  'Namaste {c}, I would love to help with "{job}". I focus on quality and clear communication - you will always know what I am working on. Previous project: {exp}. I can also suggest a few improvements once I see your current setup.',
  'Hi {c}, I can deliver this within {days} days. I have done this kind of work for clients in {industry} before ({exp}) and understand what matters to your customers. Please check my portfolio - happy to answer any questions.',
  'Hello {c}, my approach for "{job}": quick discovery call, a first deliverable within a week, then iterations based on your feedback. I am a {title} with {years} years of experience. Recent relevant work: {exp}.',
];
const SUBMIT_NOTES = {
  1: ['Deployed to the staging URL and pushed the code to your repository. Test logins are in the README.', 'All screens are responsive and connected to the API. I have added a short Loom video walking through the changes.', 'Completed with unit tests for the critical paths. Staging link and test data are in the shared doc.'],
  2: ['New build is on TestFlight / Firebase App Distribution. Release notes are attached in the shared doc.', 'All flows from the designs are implemented and tested on Android 10-14 and iOS 16-17.', 'APK and iOS build shared; crash-free in my testing on 6 devices.'],
  3: ['Figma file updated - see the "Final" page. Exports are in the shared Drive folder.', 'Three concepts with rationale are in the PDF. Let me know which direction you like.', 'Final files delivered in AI, SVG and PNG with a one-page usage guide.'],
  4: ['Shared Google Doc with all pieces, tracked changes off. Grammarly and plagiarism reports attached.', 'Batch delivered in the shared folder, formatted for your CMS with meta descriptions.', 'Proofread twice; glossary of terms used is at the end of the document.'],
  5: ['Notebook, cleaned data and the dashboard link are in the shared folder. Summary of findings on page 1 of the report.', 'Model metrics (AUC, precision/recall) and SHAP plots are in the report. Scoring script included.', 'Dashboard published to your workspace with scheduled refresh configured.'],
  6: ['Monthly report attached: traffic, rankings and actions taken. Next month plan included.', 'Campaigns are live; tracking verified in GA4. Report with first-week numbers attached.', 'Content calendar executed and report attached with reach, engagement and leads.'],
  7: ['First cut uploaded to Drive (1080p). Timestamps for feedback welcome.', 'Final videos exported in 16:9 and 9:16 with captions burned in and separate SRT files.', 'All versions uploaded with music licence details in the folder.'],
  8: ['Changes applied in staging and production; runbook and architecture diagram are in the repo.', 'Assessment report and remediation plan attached. Critical items are already fixed.', 'Terraform code pushed; pipeline is green. Handover notes are in the wiki.'],
};
const REVISION_FEEDBACK = {
  1: ['Looks good overall. Please fix the layout on smaller phones and use our brand font for headings.', 'The checkout flow should keep the cart if the payment fails. Also the admin table needs pagination.', 'Can you add form validation messages and make the dashboard load faster?'],
  2: ['App crashes when I go back from the cart on my Redmi phone - please check. Also increase the tap area of icons.', 'Please add pull-to-refresh on the orders screen and fix the dark mode colours.'],
  3: ['We like concept 2. Can you try a bolder weight and a slightly warmer colour?', 'Please align the icons to the grid and add the dark mode variants for the tables.'],
  4: ['Tone is a bit too formal - please make it warmer and shorter. Also add keywords for each product.', 'A few technical terms are translated literally; please use the glossary we shared.'],
  5: ['Please add a filter by region and explain the forecast assumptions in the report.', 'Can you include a confusion matrix and the top 10 churn drivers in plain language?'],
  6: ['Please include competitor keyword gaps in the report and fix the meta titles on category pages.', 'Can we test two more ad creatives before scaling budget?'],
  7: ['Music is too loud over the voice-over, and please slow down the first text animation.', 'Please use the approved storyboard order and add product close-ups.'],
  8: ['Please restrict SSH to the VPN range and add cost alerts for the staging account.', 'Add the RDS backup retention policy to the Terraform and document the rollback steps.'],
};
const APPROVE_FEEDBACK = [null, 'Looks great, thank you!', 'Perfect - approved.', 'Great work, exactly what we needed.', 'Approved. Thanks for the quick turnaround!', 'Very happy with this.'];
const MSG = {
  kickoffC: ['Hi {f}, welcome aboard! Excited to get started on "{job}".', 'Hi {f}, thanks for accepting the contract. I have added the milestones - let me know if the scope looks right.', 'Welcome {f}! Sharing the brief and access details in a moment.'],
  kickoffF: ['Thanks {c}! The milestones look good. I will start as soon as the first one is funded.', 'Thank you {c}, looking forward to it. Could you share any reference links or brand assets?', 'Great to be working together, {c}. I will share a plan by tomorrow.'],
  funded: ['I have funded "{m}". Go ahead!', 'Funded "{m}" - you can start.', 'Payment for "{m}" is done.'],
  progressF: ['Quick update on "{m}": about 60% done. Sharing a preview by tomorrow.', 'Small question on "{m}" - do you want this in English only or bilingual?', 'Progress update: the main part of "{m}" is ready, polishing the details now.', 'Could you share the login/access I need for "{m}"?'],
  progressC: ['Thanks for the update!', 'Sure, sending it over now.', 'Looks good so far, keep going.', 'Bilingual please - Tamil and English.'],
  submitted: ['I have submitted "{m}" for review. Notes are in the submission.', '"{m}" is ready for your review.', 'Submitted "{m}". Let me know if you want any changes.'],
  revisionF: ['Got it, I will push the changes by tomorrow.', 'Thanks for the feedback - working on it now.', 'Makes sense. Updated version coming soon.'],
  approved: ['Approved "{m}" - great work!', 'Released the payment for "{m}". Thank you!', 'Approved. Really happy with "{m}".'],
  thanksF: ['Thank you {c}, it was a pleasure working with you. Happy to help with future projects!', 'Thanks a lot {c}! Please do leave a review when you get time.'],
  thanksC: ['Thanks {f}! Will definitely work with you again.', 'Great job {f}, we will be in touch for the next phase.'],
};
const REVIEW_C2F = {
  high: ['{f} delivered exactly what we needed, ahead of schedule. Excellent communication throughout.', 'Fantastic work. {f} understood our business quickly and suggested improvements we had not thought of.', 'Highly professional and very responsive. Will definitely hire {f} again.', 'Top quality work and great attention to detail. Thank you {f}!'],
  mid: ['Good work overall. A couple of small delays, but {f} kept us informed and fixed everything we asked.', '{f} did a solid job. Needed one extra round of revisions but the final result is good.'],
  low: ['The final site works, but it took several rounds of fixes and missed the original deadline.', 'Communication was slow at times and we had to chase for updates.'],
};
const REVIEW_F2C = {
  high: ['Clear requirements and quick feedback. {c} is a great client to work with.', 'Very organised client - milestones funded on time and feedback was always specific.', 'A pleasure to work with {c}. Respectful, prompt and clear about priorities.', 'Great collaboration. {c} paid promptly and was open to suggestions.'],
  mid: ['Good client. Requirements changed a bit midway, but payments were on time.', 'Feedback took a few days at times, otherwise a smooth project.'],
};

// ------------------------------------------------------------------ generation state
let ids;
let userFirstActivity;
let state;
const IPS = ['49.204.112.37', '103.21.58.140', '117.213.44.9', '106.51.77.212', '157.49.180.66', '122.164.3.198', '27.62.141.75', '182.73.20.104'];

const touch = (userId, ago) => { userFirstActivity[userId] = Math.max(userFirstActivity[userId] || 0, ago); };
const log = (userId, action, entityType, entityId, details, ago) => {
  add('activity_logs', { user_id: userId, action, entity_type: entityType, entity_id: entityId, details: details ?? null, ip_address: userId ? pick(IPS) : null, created_at: at(ago) });
};
/** Notification; read unless recent. `forceUnread` keeps it unread regardless of age. */
const notify = (userId, type, title, message, link, ago, { forceUnread = false, forceRead = false } = {}) => {
  let read = ago > 3 * D ? 1 : (chance(0.2) ? 1 : 0);
  if (forceUnread) read = 0;
  if (forceRead) read = 1;
  add('notifications', { user_id: userId, type, title: title.slice(0, 200), message: message.slice(0, 500), link, is_read: read, created_at: at(ago) });
};
const money = (n) => `INR ${Number(n).toFixed(2)}`;

// ------------------------------------------------------------------ users & profiles
function buildUsers() {
  add('users', { id: ADMIN_ID, full_name: 'Platform Admin', email: `admin@${EMAIL_DOMAIN}`, password_hash: PASSWORD_HASH, role: 'admin', status: 'active', email_verified: 1,
    profile_completed: 1, is_demo: 1, last_login_at: at(35), created_at: at(400 * D), updated_at: at(35) });
  for (const p of ALL_PEOPLE) {
    p.userRow = add('users', { id: p.id, full_name: p.name, email: email(p), password_hash: PASSWORD_HASH, role: p.role,
      status: p.suspended ? 'suspended' : 'active', email_verified: p.fresh ? 0 : 1, profile_completed: p.fresh ? 0 : 1, is_demo: 1,
      last_login_at: null, created_at: null, updated_at: null });
  }
}

function buildProfiles() {
  for (const c of CLIENTS) {
    c.profile = add('client_profiles', { user_id: c.id, company_name: c.company, company_description: c.desc, industry: c.industry, location: c.location,
      phone: c.phone, website: c.website, rating_avg: 0, rating_count: 0 });
  }
  for (const f of FREELANCERS) {
    if (f.fresh) {
      f.profile = add('freelancer_profiles', { user_id: f.id, title: null, bio: null, hourly_rate: null, experience_level: 'entry', years_experience: 0, experience_summary: null,
        availability: 'available', location: null, is_verified: 0, rating_avg: 0, rating_count: 0, completed_projects: 0 });
      continue;
    }
    f.profile = add('freelancer_profiles', { user_id: f.id, title: f.title, bio: f.bio, hourly_rate: f.rate, experience_level: f.level, years_experience: f.years,
      experience_summary: f.summary, availability: f.avail, location: f.city, is_verified: f.verified ? 1 : 0, rating_avg: 0, rating_count: 0, completed_projects: 0 });
    for (const s of skillIds(f.skills)) add('freelancer_skills', { freelancer_id: f.id, skill_id: s });
    f.portfolio.forEach(([title, description], i) => add('portfolio_projects', {
      freelancer_id: f.id, title, description, project_url: `https://example.com/portfolio/${f.key}/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`,
      image_url: null, created_at: null, _ago: i }));
    f.edu.forEach(([institution, degree, field, sy, ey]) => add('education', { freelancer_id: f.id, institution, degree, field_of_study: field, start_year: sy, end_year: ey, created_at: null }));
    f.certs.forEach(([name, issuer, date]) => add('certifications', { freelancer_id: f.id, name, issuer, issue_date: date, credential_url: null, created_at: null }));
  }
}

// ------------------------------------------------------------------ proposals
function proposalStatusesFor(job, n, mode) {
  // mode: 'open' | 'fresh' | 'closed' | 'hired' (others lose) | 'pendingOffer'
  return Array.from({ length: n }, () => {
    const r = rnd();
    if (mode === 'closed') return r < 0.8 ? 'rejected' : 'withdrawn';
    if (mode === 'hired') return r < 0.88 ? 'rejected' : 'withdrawn';
    if (mode === 'fresh') return r < 0.65 ? 'submitted' : r < 0.9 ? 'viewed' : 'shortlisted';
    if (mode === 'pendingOffer') return r < 0.3 ? 'viewed' : r < 0.75 ? 'shortlisted' : 'submitted';
    return r < 0.35 ? 'submitted' : r < 0.62 ? 'viewed' : r < 0.8 ? 'shortlisted' : r < 0.9 ? 'rejected' : 'withdrawn';
  });
}

function bidFor(job, f) {
  if (job.type === 'hourly') return Math.max(job.min, Math.min(job.max + 100, Math.round((f.rate * (0.85 + rnd() * 0.3)) / 50) * 50));
  const lo = job.min * 0.9;
  const hi = job.max * 1.05;
  return Math.max(500, Math.round((lo + rnd() * (hi - lo)) / 500) * 500);
}

function addProposal(job, f, { status, ago, bid, decisionAgo }) {
  const c = P[job.c];
  const id = ++ids.proposal;
  const cover = fill(pick(COVER), { c: first(c.name), job: job.title, exp: (f.portfolio[0]?.[0] || 'a similar project').toLowerCase(), years: f.years, title: f.title.toLowerCase(),
    days: job.days, industry: (c.industry || 'your industry').toLowerCase() });
  const deliveryDays = Math.max(3, job.days + ri(-5, 5));
  const row = add('proposals', { id, job_id: job.id, freelancer_id: f.id, cover_letter: cover, bid_amount: bid ?? bidFor(job, f), delivery_days: deliveryDays,
    relevant_experience: f.portfolio.map((p) => p[0]).join(', ') || null, additional_comments: chance(0.25) ? 'Available for a call any weekday after 6 pm IST.' : null,
    status, created_at: at(ago), updated_at: at(decisionAgo ?? ago) });
  touch(f.id, ago);
  log(f.id, 'proposal.submit', 'proposal', id, { jobId: job.id }, ago);
  notify(c.id, 'proposal_received', 'New proposal received', `${f.name} sent a proposal for "${job.title}".`, `/client/jobs/${job.id}/proposals`, ago);
  const dAgo = decisionAgo ?? later(ago, ri(3, 40) * H);
  if (['viewed', 'shortlisted', 'rejected', 'accepted'].includes(status) && chance(0.8)) {
    const vAgo = later(ago, ri(1, 20) * H);
    notify(f.id, 'proposal_viewed', 'Proposal viewed', `The client viewed your proposal for "${job.title}".`, '/freelancer/proposals', Math.max(vAgo, dAgo));
  }
  if (status === 'shortlisted') {
    log(c.id, 'proposal.shortlist', 'proposal', id, null, dAgo);
    notify(f.id, 'proposal_shortlisted', 'Proposal shortlisted', `Your proposal for "${job.title}" was shortlisted.`, '/freelancer/proposals', dAgo);
  }
  if (status === 'rejected') {
    notify(f.id, 'proposal_rejected', job.hiredOther ? 'Proposal not selected' : 'Proposal rejected',
      job.hiredOther ? `Another freelancer was hired for "${job.title}".` : `Your proposal for "${job.title}" was not selected.`, job.hiredOther ? `/jobs/${job.id}` : '/freelancer/proposals', dAgo);
    if (!job.hiredOther) log(c.id, 'proposal.reject', 'proposal', id, null, dAgo);
  }
  if (status === 'withdrawn') log(f.id, 'proposal.withdraw', 'proposal', id, null, dAgo);
  return row;
}

// ------------------------------------------------------------------ contracts
function planMilestones(job, codes, agreed) {
  const phases = PHASES[job.cat];
  const split = SPLITS[codes.length];
  let remaining = agreed;
  return codes.map((code, i) => {
    const amount = i === codes.length - 1 ? remaining : Math.round((agreed * split[i]) / 100 / 500) * 500;
    remaining -= amount;
    const [title, deliverables] = phases[i];
    return { code, seq: i + 1, title, deliverables, amount, description: `${title} for "${job.title}".` };
  });
}

/** Forward timeline (minutes after the freelancer accepted). Returns milestones with event offsets + extra events. */
function timeline(job, ms, spec) {
  let cur = ri(1, 3) * H; // milestones created
  const createdOff = cur;
  const events = [];
  let stopped = false;
  for (const m of ms) {
    m.createdOff = createdOff + ri(0, 20);
    const work = ri(5, 13) * D + ri(0, 600);
    if (m.code === 'P' || stopped) {
      const nominalFund = cur + ri(1, 3) * D;
      m.dueOff = nominalFund + work + ri(0, 2) * D;
      cur = m.dueOff;
      stopped = true;
      continue;
    }
    m.fundOff = cur + (m.seq === 1 ? ri(2, 18) * H : ri(2, 30) * H);
    if (m.code === 'X') {
      m.refundOff = m.fundOff + ri(1, 3) * D;
      m.dueOff = m.fundOff + work;
      cur = m.refundOff;
      continue;
    }
    if (m.code === 'F') { m.dueOff = m.fundOff + work + ri(1, 3) * D; stopped = true; continue; }
    m.startOff = m.fundOff + ri(2, 20) * H;
    m.dueOff = m.startOff + work + ri(0, 2) * D;
    if (m.code === 'I') { stopped = true; continue; }
    if (m.code === 'DI') { m.dispute = { raisedOff: m.startOff + ri(12, 16) * D }; stopped = true; continue; }
    if (m.code === 'DX') {
      const raisedOff = m.startOff + ri(14, 18) * D;
      m.dispute = { raisedOff, reviewOff: raisedOff + ri(20, 30) * H, resolveOff: raisedOff + ri(3, 5) * D };
      m.refundOff = m.dispute.resolveOff;
      cur = m.refundOff;
      continue;
    }
    m.submits = [m.startOff + work];
    if (m.code === 'S') { stopped = true; continue; }
    if (m.code === 'DS') {
      const raisedOff = m.submits[0] + ri(8, 10) * D;
      m.dispute = { raisedOff, reviewOff: raisedOff + ri(18, 30) * H };
      stopped = true;
      continue;
    }
    if (m.code === 'V' || m.code === 'DV') {
      m.revisionOffs = [m.submits[0] + ri(8, 40) * H];
      if (m.code === 'DV') {
        const raisedOff = m.revisionOffs[0] + ri(4, 6) * D;
        m.dispute = { raisedOff, reviewOff: raisedOff + ri(16, 26) * H, awaitingOff: raisedOff + ri(2, 3) * D };
      }
      stopped = true;
      continue;
    }
    if (m.code === 'RR') {
      m.revisionOffs = [m.submits[0] + ri(8, 40) * H];
      m.submits.push(m.revisionOffs[0] + ri(1, 3) * D + ri(0, 600));
    }
    if (m.code === 'DR') {
      const raisedOff = m.submits[0] + ri(2, 4) * D;
      m.dispute = { raisedOff, reviewOff: raisedOff + ri(18, 30) * H, resolveOff: raisedOff + ri(4, 6) * D };
      m.approveOff = m.dispute.resolveOff;
    } else {
      m.approveOff = m.submits[m.submits.length - 1] + ri(6, 54) * H;
    }
    cur = m.approveOff;
  }
  if (spec.rejectedDispute) {
    const m1 = ms[0];
    const raisedOff = m1.approveOff + ri(2, 3) * D;
    events.push({ type: 'rejectedDispute', raisedOff, reviewOff: raisedOff + ri(12, 20) * H, resolveOff: raisedOff + ri(2, 3) * D });
  }
  return { events, cur };
}

function lastRealOffset(ms, events) {
  let mx = 0;
  const bump = (v) => { if (v !== undefined && v > mx) mx = v; };
  for (const m of ms) {
    bump(m.createdOff); bump(m.fundOff); bump(m.startOff); bump(m.refundOff); bump(m.approveOff);
    (m.submits || []).forEach(bump); (m.revisionOffs || []).forEach(bump);
    if (m.dispute) Object.values(m.dispute).forEach(bump);
  }
  for (const e of events) Object.values(e).forEach((v) => typeof v === 'number' && bump(v));
  return mx;
}

const thread = [];
function say(conv, senderId, body, ago) { conv.msgs.push({ senderId, body, ago }); }

function buildContractJob(job) {
  const spec = job.k;
  const c = P[job.c];
  const f = P[spec.f];
  const contractId = ++ids.contract;
  const status = { completed: 'completed', active: 'active', disputed: 'disputed', pending: 'pending', declined: 'cancelled', cancelled: 'cancelled' }[spec.sc];
  const agreed = spec.bid;

  // --- timeline anchoring
  let ms = [];
  let tl = { events: [] };
  let acceptedAgo = null;
  let createdAgo;
  let endAgo = spec.end * D;
  let completedAgo = null;
  let cancelledAgo = null;
  if (['completed', 'active', 'disputed', 'cancelled'].includes(spec.sc)) {
    ms = planMilestones(job, spec.ms, agreed);
    tl = timeline(job, ms, spec);
    let lastOff = lastRealOffset(ms, tl.events);
    if (spec.sc === 'completed' && spec.ms.includes('DX')) {
      // client completes manually after the refund decision
      lastOff += ri(20, 40) * H;
      tl.manualCompleteOff = lastOff;
    }
    if (spec.sc === 'cancelled') { lastOff = ms[0].createdOff + ri(8, 14) * D; tl.cancelOff = lastOff; }
    acceptedAgo = endAgo + lastOff;
    createdAgo = acceptedAgo + ri(5, 30) * H;
    if (spec.sc === 'completed') completedAgo = endAgo;
    if (spec.sc === 'cancelled') cancelledAgo = endAgo;
  } else if (spec.sc === 'pending') {
    createdAgo = endAgo;
  } else { // declined
    createdAgo = endAgo + ri(20, 40) * H;
    cancelledAgo = endAgo;
  }
  const off = (o) => acceptedAgo - o;

  // --- job
  const windowDays = ri(3, 9);
  const publishedAgo = createdAgo + windowDays * D + ri(0, 600);
  const jobCreatedAgo = publishedAgo + ri(10, 360);
  const jobStatus = { completed: 'completed', active: 'in_progress', disputed: 'in_progress', pending: 'open', declined: 'open', cancelled: 'cancelled' }[spec.sc];
  job.hiredOther = ['completed', 'active', 'disputed', 'cancelled'].includes(spec.sc);
  const expectedEndAgo = (acceptedAgo ?? createdAgo) - job.days * D;
  addJobRow(job, { status: jobStatus, createdAgo: jobCreatedAgo, publishedAgo, deadlineAgo: expectedEndAgo - ri(3, 10) * D, updatedAgo: completedAgo ?? cancelledAgo ?? acceptedAgo ?? createdAgo });

  // --- proposals: winner + others
  const winnerAgo = publishedAgo - ri(4, 30) * H;
  const others = shuffle((job.apps ? job.apps : POOL[job.cat]).filter((k) => k !== spec.f && P[k] && !P[k].fresh && !P[k].suspended))
    .slice(0, job.apps ? job.apps.length : ri(1, 4));
  const mode = spec.sc === 'pending' || spec.sc === 'declined' ? 'pendingOffer' : 'hired';
  const st = proposalStatusesFor(job, others.length, mode);
  const decision = acceptedAgo ?? createdAgo;
  const props = others.map((k, i) => ({ f: P[k], status: st[i], ago: publishedAgo - ri(2, Math.max(3, Math.floor((publishedAgo - createdAgo) / H) - 2)) * H }));
  props.push({ f, status: spec.sc === 'declined' ? 'rejected' : 'accepted', ago: winnerAgo, winner: true });
  props.sort((a, b) => b.ago - a.ago);
  let winnerProposal;
  for (const p of props) {
    const dAgo = p.winner ? createdAgo : p.status === 'withdrawn' ? later(p.ago, ri(1, 3) * D) : p.status === 'rejected' ? decision : later(p.ago, ri(2, 30) * H);
    const saveHired = job.hiredOther;
    if (p.winner) job.hiredOther = false;
    const row = addProposal(job, p.f, { status: p.status === 'rejected' && p.winner ? 'rejected' : p.status, ago: p.ago, bid: p.winner ? agreed : undefined,
      decisionAgo: p.winner ? (spec.sc === 'declined' ? cancelledAgo : createdAgo) : dAgo });
    job.hiredOther = saveHired;
    if (p.winner) winnerProposal = row;
  }
  job.proposalsCount = props.filter((p) => p.status !== 'withdrawn').length;
  job.row.proposals_count = job.proposalsCount;

  // proposal accepted -> contract created
  const number = ref('CTR', createdAgo);
  log(c.id, 'proposal.accept', 'proposal', winnerProposal.id, { contractId }, createdAgo);
  notify(f.id, 'proposal_accepted', 'Your proposal was accepted!', `The client accepted your proposal for "${job.title}". Review and accept the contract to start.`, `/contracts/${contractId}`, createdAgo,
    spec.sc === 'pending' ? { forceUnread: true } : {});
  notify(c.id, 'contract_created', 'Contract created', `A contract for "${job.title}" was sent to ${f.name}.`, `/contracts/${contractId}`, createdAgo, { forceRead: true });

  const contract = add('contracts', { id: contractId, contract_number: number, job_id: job.id, proposal_id: winnerProposal.id, client_id: c.id, freelancer_id: f.id,
    title: job.title, agreed_amount: agreed, start_date: dateAt(acceptedAgo ?? createdAgo), expected_end_date: dateAt(expectedEndAgo),
    terms: CONTRACT_TERMS, status, accepted_at: acceptedAgo !== null ? at(acceptedAgo) : null, completed_at: completedAgo !== null ? at(completedAgo) : null,
    cancelled_at: cancelledAgo !== null ? at(cancelledAgo) : null, created_at: at(createdAgo), updated_at: at(completedAgo ?? cancelledAgo ?? (acceptedAgo !== null ? endAgo : createdAgo)) });
  touch(c.id, jobCreatedAgo);

  const conv = { jobId: job.id, contractId: null, a: c.id, b: f.id, createdBy: c.id, msgs: [] };
  state.convs.push(conv);

  if (spec.sc === 'declined') {
    log(f.id, 'contract.declined', 'contract', contractId, { reason: 'Fully booked for the next 6 weeks' }, cancelledAgo);
    notify(c.id, 'contract_declined', 'Contract offer declined', `${f.name} declined the contract for "${job.title}". Reason: Fully booked for the next 6 weeks`, `/client/jobs/${job.id}/proposals`, cancelledAgo);
    say(conv, c.id, `Hi ${first(f.name)}, I have sent you an offer for "${job.title}". Looking forward to working together!`, createdAgo - 30);
    say(conv, f.id, `Thank you ${first(c.name)}, and sorry - a large project just got extended and I am fully booked for the next 6 weeks. I have declined so you can hire someone else quickly.`, cancelledAgo + 20);
    return;
  }
  if (spec.sc === 'pending') {
    say(conv, f.id, `Hello ${first(c.name)}, thanks for considering my proposal for "${job.title}". Happy to answer any questions.`, winnerAgo - ri(2, 8) * H);
    say(conv, c.id, `Hi ${first(f.name)}, your proposal looks great. Could you share a similar project you have done?`, createdAgo + ri(10, 30) * H);
    say(conv, f.id, `Sure! ${f.portfolio[0]?.[0] || 'My latest project'} is the closest - link is in my portfolio.`, createdAgo + ri(4, 9) * H);
    (spec.ping || []).forEach((p) => say(conv, p.by === 'c' ? c.id : f.id, p.text, p.h * H));
    return;
  }

  // --- active life of the contract
  conv.contractId = contractId;
  conv.createdAgo = acceptedAgo;
  log(f.id, 'contract.accepted', 'contract', contractId, {}, acceptedAgo);
  notify(c.id, 'contract_accepted', 'Contract accepted', `${f.name} accepted "${job.title}". Add and fund the first milestone to start work.`, `/contracts/${contractId}`, acceptedAgo);
  say(conv, c.id, fill(pick(MSG.kickoffC), { f: first(f.name), job: job.title }), acceptedAgo - ri(5, 60));
  say(conv, f.id, fill(pick(MSG.kickoffF), { c: first(c.name) }), acceptedAgo - ri(70, 240));

  let releasedCount = 0;
  for (const m of ms) {
    const mid = ++ids.milestone;
    m.id = mid;
    const createdAt = off(m.createdOff);
    log(c.id, 'milestone.created', 'contract', contractId, { milestoneId: mid, title: m.title, amount: m.amount }, createdAt);
    notify(f.id, 'milestone_created', 'New milestone', `"${m.title}" was added to "${job.title}". It will start once funded.`, `/contracts/${contractId}`, createdAt);

    const row = { id: mid, contract_id: contractId, title: m.title, description: m.description, deliverables: m.deliverables, amount: m.amount,
      due_date: dateAt(off(m.dueOff)), sequence_no: m.seq, status: 'pending', funded_at: null, started_at: null, submitted_at: null, approved_at: null, released_at: null,
      created_at: at(createdAt), updated_at: at(createdAt) };
    add('milestones', row);
    let updated = createdAt;
    const setU = (a) => { if (a < updated) updated = a; };

    if (m.code === 'P') {
      if (spec.pendingOrder) addPayment({ m, c, f, contractId, job, status: 'pending', createdAgo: later(createdAt, ri(30, 90)) });
      row.updated_at = at(updated);
      continue;
    }
    // funded
    const fundedAgo = off(m.fundOff);
    row.funded_at = at(fundedAgo); row.status = 'funded'; setU(fundedAgo);
    if (chance(0.12)) addPayment({ m, c, f, contractId, job, status: 'failed', createdAgo: fundedAgo + ri(30, 300) });
    const pay = addPayment({ m, c, f, contractId, job, status: 'held', createdAgo: fundedAgo + ri(2, 15), paidAgo: fundedAgo });
    if (chance(0.4)) say(conv, c.id, fill(pick(MSG.funded), { m: m.title }), fundedAgo - ri(1, 20));

    if (m.code === 'X') {
      const rAgo = off(m.refundOff);
      refund(pay, { ago: rAgo, initiatedBy: c.id, reason: 'Parent app module dropped from scope - milestone cancelled before work started', disputeId: null });
      row.status = 'refunded'; setU(rAgo);
      log(c.id, 'milestone.refunded', 'contract', contractId, { milestoneId: mid, title: m.title, reason: 'Parent app module dropped from scope' }, rAgo);
      notify(f.id, 'milestone_cancelled', 'Milestone cancelled', `The client cancelled "${m.title}" before work started. The payment was refunded.`, `/contracts/${contractId}`, rAgo);
      notify(c.id, 'payment_refunded', 'Refund issued', `The payment for "${m.title}" was refunded.`, '/payments', rAgo);
      say(conv, c.id, `We have decided to drop the parent app module for now, so I cancelled "${m.title}" - the payment has been refunded. Sorry for the change!`, rAgo - 5);
      say(conv, f.id, 'No problem at all, thanks for letting me know early.', rAgo - ri(30, 180));
      row.updated_at = at(updated);
      continue;
    }
    if (m.startOff !== undefined) {
      const sAgo = off(m.startOff);
      row.started_at = at(sAgo); row.status = 'in_progress'; setU(sAgo);
      log(f.id, 'milestone.started', 'contract', contractId, { milestoneId: mid, title: m.title }, sAgo);
      notify(c.id, 'milestone_started', 'Work started', `${f.name} started "${m.title}".`, `/contracts/${contractId}`, sAgo);
      const progAgo = sAgo - ri(2, 5) * D;
      if (progAgo > 0.5 * D && (m.submits ? progAgo > off(m.submits[0]) : true)) {
        say(conv, f.id, fill(pick(MSG.progressF), { m: m.title }), progAgo);
        say(conv, c.id, pick(MSG.progressC), later(progAgo, ri(20, 300)));
      }
    }
    // submissions / revisions
    (m.submits || []).forEach((so, i) => {
      const subAgo = off(so);
      const revOff = m.revisionOffs?.[i];
      const notes = pick(SUBMIT_NOTES[job.cat]);
      const sub = add('milestone_submissions', { id: ++ids.submission, milestone_id: mid, freelancer_id: f.id, notes, status: 'pending_review', client_feedback: null, reviewed_at: null, created_at: at(subAgo) });
      row.submitted_at = at(subAgo); row.status = 'submitted'; setU(subAgo);
      log(f.id, 'milestone.submitted', 'contract', contractId, { milestoneId: mid, title: m.title, files: 0 }, subAgo);
      notify(c.id, 'deliverable_submitted', 'Deliverable submitted', `${f.name} submitted work for "${m.title}". Please review it.`, `/contracts/${contractId}`, subAgo);
      say(conv, f.id, fill(pick(MSG.submitted), { m: m.title }), subAgo - ri(1, 10));
      if (revOff !== undefined) {
        const rvAgo = off(revOff);
        const fb = pick(REVISION_FEEDBACK[job.cat]);
        sub.status = 'revision_requested'; sub.client_feedback = fb; sub.reviewed_at = at(rvAgo);
        row.status = 'revision_requested'; setU(rvAgo);
        log(c.id, 'milestone.revision_requested', 'contract', contractId, { milestoneId: mid, title: m.title, feedback: fb }, rvAgo);
        notify(f.id, 'revision_requested', 'Revision requested', `The client requested changes on "${m.title}": ${fb.slice(0, 200)}`, `/contracts/${contractId}`, rvAgo);
        if (!(spec.ping && m.code === 'V')) say(conv, c.id, fb, rvAgo - ri(1, 10));
        if (rvAgo > 6 * H) say(conv, f.id, pick(MSG.revisionF), later(rvAgo, ri(30, 240)));
      } else if (m.approveOff !== undefined && i === m.submits.length - 1) {
        sub._final = true;
        m.finalSub = sub;
      }
    });
    // disputes on this milestone
    if (m.dispute) buildDispute({ job, c, f, contractId, m, row, pay, conv, off });
    // approval + release
    if (m.approveOff !== undefined) {
      const aAgo = off(m.approveOff);
      const viaDispute = m.code === 'DR';
      if (m.finalSub) {
        m.finalSub.status = 'approved';
        m.finalSub.client_feedback = viaDispute ? 'Approved by dispute decision' : pick(APPROVE_FEEDBACK);
        m.finalSub.reviewed_at = at(aAgo);
      }
      row.status = 'released'; row.approved_at = at(aAgo); row.released_at = at(aAgo); setU(aAgo);
      release(pay, aAgo);
      releasedCount += 1;
      if (!viaDispute) {
        log(c.id, 'milestone.approved', 'contract', contractId, { milestoneId: mid, title: m.title }, aAgo);
        log(c.id, 'payment.released', 'contract', contractId, { milestoneId: mid, paymentId: pay.id, amount: pay.freelancer_amount, fee: pay.platform_fee }, aAgo);
        say(conv, c.id, fill(pick(MSG.approved), { m: m.title }), aAgo - ri(1, 15));
      }
      notify(f.id, 'payment_released', 'Payment released', `"${m.title}" was approved. ${money(pay.freelancer_amount)} has been released to you.`, '/payments', aAgo);
    }
    row.updated_at = at(updated);
  }

  // contract-level dispute that was rejected (S4)
  for (const e of tl.events) {
    if (e.type === 'rejectedDispute') buildRejectedDispute({ job, c, f, contractId, conv, off, e });
  }

  if (spec.sc === 'cancelled') {
    const cAgo = off(tl.cancelOff);
    log(c.id, 'contract.cancelled', 'contract', contractId, { reason: 'Decided to go with our agency\'s in-house designer' }, cAgo);
    notify(f.id, 'contract_cancelled', 'Contract cancelled', `${c.name} cancelled "${job.title}". Reason: Decided to go with our agency's in-house designer`, `/contracts/${contractId}`, cAgo);
    say(conv, c.id, `Hi ${first(f.name)}, sorry - our agency decided to do the logo in-house, so I am cancelling the contract before funding. Thanks for your time.`, cAgo + 30);
    say(conv, f.id, 'Understood, thank you for letting me know. All the best!', later(cAgo, ri(60, 300)));
  }

  if (spec.sc === 'completed') {
    const manual = tl.manualCompleteOff !== undefined;
    if (manual) {
      log(c.id, 'contract.completed', 'contract', contractId, {}, completedAgo);
      notify(f.id, 'contract_completed', 'Contract completed', `"${job.title}" was marked complete. Leave a review for the client!`, `/contracts/${contractId}`, completedAgo);
    } else {
      log(c.id, 'contract.completed', 'contract', contractId, { auto: true }, completedAgo);
      [c.id, f.id].forEach((u) => notify(u, 'contract_completed', 'Contract completed', `All milestones of "${job.title}" are done. Please leave a review.`, `/contracts/${contractId}`, completedAgo));
    }
    if (releasedCount > 0) f.completedProjects = (f.completedProjects || 0) + 1;
    say(conv, f.id, fill(pick(MSG.thanksF), { c: first(c.name) }), completedAgo - ri(10, 120));
    if (completedAgo > 2 * D) say(conv, c.id, fill(pick(MSG.thanksC), { f: first(f.name) }), later(completedAgo, ri(2, 20) * H));
    buildReviews({ job, spec, c, f, contractId, completedAgo });
  }

  (spec.ping || []).forEach((p) => say(conv, p.by === 'c' ? c.id : f.id, p.text, p.h * H));
  state.contracts.push({ contract, job, c, f, spec });
}

const CONTRACT_TERMS = `1. The freelancer delivers the work described in the job post and milestones.
2. The client funds each milestone before work on it starts. Funds are held by the platform (escrow-style ledger) until approval.
3. The client reviews each submission and either approves it or requests a revision with clear feedback.
4. On approval, the milestone amount minus the platform service fee is released to the freelancer.
5. Either party may raise a dispute; the platform administrator reviews evidence from both sides and decides on release or refund.`;

// ------------------------------------------------------------------ money (mirrors escrowService.js)
function addPayment({ m, c, f, contractId, status, createdAgo, paidAgo }) {
  const id = ++ids.payment;
  const amount = round2(m.amount);
  const fee = round2((amount * FEE_PCT) / 100);
  const row = add('payments', { id, receipt_number: ref('RCPT', createdAgo), milestone_id: m.id, contract_id: contractId, client_id: c.id, freelancer_id: f.id,
    amount, platform_fee: fee, freelancer_amount: round2(amount - fee), currency: 'INR', gateway: 'simulated', gateway_order_id: `order_sim_${hex(16, true)}`,
    gateway_payment_id: null, status, failure_reason: null, paid_at: null, released_at: null, refunded_at: null, created_at: at(createdAgo), updated_at: at(createdAgo) });
  row._label = m.title;
  log(c.id, 'payment.order_created', 'payment', id, { milestoneId: m.id }, createdAgo);
  if (status === 'failed') {
    row.failure_reason = pick(['Signature verification failed', 'Checkout cancelled by user', 'Payment declined by bank (simulated)']);
    row.updated_at = at(later(createdAgo, 3));
    log(c.id, 'payment.failed', 'payment', id, { reason: row.failure_reason }, later(createdAgo, 3));
    notify(c.id, 'payment_failed', 'Payment failed', `Payment ${'for "' + m.title + '"'} could not be verified. No funds were held.`, '/payments', later(createdAgo, 3));
  }
  if (status === 'held') {
    row.gateway_payment_id = `pay_sim_${hex(16, true)}`;
    row.paid_at = at(paidAgo); row.updated_at = at(paidAgo);
    add('transactions', { transaction_ref: ref('TXN', paidAgo), payment_id: id, user_id: c.id, type: 'deposit', direction: 'debit', amount, currency: 'INR', status: 'successful',
      description: `Funded milestone "${m.title}"`, created_at: at(paidAgo) });
    add('transactions', { transaction_ref: ref('TXN', paidAgo), payment_id: id, user_id: null, type: 'escrow_hold', direction: 'credit', amount, currency: 'INR', status: 'successful',
      description: `Held for milestone "${m.title}"`, created_at: at(paidAgo) });
    log(c.id, 'payment.held', 'contract', contractId, { paymentId: id, milestoneId: m.id, amount }, paidAgo);
    notify(f.id, 'milestone_funded', 'Milestone funded', `"${m.title}" has been funded (${money(amount)} held). You can start working.`, `/contracts/${contractId}`, paidAgo);
    notify(c.id, 'payment_successful', 'Payment successful', `Your payment for "${m.title}" was verified and is held until you approve the work.`, '/payments', paidAgo);
  }
  return row;
}

function release(pay, ago) {
  pay.status = 'released'; pay.released_at = at(ago); pay.updated_at = at(ago);
  add('transactions', { transaction_ref: ref('TXN', ago), payment_id: pay.id, user_id: pay.freelancer_id, type: 'release', direction: 'credit', amount: pay.freelancer_amount,
    currency: 'INR', status: 'successful', description: `Payment released (${pay.id})`, created_at: at(ago), _receiptOf: pay });
  if (pay.platform_fee > 0) {
    add('transactions', { transaction_ref: ref('TXN', ago), payment_id: pay.id, user_id: null, type: 'platform_fee', direction: 'credit', amount: pay.platform_fee,
      currency: 'INR', status: 'successful', description: `Service fee (${pay.id})`, created_at: at(ago), _receiptOf: pay });
  }
}

function refund(pay, { ago, initiatedBy, reason, disputeId }) {
  pay.status = 'refunded'; pay.refunded_at = at(ago); pay.updated_at = at(ago);
  add('refunds', { payment_id: pay.id, dispute_id: disputeId, amount: pay.amount, reason: reason.slice(0, 255), gateway_refund_id: `rfnd_sim_${hex(16, true)}`, status: 'processed',
    initiated_by: initiatedBy, processed_at: at(ago), created_at: at(ago) });
  add('transactions', { transaction_ref: ref('TXN', ago), payment_id: pay.id, user_id: pay.client_id, type: 'refund', direction: 'credit', amount: pay.amount, currency: 'INR',
    status: 'successful', description: `Refund (${pay.id}): ${reason.slice(0, 150)}`, created_at: at(ago), _receiptOf: pay });
}

// ------------------------------------------------------------------ disputes
const DISPUTE_TEXT = {
  A8: { by: 'c', reason: 'Missed deadline', description: 'The second batch of product descriptions was due 10 days ago. I have had no update despite three messages, and our new collection launch is blocked.',
    reply: 'I was unwell for a week and told the client on chat. 90 of the remaining 150 descriptions are ready and I can deliver the rest within 4 days.' },
  O2: { by: 'f', reason: 'Client not responding', description: 'I submitted the property search and listing module 9 days ago with a demo link and test notes. The client has not approved it or asked for changes despite two reminders, so the payment is still held.',
    reply: 'We were busy with a site launch. We found issues with the map search on mobile and want them fixed before approving.',
    admin: [['under_review', 'Asked the client to list the map search issues with screenshots within 3 days so the freelancer can respond.']] },
  L2: { by: 'c', reason: 'Quality not as agreed', description: 'The reels do not follow the storyboard we approved: wrong fonts, no close-ups of the weave, and the music does not seem licensed for commercial use.',
    reply: 'The storyboard was changed twice after approval and I followed the latest version shared on chat. The music is from a licensed library (licence attached in Drive).',
    admin: [['under_review', null], ['awaiting_response', 'Both parties: please upload the final approved storyboard and the music licence so we can compare them with the delivered reels.']] },
  M2: { by: 'c', reason: 'Work not delivered', description: 'Month 3 posts were never scheduled and no ads ran after the 10th. I have screenshots of the empty calendar and the ad account.',
    reply: 'I had a family emergency and could not complete month 3.',
    admin: [['under_review', null]], resolution: 'refund_to_client',
    notes: 'The month 3 content calendar and posts were not delivered, and the ads account shows no activity. The held payment is refunded to the client.' },
  S3: { by: 'c', reason: 'Incomplete deliverable', description: 'The final VAPT report does not cover our mobile API, which we consider part of the platform.',
    reply: 'The proposal and milestone scope list only the web application and the admin panel. The mobile API was explicitly out of scope - see my proposal and our chat on day 2.',
    admin: [['under_review', null]], resolution: 'release_to_freelancer',
    notes: 'The proposal and milestone scope covered only the web application and admin panel. The delivered report matches that scope, so the held payment is released to the freelancer.' },
  S4: { by: 'f', reason: 'Scope change without budget', description: 'The client asked me to add UPI AutoPay reconciliation, which was not part of the original scope, without increasing the budget.',
    reply: 'We have now agreed on chat to add a separate milestone for AutoPay once the current work is done.',
    admin: [['under_review', null]], resolution: 'no_action',
    notes: 'Both parties agreed on chat to handle the additional scope as a new milestone. No payment action is required; the contract continues.' },
};

function buildDispute({ job, c, f, contractId, m, row, pay, conv, off }) {
  const t = DISPUTE_TEXT[job.key];
  const id = ++ids.dispute;
  const d = m.dispute;
  const raisedBy = t.by === 'c' ? c : f;
  const against = t.by === 'c' ? f : c;
  const raisedAgo = off(d.raisedOff);
  const open = ['DI', 'DS', 'DV'].includes(m.code);
  let status = 'open';
  if (m.code === 'DS') status = 'under_review';
  if (m.code === 'DV') status = 'awaiting_response';
  if (!open) status = 'resolved';
  const resolveAgo = d.resolveOff !== undefined ? off(d.resolveOff) : null;
  const drow = add('disputes', { id, contract_id: contractId, milestone_id: m.id, raised_by: raisedBy.id, against_user_id: against.id, reason: t.reason, description: t.description,
    status, resolution: open ? null : t.resolution, resolution_notes: open ? null : t.notes, resolved_by: open ? null : ADMIN_ID, resolved_at: resolveAgo !== null ? at(resolveAgo) : null,
    created_at: at(raisedAgo), updated_at: at(resolveAgo ?? (d.awaitingOff !== undefined ? off(d.awaitingOff) : d.reviewOff !== undefined ? off(d.reviewOff) : raisedAgo)) });
  log(raisedBy.id, 'dispute.raised', 'contract', contractId, { disputeId: id, reason: t.reason, milestoneId: m.id }, raisedAgo);
  log(raisedBy.id, 'dispute.raised', 'dispute', id, { reason: t.reason }, raisedAgo);
  notify(against.id, 'dispute_raised', 'A dispute was raised', `${raisedBy.name} raised a dispute on "${job.title}": ${t.reason}. Add your evidence.`, `/disputes/${id}`, raisedAgo,
    open ? { forceUnread: raisedAgo < 4 * D } : {});
  notify(ADMIN_ID, 'dispute_raised', 'New dispute', `${t.reason} - "${job.title}" (${raisedBy.name} vs ${against.name})`, `/admin/disputes/${id}`, raisedAgo, open ? { forceUnread: true } : {});
  say(conv, raisedBy.id, `I have raised a dispute about "${m.title}" so the admin can help us sort this out.`, raisedAgo - 5);

  const replyAgo = later(raisedAgo, ri(4, 20) * H);
  add('dispute_evidence', { dispute_id: id, user_id: raisedBy.id, description: t.description, created_at: at(raisedAgo) });
  add('dispute_evidence', { dispute_id: id, user_id: against.id, description: t.reply, created_at: at(replyAgo) });
  log(against.id, 'dispute.evidence_added', 'dispute', id, { files: 0 }, replyAgo);
  notify(raisedBy.id, 'dispute_update', 'New dispute evidence', `${against.name} added evidence to the dispute on "${job.title}".`, `/disputes/${id}`, replyAgo);
  say(conv, against.id, t.reply, replyAgo - 3);

  let prev = 'open';
  const stages = [];
  if (d.reviewOff !== undefined) stages.push([off(d.reviewOff), ...(t.admin?.[0] || ['under_review', null])]);
  if (d.awaitingOff !== undefined) stages.push([off(d.awaitingOff), ...(t.admin?.[1] || ['awaiting_response', null])]);
  for (const [sAgo, to, note] of stages) {
    if (note) add('dispute_evidence', { dispute_id: id, user_id: ADMIN_ID, description: note, created_at: at(sAgo) });
    log(ADMIN_ID, 'dispute.status_changed', 'dispute', id, { from: prev, to, note: note || '' }, sAgo);
    [c.id, f.id].forEach((u) => notify(u, 'dispute_update', `Dispute ${to.replace('_', ' ')}`,
      to === 'awaiting_response' ? `The administrator needs more information about "${job.title}". ${note || ''}` : `Your dispute on "${job.title}" is now under review.`, `/disputes/${id}`, sAgo,
      open && sAgo < 3 * D ? { forceUnread: true } : {}));
    prev = to;
  }
  if (!open) {
    if (t.resolution === 'refund_to_client') {
      refund(pay, { ago: resolveAgo, initiatedBy: ADMIN_ID, reason: `Dispute #${id} decision`, disputeId: id });
      row.status = 'refunded';
    }
    log(ADMIN_ID, 'dispute.resolved', 'dispute', id, { resolution: t.resolution, notes: t.notes, paymentId: pay.id }, resolveAgo);
    log(ADMIN_ID, 'dispute.resolved', 'contract', contractId, { disputeId: id, resolution: t.resolution, reason: t.notes }, resolveAgo);
    const text = { release_to_freelancer: 'The held payment was released to the freelancer.', refund_to_client: 'The held payment was refunded to the client.' }[t.resolution];
    [c.id, f.id].forEach((u) => notify(u, 'dispute_resolved', 'Dispute decided', `"${job.title}": ${text} ${t.notes}`, `/disputes/${id}`, resolveAgo));
  }
  return drow;
}

function buildRejectedDispute({ job, c, f, contractId, conv, off, e }) {
  const t = DISPUTE_TEXT[job.key];
  const id = ++ids.dispute;
  const raisedAgo = off(e.raisedOff);
  const reviewAgo = off(e.reviewOff);
  const resolveAgo = off(e.resolveOff);
  add('disputes', { id, contract_id: contractId, milestone_id: null, raised_by: f.id, against_user_id: c.id, reason: t.reason, description: t.description, status: 'rejected',
    resolution: 'no_action', resolution_notes: t.notes, resolved_by: ADMIN_ID, resolved_at: at(resolveAgo), created_at: at(raisedAgo), updated_at: at(resolveAgo) });
  add('dispute_evidence', { dispute_id: id, user_id: f.id, description: t.description, created_at: at(raisedAgo) });
  add('dispute_evidence', { dispute_id: id, user_id: c.id, description: t.reply, created_at: at(later(raisedAgo, 10 * H)) });
  log(f.id, 'dispute.raised', 'contract', contractId, { disputeId: id, reason: t.reason, milestoneId: null }, raisedAgo);
  log(f.id, 'dispute.raised', 'dispute', id, { reason: t.reason }, raisedAgo);
  log(ADMIN_ID, 'dispute.status_changed', 'dispute', id, { from: 'open', to: 'under_review', note: '' }, reviewAgo);
  log(ADMIN_ID, 'dispute.rejected', 'dispute', id, { resolution: 'rejected', notes: t.notes, paymentId: null }, resolveAgo);
  log(ADMIN_ID, 'dispute.resolved', 'contract', contractId, { disputeId: id, resolution: 'rejected', reason: t.notes }, resolveAgo);
  notify(c.id, 'dispute_raised', 'A dispute was raised', `${f.name} raised a dispute on "${job.title}": ${t.reason}. Add your evidence.`, `/disputes/${id}`, raisedAgo);
  notify(ADMIN_ID, 'dispute_raised', 'New dispute', `${t.reason} - "${job.title}" (${f.name} vs ${c.name})`, `/admin/disputes/${id}`, raisedAgo, { forceRead: true });
  [c.id, f.id].forEach((u) => notify(u, 'dispute_resolved', 'Dispute decided', `"${job.title}": The dispute was rejected. ${t.notes}`, `/disputes/${id}`, resolveAgo));
  say(conv, f.id, 'I have raised a dispute about the AutoPay scope so we have it on record.', raisedAgo - 4);
  say(conv, c.id, 'Fair enough. Let us add AutoPay as a separate milestone once the current work is done.', later(raisedAgo, 8 * H));
}

// ------------------------------------------------------------------ reviews
function ratingSet(q, spread = 0.8) {
  const one = () => Math.max(1, Math.min(5, Math.round(q + (rnd() - 0.55) * spread * 1.6)));
  return [one(), one(), one(), one()];
}
function buildReviews({ job, spec, c, f, contractId, completedAgo }) {
  const write = (reviewer, reviewee, ratings, comment, ago, extra = {}) => {
    const overall = Math.round(((ratings[0] + ratings[1] + ratings[2] + ratings[3]) / 4) * 100) / 100;
    add('reviews', { contract_id: contractId, reviewer_id: reviewer.id, reviewee_id: reviewee.id, rating_quality: ratings[0], rating_communication: ratings[1],
      rating_timeliness: ratings[2], rating_professionalism: ratings[3], rating_overall: overall, comment, is_hidden: extra.hidden ? 1 : 0,
      moderated_by: extra.hidden ? ADMIN_ID : null, moderation_reason: extra.hidden || null, created_at: at(ago) });
    log(reviewer.id, 'review.created', 'contract', contractId, { reviewId: state.reviewSeq += 1, rating: overall }, ago);
    notify(reviewee.id, 'review_received', 'You received a review', `${reviewer.name} rated you ${overall.toFixed(1)}/5 for "${job.title}".`,
      reviewer.role === 'client' ? '/freelancer/reviews' : `/clients/${reviewee.id}`, ago);
    state.reviewIds.push({ reviewer: reviewer.id, hidden: !!extra.hidden, ago });
    return overall;
  };
  const when = () => later(completedAgo, ri(2, 96) * H);
  if (!spec.noClientReview) {
    let ratings;
    let comment;
    if (spec.lowRating) { ratings = [3, 4, 3, 4]; comment = pick(REVIEW_C2F.low); }
    else if (spec.ms.includes('DX')) { ratings = [2, 2, 1, 3]; comment = 'Months 1 and 2 were fine, but month 3 was not delivered and we had to go through a dispute to get our money back.'; }
    else if (spec.ms.includes('DR')) { ratings = [4, 3, 4, 4]; comment = 'Thorough report on the web app. We misunderstood the scope on the mobile API, but the work itself was solid.'; }
    else {
      ratings = ratingSet(f.q);
      const avg = ratings.reduce((a, b) => a + b, 0) / 4;
      comment = fill(pick(avg >= 4.5 ? REVIEW_C2F.high : REVIEW_C2F.mid), { f: first(f.name) });
    }
    write(c, f, ratings, comment, when());
  }
  if (!spec.noFreelancerReview) {
    if (spec.hiddenFreelancerReview) {
      write(f, c, [1, 1, 1, 1], 'Worst client ever. Total waste of my time, never working with these people again!!!', when(), { hidden: 'Abusive language - violates the review guidelines' });
    } else {
      const ratings = ratingSet(4.75, 0.6);
      const avg = ratings.reduce((a, b) => a + b, 0) / 4;
      write(f, c, ratings, fill(pick(avg >= 4.5 ? REVIEW_F2C.high : REVIEW_F2C.mid), { c: first(c.name) }), when());
    }
  }
}

// ------------------------------------------------------------------ jobs without contracts
function addJobRow(job, { status, createdAgo, publishedAgo, deadlineAgo, updatedAgo }) {
  job.id = ++ids.job;
  job.type = job.type || 'fixed';
  job.row = add('jobs', { id: job.id, client_id: P[job.c].id, category_id: job.cat, title: job.title, description: job.desc, experience_level: job.lvl, budget_type: job.type,
    budget_min: job.min, budget_max: job.max, deadline: deadlineAgo === null ? null : dateAt(deadlineAgo), delivery_days: job.days, additional_requirements: job.req || null,
    status, proposals_count: 0, removed_by_admin: job.removed ? 1 : 0, published_at: publishedAgo === null ? null : at(publishedAgo), created_at: at(createdAgo),
    updated_at: at(updatedAgo ?? createdAgo) });
  for (const s of skillIds(job.skills)) add('job_skills', { job_id: job.id, skill_id: s });
  touch(P[job.c].id, createdAgo);
  const c = P[job.c];
  if (publishedAgo !== null) log(c.id, 'job.publish', 'job', job.id, null, publishedAgo);
  else log(c.id, 'job.create_draft', 'job', job.id, null, createdAgo);
}

function buildOpenJob(job) {
  const createdAgo = job.ago * D + ri(0, 600);
  const isDraft = job.st === 'draft';
  const publishedAgo = isDraft ? null : createdAgo - ri(0, 60);
  let updatedAgo = publishedAgo ?? createdAgo;
  let deadlineAgo = isDraft ? (chance(0.5) ? null : -ri(20, 45) * D) : publishedAgo - (job.days + ri(5, 20)) * D;
  let statusAgo = null;
  if (job.st === 'closed' || job.st === 'paused') statusAgo = later(publishedAgo, ri(Math.min(job.ago - 1, 6), Math.min(job.ago, 14)) * D);
  if (statusAgo !== null) updatedAgo = statusAgo;
  job.hiredOther = false;
  addJobRow(job, { status: job.st, createdAgo, publishedAgo, deadlineAgo, updatedAgo });
  if (statusAgo !== null) log(P[job.c].id, `job.${job.st}`, 'job', job.id, null, statusAgo);
  if (job.removed) {
    const rAgo = job.removed * D;
    log(ADMIN_ID, 'admin.job_removed', 'job', job.id, { reason: 'Asks applicants to pay a registration fee - violates the marketplace policy' }, rAgo);
    notify(P[job.c].id, 'job_moderated', 'Your job post was removed', `"${job.title}" - Asks applicants to pay a registration fee - violates the marketplace policy`, `/jobs/${job.id}`, rAgo);
  }
  if (isDraft || !job.apps) return;
  const mode = job.st === 'closed' ? 'closed' : job.ago <= 2 ? 'fresh' : 'open';
  const st = proposalStatusesFor(job, job.apps.length, mode);
  const endAgo = statusAgo ?? 0.05 * D;
  let count = 0;
  job.apps.forEach((k, i) => {
    const f = P[k];
    const span = Math.max(2, Math.floor((publishedAgo - endAgo) / H) - 1);
    const ago = publishedAgo - ri(1, span) * H;
    const decision = st[i] === 'rejected' && job.st === 'closed' ? statusAgo : undefined;
    addProposal(job, f, { status: st[i], ago, decisionAgo: decision });
    if (st[i] !== 'withdrawn') count += 1;
  });
  job.row.proposals_count = count;
}

// ------------------------------------------------------------------ messaging
function buildPreHireChats() {
  const J = Object.fromEntries(JOBS.map((j) => [j.key, j]));
  const chats = [
    { job: 'A10', a: 'arjun', b: 'karthik', msgs: [['arjun', 52, 'Hi Karthik, thanks for applying. Have you worked with the WhatsApp Cloud API before, or only with providers like Twilio/Gupshup?'],
      ['karthik', 49, 'Hi Arjun! Yes - I integrated the Cloud API directly for a logistics client last year (delivery updates + opt-in). I can reuse the webhook verification and retry logic.'],
      ['arjun', 30, 'Great. Our order service is Express + MySQL. Would you need access to production or is staging enough?'],
      ['karthik', 5, 'Staging is enough to start. I would only need a WhatsApp test number and the approved template names. I can share a short plan tomorrow if that helps.']] },
    { job: 'A10', a: 'arjun', b: 'divya', msgs: [['divya', 60, 'Hi Arjun, I saw the WhatsApp notifications job - happy to take it up alongside the store build since it touches the same order service.'],
      ['arjun', 11, 'That would be ideal, Divya. Can you start next week once the current milestone is approved? I have shortlisted your proposal.']] },
    { job: 'P7', a: 'priya', b: 'deepak', msgs: [['priya', 30, 'Hi Deepak, your proposal for the TaskNest companion app looks promising. Do you have experience with offline sync?'],
      ['deepak', 26, 'Hi Priya, yes - I used WatermelonDB for offline sync in a gym booking app. I can share a demo build.'],
      ['priya', 20, 'Please do, thanks!']] },
    { job: 'T3', a: 'aditya', b: 'priyanka', msgs: [['priyanka', 150, 'Hello Aditya, I run a travel blog with 15k monthly readers - happy to share writing samples on Meghalaya and Sikkim.'],
      ['aditya', 120, 'Thanks Priyanka. Could you send one sample on Kerala? That is our best-selling package.'],
      ['priyanka', 98, 'Sure, here is a Kerala backwaters itinerary piece I wrote last month: https://example.com/samples/kerala-backwaters']] },
    { job: 'K4', a: 'kavya', b: 'vikram', msgs: [['kavya', 100, 'Hi Vikram, how would you handle leaderboards for 25,000 students without high Firebase costs?'],
      ['vikram', 90, 'I would aggregate scores with a scheduled Cloud Function every 15 minutes instead of real-time writes - keeps reads low. Happy to explain on a call.']] },
  ];
  for (const ch of chats) {
    const conv = { jobId: J[ch.job].id, contractId: null, a: P[ch.a].id, b: P[ch.b].id, createdBy: P[ch.msgs[0][0]].id, msgs: [] };
    ch.msgs.forEach(([who, h, text]) => say(conv, P[who].id, text, h * H + ri(0, 40)));
    state.convs.push(conv);
  }
}

function buildConversations() {
  for (const conv of state.convs) {
    if (!conv.msgs.length) continue;
    conv.msgs.sort((x, y) => y.ago - x.ago);
    // keep at least 2 minutes between messages and never in the future
    for (let i = 1; i < conv.msgs.length; i += 1) {
      if (conv.msgs[i].ago > conv.msgs[i - 1].ago - 2) conv.msgs[i].ago = conv.msgs[i - 1].ago - 2;
    }
    conv.msgs.forEach((m) => { if (m.ago < 1) m.ago = 1; });
    const id = ++ids.conv;
    const firstAgo = conv.createdAgo ?? conv.msgs[0].ago;
    const lastAgo = conv.msgs[conv.msgs.length - 1].ago;
    add('conversations', { id, job_id: conv.jobId, contract_id: conv.contractId, created_by: conv.createdBy, last_message_at: at(lastAgo), created_at: at(Math.max(firstAgo, conv.msgs[0].ago)) });
    const lastRead = { [conv.a]: null, [conv.b]: null };
    for (const m of conv.msgs) {
      const recipient = m.senderId === conv.a ? conv.b : conv.a;
      let readAgo = null;
      if (m.ago > UNREAD_WINDOW) readAgo = Math.max(m.ago - ri(5, 240), m.ago * 0.5);
      add('messages', { id: ++ids.message, conversation_id: id, sender_id: m.senderId, body: m.body, read_at: readAgo === null ? null : at(readAgo), created_at: at(m.ago) });
      if (readAgo !== null) lastRead[recipient] = lastRead[recipient] === null ? readAgo : Math.min(lastRead[recipient], readAgo);
      lastRead[m.senderId] = lastRead[m.senderId] === null ? m.ago : Math.min(lastRead[m.senderId], m.ago);
      if (readAgo === null) {
        const sender = byId[m.senderId];
        notify(recipient, 'message_received', `New message from ${sender.name}`, m.body.slice(0, 200), `/messages?c=${id}`, m.ago, { forceUnread: true });
      }
    }
    add('conversation_participants', { conversation_id: id, user_id: conv.a, last_read_at: lastRead[conv.a] === null ? null : at(lastRead[conv.a]), joined_at: at(Math.max(firstAgo, conv.msgs[0].ago)) });
    add('conversation_participants', { conversation_id: id, user_id: conv.b, last_read_at: lastRead[conv.b] === null ? null : at(lastRead[conv.b]), joined_at: at(Math.max(firstAgo, conv.msgs[0].ago)) });
  }
}

// ------------------------------------------------------------------ verifications, users' dates, aggregates
function buildVerifications() {
  const files = [];
  const addReq = (f, { status, ago, reviewedAgo, type = 'government_id', doc, notes = null, reviewNotes = null }) => {
    const id = ++ids.verification;
    const fileName = `demo-verification-${id}.pdf`;
    files.push({ fileName, user: f.name, docType: type });
    add('user_verifications', { id, user_id: f.id, document_type: type, document_path: `/uploads/verifications/${fileName}`, document_name: doc, notes, status,
      reviewed_by: status === 'pending' ? null : ADMIN_ID, review_notes: reviewNotes, reviewed_at: reviewedAgo ? at(reviewedAgo) : null, created_at: at(ago) });
    log(f.id, 'verification.request', 'user_verification', id, null, ago);
    if (status === 'pending') {
      notify(ADMIN_ID, 'verification_requested', 'New verification request', `${f.name} requested profile verification.`, '/admin/verifications', ago, { forceUnread: true });
    } else {
      log(ADMIN_ID, status === 'approved' ? 'admin.verification_approved' : 'admin.verification_rejected', 'user', f.id, { requestId: id, notes: reviewNotes }, reviewedAgo);
      notify(f.id, 'verification_reviewed', status === 'approved' ? 'Your profile is verified!' : 'Verification request declined',
        status === 'approved' ? 'A verified badge now appears on your profile.' : `Reason: ${reviewNotes}`, '/freelancer/profile/edit', reviewedAgo);
    }
  };
  for (const f of FREELANCERS) {
    if (f.fresh || f.suspended) continue;
    f.joinAgo = f.userRow._joinAgo;
    if (f.verified) {
      const ago = f.joinAgo - ri(2, 10) * D;
      addReq(f, { status: 'approved', ago, reviewedAgo: later(ago, ri(4, 40) * H), doc: pick(['aadhaar-card.pdf', 'pan-card.pdf', 'passport.pdf']), reviewNotes: 'Identity verified' });
    }
  }
  const pend = [['ananya', 'certificate', 'google-data-analytics-certificate.pdf', 'Certificate and college ID attached.', 2.2],
    ['tanvi', 'government_id', 'aadhaar-card.pdf', null, 1.3], ['deepak', 'government_id', 'pan-card.pdf', null, 0.4], ['sanjay', 'portfolio', 'portfolio-case-studies.pdf', 'Case studies with client references.', 3.5]];
  const gokul = P.gokul;
  const gAgo = gokul.userRow._joinAgo - 6 * D;
  addReq(gokul, { status: 'rejected', ago: gAgo, reviewedAgo: later(gAgo, 20 * H), type: 'government_id', doc: 'id-photo.jpg.pdf', reviewNotes: 'The document is blurred - please upload a clear scan of the full ID.' });
  for (const [k, type, doc, notes, days] of pend) addReq(P[k], { status: 'pending', ago: days * D, type, doc, notes });
  return files;
}

function finaliseUsers() {
  for (const p of ALL_PEOPLE) {
    const firstAct = userFirstActivity[p.id] || 0;
    let joinAgo = Math.max(p.join * D + ri(0, 900), firstAct + ri(3, 20) * D);
    if (p.fresh) joinAgo = p.join * D - ri(0, 300);
    p.userRow._joinAgo = joinAgo;
    p.userRow.created_at = at(joinAgo);
    let lastLogin = { arjun: 2 * H, divya: 3 * H + 20, priya: 20 * H, rahul: 2 * D }[p.key] ?? ri(1, 14) * D + ri(0, 600);
    if (p.suspended) lastLogin = p.suspended.ago + ri(1, 3) * D;
    if (p.fresh) lastLogin = joinAgo - 5;
    p.userRow.last_login_at = at(Math.min(lastLogin, joinAgo - 1));
    p.userRow.updated_at = at(Math.min(lastLogin, joinAgo - 1));
    log(p.id, 'auth.register', 'user', p.id, { role: p.role }, joinAgo);
    log(p.id, 'auth.login', 'user', p.id, null, Math.min(lastLogin, joinAgo - 1));
    if (p.suspended) {
      log(ADMIN_ID, 'admin.user_suspended', 'user', p.id, { reason: p.suspended.reason }, p.suspended.ago);
    }
  }
  // profile item timestamps follow the join date
  for (const table of ['portfolio_projects', 'education', 'certifications']) {
    for (const r of T[table]) {
      const j = byId[r.freelancer_id].userRow._joinAgo;
      r.created_at = at(later(j, ri(1, 5) * D + (r._ago || 0) * ri(10, 40) * D));
    }
  }
  log(ADMIN_ID, 'auth.login', 'user', ADMIN_ID, null, 35);
}

function aggregates() {
  // ratings: identical to services/reviewService.js recomputeRating (visible reviews only, rounded to 2 dp)
  const agg = {};
  for (const r of T.reviews) {
    if (r.is_hidden) continue;
    (agg[r.reviewee_id] ||= []).push(r.rating_overall);
  }
  for (const p of ALL_PEOPLE) {
    const list = agg[p.id] || [];
    const avg = list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 100) / 100 : 0;
    p.profile.rating_avg = avg;
    p.profile.rating_count = list.length;
    if (p.role === 'freelancer') p.profile.completed_projects = p.completedProjects || 0;
  }
  // review notifications reference ids that only exist after insert; fix the details ids to the real review ids
  let rid = 0;
  for (const l of T.activity_logs) if (l.action === 'review.created') l.details = { ...l.details, reviewId: ++rid };
  // receipt numbers in release/refund descriptions
  for (const t of T.transactions) {
    if (!t._receiptOf) continue;
    const rcpt = t._receiptOf.receipt_number.s; // CONCAT(...) expression
    const prefix = t.type === 'release' ? 'Payment released (' : t.type === 'platform_fee' ? 'Service fee (' : 'Refund (';
    const suffix = t.description.slice(t.description.indexOf(')'));
    t.description = new Raw(`CONCAT(${mysql.escape(prefix)}, ${rcpt}, ${mysql.escape(suffix)})`);
  }
}

// ------------------------------------------------------------------ SQL output
function toSql(table, rows) {
  if (!rows.length) return '';
  const cols = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!k.startsWith('_') && !cols.includes(k)) cols.push(k);
  const chunks = [];
  for (let i = 0; i < rows.length; i += 100) {
    const vals = rows.slice(i, i + 100).map((r) => `(${cols.map((c) => sqlVal(r[c])).join(', ')})`).join(',\n ');
    chunks.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES\n ${vals};`);
  }
  return `-- ${table}: ${rows.length} rows\n${chunks.join('\n')}\n`;
}

/** Build the whole demo dataset. Returns { sql, counts, verificationFiles }. */
export function buildDemoData() {
  rnd = mulberry32(20261210);
  usedHex.clear();
  T = Object.fromEntries(TABLE_ORDER.map((t) => [t, []]));
  ids = { job: 0, proposal: 0, contract: 0, milestone: 0, submission: 0, payment: 0, dispute: 0, conv: 0, message: 0, verification: 0 };
  userFirstActivity = {};
  state = { convs: [], contracts: [], reviewSeq: 0, reviewIds: [] };
  for (const p of ALL_PEOPLE) { delete p.completedProjects; }

  buildUsers();
  buildProfiles();
  // jobs ordered by creation so ids follow time roughly: contract jobs first need their timing, so build all then renumber? Keep simple: JOBS order.
  for (const job of JOBS) {
    if (job.k) buildContractJob(job);
    else buildOpenJob(job);
  }
  buildPreHireChats();
  buildConversations();
  finaliseUsers();
  const verificationFiles = buildVerifications();
  aggregates();

  // Re-order rows that have a time dimension so auto-increment ids follow time for the nicer tables
  const header = `-- =====================================================================
-- GENERATED FILE - do not edit by hand. Source: backend/scripts/demoData.js
-- Regenerate: node backend/scripts/demoData.js   (npm run db:setup does this automatically)
-- Demo data for FreelanceHub. All demo users: is_demo = 1, e-mail @${EMAIL_DOMAIN}, password Password@123.
-- Timestamps are relative to the moment this file is loaded (@now), so the data always looks current.
-- =====================================================================
USE freelance_marketplace;
SET @now = NOW();
SET @today = CURDATE();
START TRANSACTION;
`;
  const body = TABLE_ORDER.map((t) => toSql(t, T[t])).join('\n');
  const counts = Object.fromEntries(TABLE_ORDER.map((t) => [t, T[t].length]));
  return { sql: `${header}\n${body}\nCOMMIT;\n`, counts, verificationFiles };
}

export const DEMO_SQL_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'database', 'demo_data.sql');

/** Generate and write database/demo_data.sql. */
export function writeDemoSql(file = DEMO_SQL_FILE) {
  const data = buildDemoData();
  fs.writeFileSync(file, data.sql);
  return data;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { counts } = writeDemoSql();
  console.log(`Wrote ${path.relative(process.cwd(), DEMO_SQL_FILE)}`);
  console.table(counts);
}
