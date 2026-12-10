-- =====================================================================
-- Seed data
--  PART A: reference data (categories, skills, platform settings) - needed in every environment.
--  PART B: DEMO data for development/presentation only. Every demo account has users.is_demo = 1 and an
--          @demo.freelancehub.test e-mail. Remove with:  DELETE FROM users WHERE is_demo = 1;  (cascades)
--          Demo password for all accounts: Password@123
-- =====================================================================
USE freelance_marketplace;

-- ------------------------------ PART A -------------------------------
INSERT INTO job_categories (id, name, description, icon) VALUES
 (1, 'Web Development',        'Websites, web apps, APIs and e-commerce',          'code'),
 (2, 'Mobile Development',     'Android, iOS and cross-platform apps',             'smartphone'),
 (3, 'Design & Creative',      'UI/UX, branding, graphics and illustration',       'palette'),
 (4, 'Writing & Translation',  'Content, copywriting, technical writing',          'pen-tool'),
 (5, 'Data Science & AI',      'Analytics, machine learning, dashboards',          'brain'),
 (6, 'Digital Marketing',      'SEO, social media, ads and email marketing',       'megaphone'),
 (7, 'Video & Animation',      'Editing, motion graphics and explainer videos',    'video'),
 (8, 'IT & Networking',        'Cloud, DevOps, networking and security',           'server');

INSERT INTO skills (id, name, category_id) VALUES
 (1,'React',1),(2,'Node.js',1),(3,'MySQL',1),(4,'HTML/CSS',1),(5,'JavaScript',1),(6,'PHP',1),(7,'Express.js',1),
 (8,'Flutter',2),(9,'Android',2),(10,'iOS',2),(11,'React Native',2),
 (12,'UI/UX Design',3),(13,'Figma',3),(14,'Logo Design',3),(15,'Graphic Design',3),
 (16,'Content Writing',4),(17,'Technical Writing',4),(18,'Copywriting',4),(19,'Translation',4),
 (20,'Python',5),(21,'Machine Learning',5),(22,'Data Analysis',5),(23,'Power BI',5),
 (24,'SEO',6),(25,'Social Media Marketing',6),(26,'Google Ads',6),
 (27,'Video Editing',7),(28,'Motion Graphics',7),
 (29,'AWS',8),(30,'Docker',8),(31,'Linux',8),(32,'Cybersecurity',8);

INSERT INTO platform_settings (setting_key, setting_value, description) VALUES
 ('platform_fee_percent',  '10',  'Service fee deducted from each released milestone payment (%)'),
 ('currency',              'INR', 'Platform currency (ISO 4217)'),
 ('min_job_budget',        '500', 'Minimum budget allowed when posting a job'),
 ('max_proposals_per_day', '20',  'Maximum proposals a freelancer can submit per day');

-- ------------------------------ PART B (DEMO) ------------------------
SET @pw = '$2a$10$IJTAmmif/NSSqRmr4OeEG.xLLLgKkJTMvsjtvc0vxdAeimbf/C5Tu';  -- Password@123

INSERT INTO users (id, full_name, email, password_hash, role, status, email_verified, profile_completed, is_demo, created_at) VALUES
 (1, 'Platform Admin',  'admin@demo.freelancehub.test',  @pw, 'admin',      'active', 1, 1, 1, NOW() - INTERVAL 200 DAY),
 (2, 'Arjun Mehta',     'arjun@demo.freelancehub.test',  @pw, 'client',     'active', 1, 1, 1, NOW() - INTERVAL 170 DAY),
 (3, 'Priya Nair',      'priya@demo.freelancehub.test',  @pw, 'client',     'active', 1, 1, 1, NOW() - INTERVAL 120 DAY),
 (4, 'Rahul Verma',     'rahul@demo.freelancehub.test',  @pw, 'client',     'active', 1, 1, 1, NOW() - INTERVAL 40 DAY),
 (5, 'Divya Krishnan',  'divya@demo.freelancehub.test',  @pw, 'freelancer', 'active', 1, 1, 1, NOW() - INTERVAL 160 DAY),
 (6, 'Karthik Raj',     'karthik@demo.freelancehub.test',@pw, 'freelancer', 'active', 1, 1, 1, NOW() - INTERVAL 140 DAY),
 (7, 'Sneha Iyer',      'sneha@demo.freelancehub.test',  @pw, 'freelancer', 'active', 1, 1, 1, NOW() - INTERVAL 100 DAY),
 (8, 'Vikram Singh',    'vikram@demo.freelancehub.test', @pw, 'freelancer', 'active', 1, 1, 1, NOW() - INTERVAL 60 DAY),
 (9, 'Ananya Das',      'ananya@demo.freelancehub.test', @pw, 'freelancer', 'active', 1, 1, 1, NOW() - INTERVAL 20 DAY);

