import {
  LayoutDashboard, Briefcase, PlusCircle, Users, FileText, MessageSquare, CreditCard, BarChart3, AlertTriangle,
  Bell, UserCircle, Settings, Search, Send, Star, FolderKanban, ShieldCheck, Tags, Wrench, ScrollText, Receipt, Gavel, Layers,
} from 'lucide-react';

/**
 * Sidebar per role. Each role sees only the sections it uses; the matching routes are guarded by role in
 * AppRoutes.jsx and the API enforces roles again on the server.
 *
 * badge: key into the counts the layout collects —
 *   messages / notifications (live, socket) and the per-role counters from GET /dashboard/badges:
 *   client { proposals, approvals, disputes } · freelancer { offers, revisions, disputes } · admin { verifications, disputes }
 * badgeTone: 'accent' (default, informational) | 'alert' (needs action).
 */
export const NAV = {
  client: [
    {
      section: 'Work',
      items: [
        { to: '/client/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/client/jobs/new', label: 'Post a Job', icon: PlusCircle },
        { to: '/client/jobs', label: 'My Jobs', icon: Briefcase, end: true, badge: 'proposals', badgeHint: 'new proposals' },
        { to: '/freelancers', label: 'Find Freelancers', icon: Search },
        { to: '/contracts', label: 'Contracts', icon: FileText, badge: 'approvals', badgeTone: 'alert', badgeHint: 'milestones to approve' },
        { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 'messages', badgeHint: 'unread' },
      ],
    },
    {
      section: 'Money',
      items: [
        { to: '/payments', label: 'Payments', icon: CreditCard },
        { to: '/reports', label: 'Spending Reports', icon: BarChart3 },
      ],
    },
    {
      section: 'Account',
      items: [
        { to: '/disputes', label: 'Disputes', icon: AlertTriangle, badge: 'disputes', badgeTone: 'alert', badgeHint: 'open' },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications', badgeHint: 'unread' },
        { to: '/client/profile', label: 'Profile', icon: UserCircle },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ],
  freelancer: [
    {
      section: 'Work',
      items: [
        { to: '/freelancer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/jobs', label: 'Find Jobs', icon: Search, end: true },
        { to: '/freelancer/proposals', label: 'My Proposals', icon: Send },
        { to: '/contracts', label: 'Contracts', icon: FileText, badge: 'contractActions', badgeTone: 'alert', badgeHint: 'offers / revisions' },
        { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 'messages', badgeHint: 'unread' },
      ],
    },
    {
      section: 'Money',
      items: [
        { to: '/payments', label: 'Earnings', icon: CreditCard },
        { to: '/reports', label: 'Reports', icon: BarChart3 },
      ],
    },
    {
      section: 'Profile',
      items: [
        { to: '/freelancer/profile/edit', label: 'Edit Profile', icon: UserCircle },
        { to: '/freelancer/portfolio', label: 'Portfolio', icon: FolderKanban },
        { to: '/freelancer/reviews', label: 'Reviews', icon: Star },
      ],
    },
    {
      section: 'Account',
      items: [
        { to: '/disputes', label: 'Disputes', icon: AlertTriangle, badge: 'disputes', badgeTone: 'alert', badgeHint: 'open' },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications', badgeHint: 'unread' },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ],
  admin: [
    {
      section: 'Overview',
      items: [
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
      ],
    },
    {
      section: 'People',
      items: [
        { to: '/admin/users', label: 'Users', icon: Users },
        { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck, badge: 'verifications', badgeTone: 'alert', badgeHint: 'pending' },
      ],
    },
    {
      section: 'Marketplace',
      items: [
        { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
        { to: '/admin/contracts', label: 'Contracts', icon: FileText },
        { to: '/admin/payments', label: 'Payments', icon: Receipt },
        { to: '/admin/categories', label: 'Categories', icon: Layers },
        { to: '/admin/skills', label: 'Skills', icon: Tags },
      ],
    },
    {
      section: 'Trust & Safety',
      items: [
        { to: '/admin/disputes', label: 'Disputes', icon: Gavel, badge: 'disputes', badgeTone: 'alert', badgeHint: 'open' },
        { to: '/admin/reviews', label: 'Reviews', icon: Star },
      ],
    },
    {
      section: 'System',
      items: [
        { to: '/admin/settings', label: 'Platform Settings', icon: Wrench },
        { to: '/admin/logs', label: 'Activity Logs', icon: ScrollText },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications', badgeHint: 'unread' },
      ],
    },
  ],
};

export const ROLE_LABEL = { client: 'Client', freelancer: 'Freelancer', admin: 'Administrator' };
export const ROLE_TAGLINE = { client: 'Hiring workspace', freelancer: 'Freelance workspace', admin: 'Platform console' };
