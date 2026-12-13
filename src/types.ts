export type Locale = 'en' | 'ar';

export type CategoryKey =
  | 'home-trades'
  | 'food-dining'
  | 'schools-family'
  | 'health-wellness'
  | 'local-services'
  | 'neighborhood';

export const CATEGORY_KEYS: CategoryKey[] = [
  'home-trades',
  'food-dining',
  'schools-family',
  'health-wellness',
  'local-services',
  'neighborhood',
];

export const NEIGHBORHOODS = [
  'Maple District',
  'Cedar Park',
  'Riverside Commons',
  'Oakridge Heights',
  'Old Town Square',
  'Harbor View',
] as const;

export interface NeighborSummary {
  id: number;
  clientId: string;
  name: string;
  neighborhood: string;
  residentYears: number;
  isVerified: boolean;
  createdAt: string;
  questionCount?: number;
  answerCount?: number;
  helpfulTotal?: number;
}

export interface AnswerItem {
  id: number;
  questionId: number;
  body: string;
  helpfulCount: number;
  hasVotedHelpful: boolean;
  createdAt: string;
  author: {
    id: number;
    name: string;
    neighborhood: string;
    residentYears: number;
    isVerified: boolean;
  };
}

export interface QuestionItem {
  id: number;
  title: string;
  body: string;
  category: CategoryKey;
  neighborhood: string;
  isPinned: boolean;
  createdAt: string;
  author: {
    id: number;
    name: string;
    neighborhood: string;
    residentYears: number;
    isVerified: boolean;
  };
  answers: AnswerItem[];
}

export interface SponsorItem {
  id: number;
  businessName: string;
  category: CategoryKey;
  tagline: string;
  description: string;
  offerText: string | null;
  websiteUrl: string | null;
  phone: string | null;
  neighborhood: string;
  isActive: boolean;
  createdAt: string;
}

export interface SponsorInquiryItem {
  id: number;
  businessName: string;
  contactName: string;
  email: string;
  phone: string | null;
  category: CategoryKey;
  neighborhood: string;
  websiteUrl: string | null;
  message: string;
  status: 'pending' | 'contacted' | 'approved' | 'archived';
  createdAt: string;
}

export interface AdminStatus {
  authenticated: boolean;
  method: 'cookie' | 'firebase' | null;
  needsSetup: boolean;
  usingEnvPassword: boolean;
  adminEmail?: string | null;
}

export interface CommunityStats {
  totalQuestions: number;
  totalAnswers: number;
  verifiedNeighbors: number;
  activeSponsors: number;
}