INSERT INTO client_profiles (user_id, company_name, company_description, industry, location, phone, website, rating_avg, rating_count) VALUES
 (2, 'ShopKart Retail',  'Online retail startup selling home decor.',      'E-commerce', 'Chennai, India',   '+91 90000 00002', 'https://shopkart.example', 5.00, 1),
 (3, 'PixelWorks Studio','Design agency building SaaS products.',          'Software',   'Bengaluru, India', '+91 90000 00003', 'https://pixelworks.example', 0, 0),
 (4, 'DataLeaf Analytics','Analytics consulting for small businesses.',    'Consulting', 'Pune, India',      '+91 90000 00004', NULL, 0, 0);

INSERT INTO freelancer_profiles (user_id, title, bio, hourly_rate, experience_level, years_experience, experience_summary, availability, location, is_verified, rating_avg, rating_count, completed_projects) VALUES
 (5, 'Full-Stack MERN Developer', 'I build fast, accessible web apps with React and Node.js.', 900.00, 'expert', 6,
     'Built 30+ production web apps for startups; led a team of 4 at a fintech company.', 'available', 'Chennai, India', 1, 4.75, 1, 1),
 (6, 'Backend & Database Engineer', 'APIs, MySQL tuning and cloud deployments.', 750.00, 'intermediate', 4,
     'Designed REST APIs and MySQL schemas for logistics and ed-tech products.', 'available', 'Coimbatore, India', 0, 0, 0, 0),
 (7, 'UI/UX & Brand Designer', 'Clean interfaces and memorable brand identities.', 800.00, 'expert', 5,
     'Designed products for 20+ SaaS companies; Figma community contributor.', 'busy', 'Bengaluru, India', 1, 0, 0, 0),
 (8, 'Flutter Mobile Developer', 'Cross-platform apps with beautiful UI.', 650.00, 'intermediate', 3,
     'Published 8 apps on Play Store and App Store.', 'available', 'Delhi, India', 0, 0, 0, 0),
 (9, 'Data Analyst & Python Developer', 'Turning data into decisions with Python and Power BI.', 500.00, 'entry', 1,
     'Final-year IT student with internships in data analytics.', 'available', 'Kolkata, India', 0, 0, 0, 0);

INSERT INTO freelancer_skills (freelancer_id, skill_id) VALUES
 (5,1),(5,2),(5,3),(5,5),(5,7),(6,2),(6,3),(6,7),(6,29),(6,30),(7,12),(7,13),(7,14),(7,15),
 (8,8),(8,9),(8,11),(9,20),(9,22),(9,23),(9,21);

INSERT INTO portfolio_projects (freelancer_id, title, description, project_url) VALUES
 (5, 'Grocery delivery web app', 'React + Node.js app with real-time order tracking.', 'https://example.com/grocery'),
 (5, 'Clinic appointment system', 'Booking, reminders and admin dashboard.', 'https://example.com/clinic'),
 (7, 'Fintech mobile banking UI', 'Complete design system and 60+ screens in Figma.', 'https://example.com/fintech-ui'),
 (8, 'Fitness tracker app', 'Flutter app with charts and wearables sync.', 'https://example.com/fitness'),
 (9, 'Sales dashboard', 'Power BI dashboard for a retail chain.', NULL);

