-- Reference data (safe to re-run)
USE freelance_marketplace;

INSERT IGNORE INTO categories (name) VALUES
  ('Web Development'), ('Mobile Development'), ('Design & Creative'),
  ('Writing & Translation'), ('Data Science & AI'), ('Digital Marketing');

INSERT IGNORE INTO skills (name, category_id) VALUES
  ('React', 1), ('Node.js', 1), ('MySQL', 1), ('HTML/CSS', 1),
  ('Flutter', 2), ('Android', 2), ('UI/UX Design', 3), ('Figma', 3),
  ('Content Writing', 4), ('Python', 5), ('Machine Learning', 5), ('SEO', 6);

INSERT IGNORE INTO platform_settings (setting_key, setting_value) VALUES
  ('platform_fee_percent', '10'),
  ('currency', 'INR');
