import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { ensureSeedData } from '../seed/seed.js';

const app = createApp();

describe('CampusConnect Full-Stack API, University Pool & Admin Approval Tests', () => {
  beforeAll(async () => {
    const testUri = env.mongodbUri.includes('campusconnect')
      ? env.mongodbUri.replace(/campusconnect([^/]*)$/, 'campusconnect_test$1')
      : 'mongodb://127.0.0.1:27017/campusconnect_test';

    await mongoose.connect(testUri);
    await ensureSeedData(true);
  }, 30000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('returns healthy status and OpenAPI spec', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const docs = await request(app).get('/api/docs');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
  });

  it('requires phone number & approved university domain on registration', async () => {
    const noPhone = await request(app).post('/api/auth/register').send({
      name: 'No Phone Student',
      email: 'nophone@bahria.edu.pk',
      password: 'Password123!',
      university: 'Bahria University',
      department: 'CS',
      degreeProgram: 'BSCS',
      semester: '4',
    });
    expect(noPhone.status).toBe(400);

    const badDomain = await request(app).post('/api/auth/register').send({
      name: 'Outside User',
      email: 'outside@gmail.com',
      phoneNumber: '+92 300 1234567',
      password: 'Password123!',
      university: 'Unknown',
      department: 'CS',
      degreeProgram: 'BS',
      semester: '1',
    });
    expect(badDomain.status).toBe(400);
    expect(badDomain.body.error.code).toBe('UNAPPROVED_EMAIL_DOMAIN');

    const okRes = await request(app).post('/api/auth/register').send({
      name: 'Ayesha Khan',
      email: 'ayesha.khan@bahria.edu.pk',
      phoneNumber: '+92 321 9876543',
      password: 'Password123!',
      university: 'Bahria University',
      department: 'Computer Science',
      degreeProgram: 'B.S. CS',
      semester: 'Semester 3',
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.user.phoneNumber).toBe('+92 321 9876543');
    expect(okRes.body.data.user.university).toBe('Bahria University');
  });

  it('enforces university pool isolation, Lost & Found admin approval, and anonymous privacy', async () => {
    // Register a student in a DIFFERENT university (FAST NUCES)
    const fastReg = await request(app).post('/api/auth/register').send({
      name: 'Bilal Tariq',
      email: 'bilal.tariq@nu.edu.pk',
      phoneNumber: '+92 333 1112223',
      password: 'Password123!',
      university: 'FAST NUCES',
      department: 'CS',
      degreeProgram: 'BSCS',
      semester: 'Semester 5',
    });
    expect(fastReg.status).toBe(201);
    const fastCookie = fastReg.headers['set-cookie'];

    // Bahria student Sheran Shah logs in and creates an anonymous Lost item
    const sheranLogin = await request(app).post('/api/auth/login').send({
      email: 'sheran.shah@bahria.edu.pk',
      password: 'Sheran123!',
    });
    expect(sheranLogin.status).toBe(200);
    const sheranCookie = sheranLogin.headers['set-cookie'];

    const createRes = await request(app)
      .post('/api/lost-found')
      .set('Cookie', sheranCookie)
      .send({
        type: 'found',
        title: 'Found Dell Laptop Charger in E-8 Block',
        category: 'electronics',
        description: 'Found near XC-02. Serial number: SN9988776655 and email sheran.shah@bahria.edu.pk',
        location: 'Bahria University E-8 XC Block',
        dateOccurred: new Date().toISOString(),
        isAnonymous: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.item.approvalStatus).toBe('pending');
    const itemId = createRes.body.data.item._id;

    // Another Bahria student (Ayesha) does NOT see it before admin approval
    const ayeshaLogin = await request(app).post('/api/auth/login').send({
      email: 'ayesha.khan@bahria.edu.pk',
      password: 'Password123!',
    });
    const ayeshaCookie = ayeshaLogin.headers['set-cookie'];

    const beforeApprove = await request(app)
      .get('/api/lost-found')
      .set('Cookie', ayeshaCookie);
    expect(beforeApprove.body.data.items.length).toBe(0);

    // Admin approves the Lost & Found item
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@campusconnect.edu',
      password: 'AdminPass123!',
    });
    const adminCookie = adminLogin.headers['set-cookie'];

    const approveRes = await request(app)
      .patch(`/api/admin/lost-found/${itemId}/approval`)
      .set('Cookie', adminCookie)
      .send({ approvalStatus: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.item.approvalStatus).toBe('approved');

    // Now Ayesha (Bahria University) sees it, with anonymous author & redacted serial
    const afterApproveBahria = await request(app)
      .get(`/api/lost-found/${itemId}`)
      .set('Cookie', ayeshaCookie);
    expect(afterApproveBahria.status).toBe(200);
    expect(afterApproveBahria.body.data.item.author._id).toBeNull();
    expect(afterApproveBahria.body.data.item.description).not.toContain('SN9988776655');

    // FAST NUCES student (Bilal) CANNOT see Bahria University's item
    const fastList = await request(app).get('/api/lost-found').set('Cookie', fastCookie);
    expect(fastList.body.data.items.length).toBe(0);

    const fastDetail = await request(app)
      .get(`/api/lost-found/${itemId}`)
      .set('Cookie', fastCookie);
    expect(fastDetail.status).toBe(403);
  });

  it('allows admin to remove community posts and enforce RBAC', async () => {
    const sheranLogin = await request(app).post('/api/auth/login').send({
      email: 'sheran.shah@bahria.edu.pk',
      password: 'Sheran123!',
    });
    const sheranCookie = sheranLogin.headers['set-cookie'];

    const studentAdminAttempt = await request(app)
      .get('/api/admin/analytics')
      .set('Cookie', sheranCookie);
    expect(studentAdminAttempt.status).toBe(403);

    const postRes = await request(app)
      .post('/api/community')
      .set('Cookie', sheranCookie)
      .send({
        title: 'Test Post For Admin Removal',
        content: 'Testing admin post removal capability.',
        category: 'General Discussion',
      });
    expect(postRes.status).toBe(201);
    const postId = postRes.body.data.post._id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@campusconnect.edu',
      password: 'AdminPass123!',
    });
    const adminCookie = adminLogin.headers['set-cookie'];

    const removeRes = await request(app)
      .delete(`/api/admin/community/${postId}`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Removed during moderation test' });
    expect(removeRes.status).toBe(200);

    const afterRemove = await request(app)
      .get(`/api/community/${postId}`)
      .set('Cookie', sheranCookie);
    expect(afterRemove.status).toBe(404);
  });
});