INSERT INTO education (freelancer_id, institution, degree, field_of_study, start_year, end_year) VALUES
 (5, 'Anna University', 'B.E.', 'Computer Science', 2014, 2018),
 (6, 'PSG College of Technology', 'B.Tech', 'Information Technology', 2016, 2020),
 (7, 'National Institute of Design', 'B.Des', 'Communication Design', 2015, 2019),
 (9, 'Chennai Institute of Technology', 'B.Tech', 'Information Technology', 2023, 2027);

INSERT INTO certifications (freelancer_id, name, issuer, issue_date, credential_url) VALUES
 (5, 'AWS Certified Developer - Associate', 'Amazon Web Services', '2023-04-10', NULL),
 (7, 'Google UX Design Certificate', 'Google', '2022-08-15', NULL),
 (9, 'Data Analytics Professional Certificate', 'Google', '2025-11-02', NULL);

INSERT INTO jobs (id, client_id, category_id, title, description, experience_level, budget_type, budget_min, budget_max, deadline, delivery_days, additional_requirements, status, proposals_count, published_at, created_at) VALUES
 (1, 2, 1, 'Build an e-commerce website in React and Node.js',
  'We need a responsive online store with product catalogue, cart, checkout with payment gateway, order tracking and an admin panel to manage products and orders.',
  'expert', 'fixed', 30000, 60000, CURDATE() + INTERVAL 45 DAY, 40, 'Code must be on GitHub with a README.', 'open', 2, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY),
 (2, 2, 2, 'Flutter app for local food delivery',
  'Customer app with restaurant listing, menu, cart, live order status and push notifications. Backend API is ready.',
  'intermediate', 'fixed', 25000, 45000, CURDATE() + INTERVAL 60 DAY, 50, NULL, 'open', 1, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
 (3, 3, 3, 'Logo and brand identity for a SaaS product',
  'Looking for a modern logo, colour palette, typography and a one-page brand guideline for our project management tool.',
  'intermediate', 'fixed', 8000, 15000, CURDATE() + INTERVAL 20 DAY, 14, 'Provide 3 initial concepts.', 'open', 1, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
 (4, 3, 6, 'SEO audit and on-page optimisation for SaaS website',
  'Full technical SEO audit, keyword research and on-page fixes for 25 pages. Monthly report required.',
  'intermediate', 'hourly', 500, 1200, CURDATE() + INTERVAL 30 DAY, 30, NULL, 'open', 1, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
 (5, 4, 5, 'Sales analytics dashboard with Python',
  'Clean our sales CSV exports and build an interactive dashboard (Streamlit or Power BI) with monthly trends and forecasts.',
  'entry', 'fixed', 10000, 20000, CURDATE() + INTERVAL 25 DAY, 21, NULL, 'open', 1, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
 (6, 4, 4, 'Technical blog articles on cloud computing',
  'Four in-depth articles (1500+ words each) on AWS, Docker and CI/CD for beginners.',
  'entry', 'hourly', 400, 800, CURDATE() + INTERVAL 30 DAY, 20, NULL, 'open', 0, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR),
 (7, 2, 1, 'Company landing page redesign',
  'Redesign and rebuild our marketing landing page in React with animations and a contact form.',
  'intermediate', 'fixed', 15000, 25000, CURDATE() - INTERVAL 30 DAY, 30, NULL, 'completed', 1, NOW() - INTERVAL 110 DAY, NOW() - INTERVAL 110 DAY),
 (8, 3, 3, 'Admin dashboard UI kit in Figma',
  'Design a reusable admin dashboard UI kit with components, dark mode and 12 key screens.',
  'expert', 'fixed', 12000, 18000, CURDATE() + INTERVAL 20 DAY, 30, NULL, 'in_progress', 1, NOW() - INTERVAL 25 DAY, NOW() - INTERVAL 25 DAY),
 (9, 4, 8, 'Set up CI/CD pipeline on AWS (draft)',
  'Draft: GitHub Actions pipeline deploying a Node app to AWS EC2 with Docker.',
  'intermediate', 'fixed', 8000, 12000, NULL, 15, NULL, 'draft', 0, NULL, NOW() - INTERVAL 1 DAY);

INSERT INTO job_skills (job_id, skill_id) VALUES
 (1,1),(1,2),(1,3),(1,7),(2,8),(2,9),(3,13),(3,14),(3,15),(4,24),(5,20),(5,22),(5,23),(6,17),(6,29),(6,30),
 (7,1),(7,4),(7,5),(8,12),(8,13),(9,29),(9,30),(9,31);

INSERT INTO proposals (id, job_id, freelancer_id, cover_letter, bid_amount, delivery_days, relevant_experience, status, created_at) VALUES
 (1, 1, 5, 'I have built several e-commerce stores with React and Node.js, including payment integration and admin dashboards. I can deliver a production-ready store with tests.', 52000, 35, 'Grocery delivery web app, clinic booking system.', 'submitted', NOW() - INTERVAL 5 DAY),
 (2, 1, 6, 'Strong backend and MySQL experience; I will design a scalable schema and clean REST APIs, paired with a React frontend.', 45000, 40, 'Logistics APIs at scale.', 'shortlisted', NOW() - INTERVAL 4 DAY),
 (3, 3, 7, 'Brand identity is my speciality. You will get 3 distinct concepts within 5 days and unlimited revisions on the chosen one.', 12000, 12, 'Fintech brand + UI system.', 'submitted', NOW() - INTERVAL 2 DAY),
 (4, 2, 8, 'I have shipped 8 Flutter apps including a food delivery app. I can reuse proven modules to deliver faster.', 38000, 45, 'Fitness tracker, food delivery apps.', 'viewed', NOW() - INTERVAL 3 DAY),
 (5, 5, 9, 'I am a data analytics student with internship experience building Power BI dashboards for retail sales.', 12000, 18, 'Retail sales dashboard.', 'submitted', NOW() - INTERVAL 20 HOUR),
 (6, 7, 5, 'I will redesign your landing page with modern animations and a fast, SEO-friendly React build.', 20000, 25, NULL, 'accepted', NOW() - INTERVAL 105 DAY),
 (7, 8, 7, 'I have designed multiple admin UI kits; I will deliver a fully componentised Figma file with auto-layout and variants.', 15000, 28, NULL, 'accepted', NOW() - INTERVAL 22 DAY),
 (8, 4, 6, 'I can run a complete technical SEO audit with Screaming Frog and fix on-page issues.', 900, 30, NULL, 'submitted', NOW() - INTERVAL 1 DAY);

INSERT INTO contracts (id, contract_number, job_id, proposal_id, client_id, freelancer_id, title, agreed_amount, start_date, expected_end_date, terms, status, accepted_at, completed_at, created_at) VALUES
 (1, 'CTR-DEMO-0001', 7, 6, 2, 5, 'Company landing page redesign', 20000, CURDATE() - INTERVAL 100 DAY, CURDATE() - INTERVAL 70 DAY,
  'Work is delivered per milestone. Payment for each milestone is released after client approval.', 'completed', NOW() - INTERVAL 100 DAY, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 101 DAY),
 (2, 'CTR-DEMO-0002', 8, 7, 3, 7, 'Admin dashboard UI kit in Figma', 15000, CURDATE() - INTERVAL 20 DAY, CURDATE() + INTERVAL 10 DAY,
  'Work is delivered per milestone. Payment for each milestone is released after client approval.', 'active', NOW() - INTERVAL 20 DAY, NULL, NOW() - INTERVAL 21 DAY);

INSERT INTO milestones (id, contract_id, title, description, deliverables, amount, due_date, sequence_no, status, funded_at, started_at, submitted_at, approved_at, released_at) VALUES
 (1, 1, 'Design mockups', 'Desktop and mobile mockups of the new landing page.', 'Figma file with 2 variants', 8000, CURDATE() - INTERVAL 90 DAY, 1, 'released',
   NOW() - INTERVAL 99 DAY, NOW() - INTERVAL 98 DAY, NOW() - INTERVAL 92 DAY, NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 90 DAY),
 (2, 1, 'Development and launch', 'React build, animations, contact form and deployment.', 'Source code + live URL', 12000, CURDATE() - INTERVAL 62 DAY, 2, 'released',
   NOW() - INTERVAL 88 DAY, NOW() - INTERVAL 87 DAY, NOW() - INTERVAL 63 DAY, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 60 DAY),
 (3, 2, 'Component library', 'Buttons, inputs, tables, cards, charts with variants and dark mode.', 'Figma component library', 6000, CURDATE() - INTERVAL 2 DAY, 1, 'submitted',
   NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 1 DAY, NULL, NULL),
 (4, 2, 'Dashboard screens', '12 key screens using the component library.', 'Figma screens + prototype', 9000, CURDATE() + INTERVAL 10 DAY, 2, 'pending',
   NULL, NULL, NULL, NULL, NULL);

INSERT INTO milestone_submissions (milestone_id, freelancer_id, notes, status, client_feedback, reviewed_at, created_at) VALUES
 (1, 5, 'Mockups for desktop and mobile are ready in the shared Figma file.', 'approved', 'Looks great!', NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 92 DAY),
 (2, 5, 'Site deployed at the staging URL; source pushed to your repository.', 'approved', 'Perfect, thank you.', NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 63 DAY),
 (3, 7, 'Component library complete: 48 components with light and dark variants.', 'pending_review', NULL, NULL, NOW() - INTERVAL 1 DAY);

INSERT INTO payments (id, receipt_number, milestone_id, contract_id, client_id, freelancer_id, amount, platform_fee, freelancer_amount, currency, gateway, gateway_order_id, gateway_payment_id, status, paid_at, released_at, created_at) VALUES
 (1, 'RCPT-DEMO-0001', 1, 1, 2, 5,  8000,  800,  7200, 'INR', 'simulated', 'order_sim_demo0001', 'pay_sim_demo0001', 'released', NOW() - INTERVAL 99 DAY, NOW() - INTERVAL 90 DAY, NOW() - INTERVAL 99 DAY),
 (2, 'RCPT-DEMO-0002', 2, 1, 2, 5, 12000, 1200, 10800, 'INR', 'simulated', 'order_sim_demo0002', 'pay_sim_demo0002', 'released', NOW() - INTERVAL 88 DAY, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 88 DAY),
 (3, 'RCPT-DEMO-0003', 3, 2, 3, 7,  6000,  600,  5400, 'INR', 'simulated', 'order_sim_demo0003', 'pay_sim_demo0003', 'held',     NOW() - INTERVAL 19 DAY, NULL, NOW() - INTERVAL 19 DAY);

INSERT INTO transactions (transaction_ref, payment_id, user_id, type, direction, amount, description, created_at) VALUES
 ('TXN-DEMO-0001', 1, 2,    'deposit',      'debit',  8000,  'Milestone funding: Design mockups',          NOW() - INTERVAL 99 DAY),
 ('TXN-DEMO-0002', 1, NULL, 'escrow_hold',  'credit', 8000,  'Held for milestone: Design mockups',         NOW() - INTERVAL 99 DAY),
 ('TXN-DEMO-0003', 1, 5,    'release',      'credit', 7200,  'Payment released: Design mockups',           NOW() - INTERVAL 90 DAY),
 ('TXN-DEMO-0004', 1, NULL, 'platform_fee', 'credit', 800,   'Platform fee: Design mockups',               NOW() - INTERVAL 90 DAY),
 ('TXN-DEMO-0005', 2, 2,    'deposit',      'debit',  12000, 'Milestone funding: Development and launch',  NOW() - INTERVAL 88 DAY),
 ('TXN-DEMO-0006', 2, NULL, 'escrow_hold',  'credit', 12000, 'Held for milestone: Development and launch', NOW() - INTERVAL 88 DAY),
 ('TXN-DEMO-0007', 2, 5,    'release',      'credit', 10800, 'Payment released: Development and launch',   NOW() - INTERVAL 60 DAY),
 ('TXN-DEMO-0008', 2, NULL, 'platform_fee', 'credit', 1200,  'Platform fee: Development and launch',       NOW() - INTERVAL 60 DAY),
 ('TXN-DEMO-0009', 3, 3,    'deposit',      'debit',  6000,  'Milestone funding: Component library',       NOW() - INTERVAL 19 DAY),
 ('TXN-DEMO-0010', 3, NULL, 'escrow_hold',  'credit', 6000,  'Held for milestone: Component library',      NOW() - INTERVAL 19 DAY);

INSERT INTO reviews (contract_id, reviewer_id, reviewee_id, rating_quality, rating_communication, rating_timeliness, rating_professionalism, rating_overall, comment, created_at) VALUES
 (1, 2, 5, 5, 5, 4, 5, 4.75, 'Divya delivered a beautiful, fast landing page. Slight delay on launch but excellent quality.', NOW() - INTERVAL 59 DAY),
 (1, 5, 2, 5, 5, 5, 5, 5.00, 'Clear requirements and quick feedback. Great client to work with.', NOW() - INTERVAL 58 DAY);

INSERT INTO conversations (id, job_id, contract_id, created_by, last_message_at, created_at) VALUES
 (1, 7, 1, 2, NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 100 DAY),
 (2, 8, 2, 3, NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 20 DAY);

INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES
 (1, 2, NOW() - INTERVAL 60 DAY), (1, 5, NOW() - INTERVAL 60 DAY),
 (2, 3, NOW() - INTERVAL 2 DAY),  (2, 7, NOW() - INTERVAL 1 DAY);

INSERT INTO messages (conversation_id, sender_id, body, read_at, created_at) VALUES
 (1, 2, 'Hi Divya, welcome aboard! Looking forward to the mockups.', NOW() - INTERVAL 100 DAY, NOW() - INTERVAL 100 DAY),
 (1, 5, 'Thanks Arjun! I will share the first drafts by Friday.', NOW() - INTERVAL 100 DAY, NOW() - INTERVAL 100 DAY),
 (1, 2, 'The site looks great - approving the final milestone now.', NOW() - INTERVAL 60 DAY, NOW() - INTERVAL 60 DAY),
 (2, 3, 'Hi Sneha, please use our brand blue as the primary colour.', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
 (2, 7, 'Noted! Component library is submitted for your review.', NULL, NOW() - INTERVAL 1 DAY);

INSERT INTO notifications (user_id, type, title, message, link, is_read, created_at) VALUES
 (2, 'proposal_received', 'New proposal received', 'Divya Krishnan sent a proposal for "Build an e-commerce website in React and Node.js".', '/client/jobs/1/proposals', 0, NOW() - INTERVAL 5 DAY),
 (2, 'proposal_received', 'New proposal received', 'Karthik Raj sent a proposal for "Build an e-commerce website in React and Node.js".', '/client/jobs/1/proposals', 0, NOW() - INTERVAL 4 DAY),
 (3, 'deliverable_submitted', 'Deliverable submitted', 'Sneha Iyer submitted work for "Component library".', '/contracts/2', 0, NOW() - INTERVAL 1 DAY),
 (7, 'milestone_funded', 'Milestone funded', '"Component library" has been funded. You can start working.', '/contracts/2', 1, NOW() - INTERVAL 19 DAY),
 (6, 'proposal_shortlisted', 'Proposal shortlisted', 'Your proposal for "Build an e-commerce website in React and Node.js" was shortlisted.', '/freelancer/proposals', 0, NOW() - INTERVAL 3 DAY);

INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES
 (1, 'admin.verification.approve', 'user', 5, JSON_OBJECT('note', 'Seeded demo verification'), NOW() - INTERVAL 150 DAY),
 (1, 'admin.verification.approve', 'user', 7, JSON_OBJECT('note', 'Seeded demo verification'), NOW() - INTERVAL 90 DAY);
