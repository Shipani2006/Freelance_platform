import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from '../controllers/profileController.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid id');
const url = (f) => body(f).optional({ values: 'falsy' }).trim().isURL({ require_protocol: true }).withMessage('Enter a full URL starting with http(s)://');
const year = (f) => body(f).optional({ values: 'falsy' }).isInt({ min: 1950, max: 2100 }).withMessage('Enter a valid year');

// ---- /api/users ----
export const usersRouter = Router();
usersRouter.post('/me/avatar', authenticate, upload('avatars', { kind: 'image', maxFiles: 1, maxMb: 5 }).single('avatar'), h(c.uploadAvatar));

// ---- /api/clients ----
export const clientsRouter = Router();
clientsRouter.get('/me', authenticate, authorize(ROLES.CLIENT), h(c.getMyClientProfile));
clientsRouter.put('/me', authenticate, authorize(ROLES.CLIENT), validate([
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2-120 characters'),
  body('companyName').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('companyDescription').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
  body('industry').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  body('location').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('phone').optional({ values: 'falsy' }).trim().matches(/^[+\d][\d\s-]{6,20}$/).withMessage('Enter a valid phone number'),
  url('website'),
]), h(c.updateClientProfile));
clientsRouter.get('/:id', validate([idParam]), h(c.getClientProfile));

// ---- /api/freelancers ----
export const freelancersRouter = Router();
const me = [authenticate, authorize(ROLES.FREELANCER)];
freelancersRouter.get('/', h(c.searchFreelancers));
freelancersRouter.get('/testimonials', h(c.testimonials)); // public, read-only; must stay above '/:id'
freelancersRouter.get('/me', ...me, h(c.getMyFreelancerProfile));
freelancersRouter.put('/me', ...me, validate([
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2-120 characters'),
  body('title').trim().isLength({ min: 3, max: 150 }).withMessage('Professional title must be 3-150 characters'),
  body('bio').trim().isLength({ min: 20, max: 5000 }).withMessage('Biography must be at least 20 characters'),
  body('hourlyRate').isFloat({ min: 1, max: 100000 }).withMessage('Hourly rate must be a positive number'),
  body('experienceLevel').isIn(['entry', 'intermediate', 'expert']).withMessage('Choose an experience level'),
  body('yearsExperience').optional({ values: 'falsy' }).isInt({ min: 0, max: 60 }),
  body('experienceSummary').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }),
  body('availability').isIn(['available', 'busy', 'unavailable']).withMessage('Choose availability'),
  body('location').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('skills').isArray({ min: 1, max: 20 }).withMessage('Select 1-20 skills'),
]), h(c.updateFreelancerProfile));

const portfolioUpload = upload('portfolio', { kind: 'image', maxFiles: 1, maxMb: 5 }).single('image');
const portfolioRules = [
  body('title').trim().isLength({ min: 2, max: 150 }).withMessage('Title is required'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
  url('projectUrl'),
];
freelancersRouter.post('/me/portfolio', ...me, portfolioUpload, validate(portfolioRules), h(c.addPortfolio));
freelancersRouter.put('/me/portfolio/:id', ...me, portfolioUpload, validate([idParam, ...portfolioRules]), h(c.updatePortfolio));
freelancersRouter.delete('/me/portfolio/:id', ...me, validate([idParam]), h(c.deletePortfolio));

const eduRules = [
  body('institution').trim().isLength({ min: 2, max: 150 }).withMessage('Institution is required'),
  body('degree').trim().isLength({ min: 2, max: 150 }).withMessage('Degree is required'),
  body('fieldOfStudy').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  year('startYear'), year('endYear'),
  body('endYear').optional({ values: 'falsy' }).custom((v, { req }) => !req.body.startYear || Number(v) >= Number(req.body.startYear)).withMessage('End year must be after start year'),
];
freelancersRouter.post('/me/education', ...me, validate(eduRules), h(c.addEducation));
freelancersRouter.put('/me/education/:id', ...me, validate([idParam, ...eduRules]), h(c.updateEducation));
freelancersRouter.delete('/me/education/:id', ...me, validate([idParam]), h(c.deleteEducation));

const certRules = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Certificate name is required'),
  body('issuer').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('issueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid date'),
  url('credentialUrl'),
];
freelancersRouter.post('/me/certifications', ...me, validate(certRules), h(c.addCertification));
freelancersRouter.put('/me/certifications/:id', ...me, validate([idParam, ...certRules]), h(c.updateCertification));
freelancersRouter.delete('/me/certifications/:id', ...me, validate([idParam]), h(c.deleteCertification));

freelancersRouter.post('/me/verification', ...me, upload('verifications', { maxFiles: 1 }).single('document'), validate([
  body('documentType').isIn(['government_id', 'certificate', 'portfolio', 'other']).withMessage('Choose a document type'),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
]), h(c.requestVerification));

freelancersRouter.get('/:id', optionalAuth, validate([idParam]), h(c.getFreelancer));

// ---- /api/categories, /api/skills ----
export const categoriesRouter = Router();
categoriesRouter.get('/', h(c.listCategories));
export const skillsRouter = Router();
skillsRouter.get('/', h(c.listSkills));
