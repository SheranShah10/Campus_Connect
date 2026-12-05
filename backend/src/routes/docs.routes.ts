import { Router, type Request, type Response } from 'express';

const router = Router();

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CampusConnect REST API',
    version: '1.0.0',
    description:
      'Full-stack university student community platform API supporting authentication, anonymous mode, Lost & Found, Academic Help, Resource Library, Community Feed, Real-time Messaging, Notifications, Global Search, and Admin Moderation.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  paths: {
    '/health': { get: { summary: 'Health check', tags: ['System'] } },
    '/auth/register': { post: { summary: 'Register with university email', tags: ['Auth'] } },
    '/auth/login': { post: { summary: 'Sign in and set HttpOnly JWT cookie', tags: ['Auth'] } },
    '/auth/logout': { post: { summary: 'Clear session cookie', tags: ['Auth'] } },
    '/auth/me': { get: { summary: 'Get authenticated student profile', tags: ['Auth'] } },
    '/auth/verify-email': { post: { summary: 'Verify university email token', tags: ['Auth'] } },
    '/auth/change-password': { post: { summary: 'Change account password', tags: ['Auth'] } },
    '/users/profile': { patch: { summary: 'Update profile, privacy & anonymity defaults', tags: ['Users'] } },
    '/users/my-posts': { get: { summary: 'List all posts created by current user', tags: ['Users'] } },
    '/lost-found': {
      get: { summary: 'List/filter Lost & Found reports', tags: ['Lost & Found'] },
      post: { summary: 'Create Lost or Found item report', tags: ['Lost & Found'] },
    },
    '/lost-found/{id}': {
      get: { summary: 'Get Lost & Found report details', tags: ['Lost & Found'] },
      patch: { summary: 'Edit report or update Lost/Found/Claimed/Returned status', tags: ['Lost & Found'] },
      delete: { summary: 'Delete report', tags: ['Lost & Found'] },
    },
    '/lost-found/{id}/claim': {
      post: { summary: 'Submit ownership claim with private verification answers', tags: ['Lost & Found'] },
    },
    '/lost-found/{id}/claims/{claimId}': {
      patch: { summary: 'Approve or reject ownership claim', tags: ['Lost & Found'] },
    },
    '/academic-requests': {
      get: { summary: 'Search & filter academic help requests', tags: ['Academic Help'] },
      post: { summary: 'Create an academic help or resource request', tags: ['Academic Help'] },
    },
    '/academic-requests/{id}/responses': {
      post: { summary: 'Respond to an academic request with notes/files', tags: ['Academic Help'] },
    },
    '/resources': {
      get: { summary: 'Searchable academic resource library', tags: ['Resources'] },
      post: { summary: 'Share a new academic resource', tags: ['Resources'] },
    },
    '/resources/{id}/download': {
      post: { summary: 'Track resource download count', tags: ['Resources'] },
    },
    '/community': {
      get: { summary: 'Browse & filter community posts', tags: ['Community'] },
      post: { summary: 'Create community post (Identified or Anonymous)', tags: ['Community'] },
    },
    '/community/{id}/comments': {
      post: { summary: 'Add comment to a community post', tags: ['Community'] },
    },
    '/messages/conversations': {
      get: { summary: 'List private conversations (anonymous-safe)', tags: ['Messaging'] },
      post: { summary: 'Start or open a context-aware conversation', tags: ['Messaging'] },
    },
    '/notifications': {
      get: { summary: 'Fetch user notifications', tags: ['Notifications'] },
    },
    '/search': {
      get: { summary: 'Global cross-module search with advanced filters', tags: ['Search'] },
    },
    '/reports': {
      post: { summary: 'Submit abuse or content report', tags: ['Moderation'] },
    },
    '/admin/analytics': {
      get: { summary: 'Platform statistics & category analytics', tags: ['Admin'] },
    },
  },
};

router.get('/', (_req: Request, res: Response) => {
  res.json(openApiSpec);
});

export default router;
