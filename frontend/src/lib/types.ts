export interface PublicAuthor {
  _id: string | null;
  name: string;
  university: string | null;
  department: string | null;
  degreeProgram: string | null;
  semester: string | null;
  avatarUrl: string | null;
  isAnonymous: boolean;
  isVerified: boolean;
}

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string;
  university: string;
  department: string;
  degreeProgram: string;
  semester: string;
  bio: string;
  avatarUrl: string | null;
  role: 'student' | 'admin';
  status: 'active' | 'suspended' | 'banned';
  isEmailVerified: boolean;
  defaultAnonymousMode: boolean;
  privacy: {
    showEmail: boolean;
    showPhoneNumber: boolean;
    showSemester: boolean;
    showDepartment: boolean;
  };
  notificationPrefs: {
    academicResponses: boolean;
    postComments: boolean;
    lostFoundMatches: boolean;
    messages: boolean;
  };
  stats: {
    helpfulCount: number;
    resourcesShared: number;
    itemsRecovered: number;
  };
  createdAt: string;
}

export type LostFoundCategory =
  | 'electronics'
  | 'accessories'
  | 'books'
  | 'documents'
  | 'wallets'
  | 'keys'
  | 'clothing'
  | 'other';

export type LostFoundStatus = 'Lost' | 'Found' | 'Claimed' | 'Returned';

export interface LostFoundClaim {
  _id: string;
  claimant: PublicAuthor;
  isMyClaim: boolean;
  isAnonymousClaim: boolean;
  message: string;
  answers: Array<{ question: string; answer: string }>;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedAt?: string;
}

export interface LostFoundItem {
  _id: string;
  type: 'lost' | 'found';
  title: string;
  category: LostFoundCategory;
  description: string;
  location: string;
  university: string;
  dateOccurred: string;
  imageUrl: string | null;
  contactPreference: string;
  status: LostFoundStatus;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  isAnonymous: boolean;
  isMine: boolean;
  author: PublicAuthor;
  verificationQuestionsCount: number;
  claimsCount: number;
  verificationQuestions?: Array<{ _id?: string; question: string }>;
  claims?: LostFoundClaim[];
  recoveredAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AcademicResourceType =
  | 'Assignment'
  | 'Past Paper'
  | 'Lecture Notes'
  | 'Presentation'
  | 'Study Guide'
  | 'Lab Manual'
  | 'Course Material'
  | 'Other';

export type AcademicRequestStatus = 'Open' | 'In Progress' | 'Fulfilled' | 'Closed';

export interface FileAttachment {
  url: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AcademicResponse {
  _id: string;
  responder: PublicAuthor;
  isAnonymous: boolean;
  isMine: boolean;
  message: string;
  attachments: FileAttachment[];
  helpfulCount: number;
  hasVotedHelpful: boolean;
  averageRating: number;
  ratingCount: number;
  myRating: number;
  isAcceptedAnswer: boolean;
  createdAt: string;
}

export interface AcademicRequestItem {
  _id: string;
  title: string;
  courseName: string;
  courseCode: string;
  department: string;
  semester: string;
  resourceType: AcademicResourceType;
  description: string;
  deadline?: string | null;
  attachments: FileAttachment[];
  status: AcademicRequestStatus;
  isAnonymous: boolean;
  isMine: boolean;
  author: PublicAuthor;
  responsesCount: number;
  responses?: AcademicResponse[];
  fulfilledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SharedResource {
  _id: string;
  title: string;
  description: string;
  courseName: string;
  courseCode: string;
  department: string;
  semester: string;
  resourceType: AcademicResourceType;
  fileUrl: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  tags: string[];
  isAnonymous: boolean;
  isMine: boolean;
  author: PublicAuthor;
  downloadsCount: number;
  helpfulCount: number;
  hasVotedHelpful: boolean;
  createdAt: string;
}

export type CommunityCategory =
  | 'Lost & Found'
  | 'Academic Help'
  | 'Assignments'
  | 'Past Papers'
  | 'Notes & Resources'
  | 'General Discussion'
  | 'Student Announcements';

export interface CommunityComment {
  _id: string;
  author: PublicAuthor;
  isAnonymous: boolean;
  isMine: boolean;
  content: string;
  likesCount: number;
  replies: Array<{
    _id: string;
    author: PublicAuthor;
    isAnonymous: boolean;
    isMine: boolean;
    content: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export interface CommunityPostItem {
  _id: string;
  title: string;
  content: string;
  category: CommunityCategory;
  tags: string[];
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  sharedResourceId?: string | null;
  isAnonymous: boolean;
  isMine: boolean;
  author: PublicAuthor;
  likesCount: number;
  hasLiked: boolean;
  commentsCount: number;
  comments?: CommunityComment[];
  createdAt: string;
  updatedAt: string;
}

export interface ConversationItem {
  _id: string;
  contextType: 'lost-found' | 'academic-request' | 'community-post' | 'direct';
  contextId: string | null;
  contextTitle: string;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
  myRole: {
    isAnonymous: boolean;
    alias: string;
  };
  peer: {
    _id: string | null;
    name: string;
    avatarUrl: string | null;
    university: string | null;
    department: string | null;
    isAnonymous: boolean;
  } | null;
}

export interface ChatMessage {
  _id: string;
  conversation: string;
  senderIsAnonymous: boolean;
  senderAlias: string;
  isMine: boolean;
  body: string;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}
