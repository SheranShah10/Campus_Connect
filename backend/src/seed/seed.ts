import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { UniversityDomain } from '../models/UniversityDomain.js';
import { LostFoundItem } from '../models/LostFoundItem.js';
import { AcademicRequest } from '../models/AcademicRequest.js';
import { Resource } from '../models/Resource.js';
import { CommunityPost } from '../models/CommunityPost.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Notification } from '../models/Notification.js';
import { Report } from '../models/Report.js';
import { AuditLog } from '../models/AuditLog.js';

export async function ensureSeedData(reset = false): Promise<void> {
  if (!reset) {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) return;
  }

  console.log('[Seed] Resetting database (zero mock posts, production-clean state)...');

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      UniversityDomain.deleteMany({}),
      LostFoundItem.deleteMany({}),
      AcademicRequest.deleteMany({}),
      Resource.deleteMany({}),
      CommunityPost.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
      Report.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  const [adminHash, sheranHash] = await Promise.all([
    bcrypt.hash('AdminPass123!', 12),
    bcrypt.hash('Sheran123!', 12),
  ]);

  const admin = await User.create({
    name: 'CampusConnect Admin',
    email: 'admin@campusconnect.edu',
    phoneNumber: '+92 300 0000001',
    passwordHash: adminHash,
    university: 'Bahria University',
    department: 'Platform Administration',
    degreeProgram: 'Administration',
    semester: 'Staff',
    bio: 'CampusConnect Platform Administrator.',
    role: 'admin',
    status: 'active',
    isEmailVerified: true,
  });

  await User.create({
    name: 'Sheran Shah',
    email: 'sheran.shah@bahria.edu.pk',
    phoneNumber: '+92 300 0000000',
    passwordHash: sheranHash,
    university: 'Bahria University',
    department: 'Computer Science',
    degreeProgram: 'B.S. Computer Science',
    semester: 'Semester 6',
    bio: '',
    role: 'student',
    status: 'active',
    isEmailVerified: true,
  });

  await UniversityDomain.insertMany([
    { domain: 'bahria.edu.pk', universityName: 'Bahria University', isActive: true, addedBy: admin._id },
    { domain: 'student.bahria.edu.pk', universityName: 'Bahria University', isActive: true, addedBy: admin._id },
    { domain: 'nu.edu.pk', universityName: 'FAST NUCES', isActive: true, addedBy: admin._id },
    { domain: 'nust.edu.pk', universityName: 'NUST', isActive: true, addedBy: admin._id },
    { domain: 'comsats.edu.pk', universityName: 'COMSATS University', isActive: true, addedBy: admin._id },
    { domain: 'lums.edu.pk', universityName: 'LUMS', isActive: true, addedBy: admin._id },
    { domain: 'stanford.edu', universityName: 'Stanford University', isActive: true, addedBy: admin._id },
    { domain: 'mit.edu', universityName: 'Massachusetts Institute of Technology', isActive: true, addedBy: admin._id },
    { domain: 'ox.ac.uk', universityName: 'University of Oxford', isActive: true, addedBy: admin._id },
    { domain: 'campusconnect.edu', universityName: 'CampusConnect Partner Campus', isActive: true, addedBy: admin._id },
  ]);

  console.log('[Seed] Clean database initialized! Admin: admin@campusconnect.edu | Student: sheran.shah@bahria.edu.pk');
}

const isCli = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isCli) {
  const reset = process.argv.includes('--reset');
  connectDB()
    .then(() => ensureSeedData(reset))
    .then(() => disconnectDB())
    .then(() => {
      console.log('[Seed] Exiting cleanly.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
