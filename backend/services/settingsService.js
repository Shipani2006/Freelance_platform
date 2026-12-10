import { query } from '../config/db.js';

export const DEFAULT_SETTINGS = {
  platform_fee_percent: '10',
  currency: 'INR',
  min_job_budget: '500',
  max_proposals_per_day: '20',
};

export async function getSettings() {
  const rows = await query("SELECT setting_key, setting_value FROM platform_settings WHERE setting_key NOT LIKE 'pref:%'");
  const out = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => { out[r.setting_key] = r.setting_value; });
  return out;
}

export async function getFeePercent() {
  const s = await getSettings();
  const pct = Number(s.platform_fee_percent);
  return Number.isFinite(pct) && pct >= 0 && pct <= 50 ? pct : 10;
}
