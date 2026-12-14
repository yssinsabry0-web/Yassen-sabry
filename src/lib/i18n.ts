import type { CategoryKey, Locale } from '../types.ts';

export interface Dictionary {
  brand: string;
  navFeed: string;
  navAdvertise: string;
  navAdmin: string;
  askQuestion: string;
  langToggleLabel: string;
  langToggleAria: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  searchAria: string;
  allCategories: string;
  allNeighborhoods: string;
  neighborhoodFilterAria: string;
  categories: Record<CategoryKey, string>;
  sortRecent: string;
  sortHelpful: string;
  sortUnanswered: string;
  pinnedLabel: string;
  verifiedNeighbor: string;
  residentLabel: (years: number) => string;
  answersCount: (count: number) => string;
  helpfulLabel: string;
  helpfulVoted: string;
  writeAnswer: string;
  hideAnswers: string;
  showAnswers: string;
  postAnswer: string;
  answerPlaceholder: string;
  noAnswersYet: string;
  noResultsTitle: string;
  noResultsBody: string;
  resetFilters: string;
  featuredBusinessLabel: string;
  featuredBusinessCta: string;
  advertiseLinkText: string;
  communityLedgerTitle: string;
  statQuestions: string;
  statAnswers: string;
  statVerified: string;
  neighborIdentityTitle: string;
  neighborIdentityBody: string;
  signInGoogle: string;
  signOut: string;
  signedInAs: string;
  modalAskTitle: string;
  modalAskSubtitle: string;
  fieldQuestionTitle: string;
  fieldQuestionTitlePlaceholder: string;
  fieldQuestionBody: string;
  fieldQuestionBodyPlaceholder: string;
  fieldCategory: string;
  fieldYourName: string;
  fieldYourNamePlaceholder: string;
  fieldNeighborhood: string;
  fieldResidentYears: string;
  submitQuestion: string;
  submitting: string;
  cancel: string;
  close: string;
  promoteEyebrow: string;
  promoteTitle: string;
  promoteSubtitle: string;
  promoteHowTitle: string;
  promoteSteps: { title: string; detail: string }[];
  promoteFormTitle: string;
  promoteFormNote: string;
  fieldBusinessName: string;
  fieldContactName: string;
  fieldEmail: string;
  fieldPhone: string;
  fieldWebsite: string;
  fieldPitch: string;
  submitInquiry: string;
  inquirySuccessTitle: string;
  inquirySuccessBody: string;
  inquirySubmitAnother: string;
  backToFeed: string;
  adminTitle: string;
  adminSubtitle: string;
  adminLoginTitle: string;
  adminSetupTitle: string;
  adminSetupBody: string;
  adminLoginBody: string;
  adminPassphraseLabel: string;
  adminPassphraseConfirmLabel: string;
  adminSignInBtn: string;
  adminClaimBtn: string;
  adminOrGoogle: string;
  adminSignOutBtn: string;
  adminTabQuestions: string;
  adminTabNeighbors: string;
  adminTabSponsors: string;
  adminTabInquiries: string;
  pinAction: string;
  unpinAction: string;
  deleteAction: string;
  verifyAction: string;
  unverifyAction: string;
  activateAction: string;
  pauseAction: string;
  addSponsorTitle: string;
  addSponsorBtn: string;
  fieldTagline: string;
  fieldDescription: string;
  fieldOffer: string;
  approveToSponsor: string;
  markContacted: string;
  archiveAction: string;
  statusPending: string;
  statusContacted: string;
  statusApproved: string;
  statusArchived: string;
  loadingFeed: string;
  errorGeneric: string;
  retry: string;
  footerCopy: string;
  justNow: string;
  minutesAgo: (m: number) => string;
  hoursAgo: (h: number) => string;
  daysAgo: (d: number) => string;
}

const en: Dictionary = {
  brand: 'NeighborKnow',
  navFeed: 'Feed',
  navAdvertise: 'Advertise',
  navAdmin: 'Admin',
  askQuestion: 'Ask a Question',
  langToggleLabel: 'العربية',
  langToggleAria: 'Switch language to Arabic',
  heroEyebrow: 'Neighborhood Q&A',
  heroTitle: 'Trusted answers from the people on your street.',
  heroSubtitle:
    'Ask who to hire, whether a local spot is worth the trip, and learn from Verified Neighbors who have lived here for years.',
  searchPlaceholder: 'Search plumbers, dentists, cafés, schools...',
  searchAria: 'Search neighborhood questions and answers',
  allCategories: 'All Topics',
  allNeighborhoods: 'All Neighborhoods',
  neighborhoodFilterAria: 'Filter by neighborhood',
  categories: {
    'home-trades': 'Home & Trades',
    'food-dining': 'Food & Dining',
    'schools-family': 'Schools & Family',
    'health-wellness': 'Health & Wellness',
    'local-services': 'Local Services',
    neighborhood: 'Neighborhood',
  },
  sortRecent: 'Recent',
  sortHelpful: 'Most Helpful',
  sortUnanswered: 'Unanswered',
  pinnedLabel: 'Pinned',
  verifiedNeighbor: 'Verified Neighbor',
  residentLabel: (years) =>
    years === 0 ? 'New resident' : years === 1 ? 'Resident 1 yr' : `Resident ${years} yrs`,
  answersCount: (count) => (count === 1 ? '1 answer' : `${count} answers`),
  helpfulLabel: 'Helpful',
  helpfulVoted: 'Marked helpful',
  writeAnswer: 'Add your recommendation',
  hideAnswers: 'Collapse thread',
  showAnswers: 'Read answers',
  postAnswer: 'Post Answer',
  answerPlaceholder: 'Share who you worked with, what they charged, or what you would tell a friend...',
  noAnswersYet: 'No neighbor answers yet — share your experience if you know a good recommendation.',
  noResultsTitle: 'No matching neighborhood questions',
  noResultsBody: 'Try a broader search term, switch topics, or ask the neighborhood directly.',
  resetFilters: 'Reset filters',
  featuredBusinessLabel: 'Featured Local Business',
  featuredBusinessCta: 'Visit website',
  advertiseLinkText: 'Feature your local business',
  communityLedgerTitle: 'Neighborhood Ledger',
  statQuestions: 'Questions',
  statAnswers: 'Answers',
  statVerified: 'Verified',
  neighborIdentityTitle: 'Your Neighbor Profile',
  neighborIdentityBody:
    'Post freely with your name and tenure, or sign in with Google to keep your profile synced across devices.',
  signInGoogle: 'Sign in with Google',
  signOut: 'Sign out',
  signedInAs: 'Signed in as',
  modalAskTitle: 'Ask the Neighborhood',
  modalAskSubtitle: 'Be specific about your area, timing, or budget so neighbors can give practical advice.',
  fieldQuestionTitle: 'Your question',
  fieldQuestionTitlePlaceholder: 'e.g., Reliable licensed electrician for an older bungalow?',
  fieldQuestionBody: 'Details & context',
  fieldQuestionBodyPlaceholder:
    'Share what you need done, your cross-streets or building type, and anything else helpful...',
  fieldCategory: 'Topic',
  fieldYourName: 'Your name',
  fieldYourNamePlaceholder: 'e.g., Samira H.',
  fieldNeighborhood: 'Neighborhood',
  fieldResidentYears: 'Years living here',
  submitQuestion: 'Publish Question',
  submitting: 'Saving...',
  cancel: 'Cancel',
  close: 'Close',
  promoteEyebrow: 'Local Sponsorships',
  promoteTitle: 'Put your local business in front of neighbors actively asking who to hire.',
  promoteSubtitle:
    'One Featured Local Business slot appears beside the feed — clearly labeled, never disguised as a review, and curated by hand.',
  promoteHowTitle: 'How sponsorships work',
  promoteSteps: [
    {
      title: '01. Submit your inquiry',
      detail: 'Tell us what you do, which neighborhoods you serve, and any neighbor-only offer you would like to include.',
    },
    {
      title: '02. Personal review & invoice',
      detail: 'We verify that you are a real local business and follow up directly by email to confirm dates and manual invoicing.',
    },
    {
      title: '03. Featured beside local questions',
      detail: 'Your business goes live in the Featured Local Business card across the neighborhood feed with direct contact details.',
    },
  ],
  promoteFormTitle: 'Request a Featured Slot',
  promoteFormNote: 'No upfront payment required. We review requests manually and reply within two business days.',
  fieldBusinessName: 'Business name',
  fieldContactName: 'Your name',
  fieldEmail: 'Email address',
  fieldPhone: 'Phone number (optional)',
  fieldWebsite: 'Website URL (optional)',
  fieldPitch: 'Tell neighbors what you offer',
  submitInquiry: 'Send Sponsorship Request',
  inquirySuccessTitle: 'Request received',
  inquirySuccessBody:
    'Thank you — your sponsorship inquiry is saved in our moderation queue. We will follow up directly by email to coordinate next steps.',
  inquirySubmitAnother: 'Submit another inquiry',
  backToFeed: 'Back to feed',
  adminTitle: 'Moderation & Sponsorship Console',
  adminSubtitle: 'Pin essential threads, approve Verified Neighbor badges, and curate Featured Local Businesses.',
  adminLoginTitle: 'Admin Sign In',
  adminSetupTitle: 'Claim Admin Passphrase',
  adminSetupBody:
    'No ADMIN_PASSWORD environment variable is set yet. Choose an admin passphrase to lock this moderation console.',
  adminLoginBody: 'Enter the shared admin passphrase or sign in with an authorized Google admin account.',
  adminPassphraseLabel: 'Admin passphrase',
  adminPassphraseConfirmLabel: 'Confirm passphrase',
  adminSignInBtn: 'Unlock Admin Panel',
  adminClaimBtn: 'Set Passphrase & Enter',
  adminOrGoogle: 'Or sign in with authorized Google account',
  adminSignOutBtn: 'Sign Out',
  adminTabQuestions: 'Questions & Answers',
  adminTabNeighbors: 'Neighbors',
  adminTabSponsors: 'Active Sponsors',
  adminTabInquiries: 'Sponsor Inquiries',
  pinAction: 'Pin',
  unpinAction: 'Unpin',
  deleteAction: 'Delete',
  verifyAction: 'Verify Neighbor',
  unverifyAction: 'Remove Badge',
  activateAction: 'Activate',
  pauseAction: 'Pause',
  addSponsorTitle: 'Add Featured Local Business',
  addSponsorBtn: 'Publish Sponsor',
  fieldTagline: 'Short tagline',
  fieldDescription: 'Description',
  fieldOffer: 'Neighbor offer (optional)',
  approveToSponsor: 'Approve & Feature',
  markContacted: 'Mark Contacted',
  archiveAction: 'Archive',
  statusPending: 'Pending',
  statusContacted: 'Contacted',
  statusApproved: 'Approved',
  statusArchived: 'Archived',
  loadingFeed: 'Loading neighborhood questions...',
  errorGeneric: 'Something went wrong while contacting the server.',
  retry: 'Try again',
  footerCopy: 'NeighborKnow — Independent local Q&A curated by neighbors.',
  justNow: 'Just now',
  minutesAgo: (m) => `${m}m ago`,
  hoursAgo: (h) => `${h}h ago`,
  daysAgo: (d) => `${d}d ago`,
};

const ar: Dictionary = {
  brand: 'NeighborKnow',
  navFeed: 'الأسئلة',
  navAdvertise: 'أعلن معنا',
  navAdmin: 'الإدارة',
  askQuestion: 'اطرح سؤالاً',
  langToggleLabel: 'English',
  langToggleAria: 'التبديل إلى اللغة الإنجليزية',
  heroEyebrow: 'أسئلة وأجوبة الحي',
  heroTitle: 'توصيات موثوقة من جيرانك في نفس الشارع.',
  heroSubtitle:
    'اسأل عن أفضل الفنيين والمطاعم والخدمات المحلية، واستفد من تجارب الجيران الموثقين المقيمين في الحي منذ سنوات.',
  searchPlaceholder: 'ابحث عن سباك، طبيب أسنان، مقهى، مدرسة...',
  searchAria: 'ابحث في أسئلة وأجوبة الحي',
  allCategories: 'كل المواضيع',
  allNeighborhoods: 'كل الأحياء',
  neighborhoodFilterAria: 'تصفية حسب الحي',
  categories: {
    'home-trades': 'المنزل والصيانة',
    'food-dining': 'المطاعم والمقاهي',
    'schools-family': 'المدارس والعائلة',
    'health-wellness': 'الصحة والعافية',
    'local-services': 'خدمات محلية',
    neighborhood: 'شؤون الحي',
  },
  sortRecent: 'الأحدث',
  sortHelpful: 'الأكثر فائدة',
  sortUnanswered: 'بلا إجابات',
  pinnedLabel: 'مثبّت',
  verifiedNeighbor: 'جار موثّق',
  residentLabel: (years) =>
    years === 0 ? 'ساكن جديد' : years === 1 ? 'مقيم منذ سنة' : `مقيم منذ ${years} سنوات`,
  answersCount: (count) =>
    count === 0 ? 'لا إجابات' : count === 1 ? 'إجابة واحدة' : `${count} إجابات`,
  helpfulLabel: 'مفيد',
  helpfulVoted: 'تم التقييم كمفيد',
  writeAnswer: 'أضف توصيتك',
  hideAnswers: 'إخفاء الإجابات',
  showAnswers: 'عرض الإجابات',
  postAnswer: 'نشر الإجابة',
  answerPlaceholder: 'شارك تجربتك: مع من تعاملت، كيف كانت الجودة، أو نصيحة لجيرانك...',
  noAnswersYet: 'لا توجد إجابات بعد — كن أول من يساعد جيرانك بتوصية مجرّبة.',
  noResultsTitle: 'لا توجد أسئلة مطابقة لبحثك',
  noResultsBody: 'جرّب كلمات بحث أعمّ، أو غيّر القسم، أو اطرح سؤالك مباشرة على جيرانك.',
  resetFilters: 'إعادة ضبط الفلاتر',
  featuredBusinessLabel: 'نشاط محلي مميز',
  featuredBusinessCta: 'زيارة الموقع',
  advertiseLinkText: 'أبرز نشاطك المحلي هنا',
  communityLedgerTitle: 'سجل الحي',
  statQuestions: 'سؤال',
  statAnswers: 'إجابة',
  statVerified: 'موثّقون',
  neighborIdentityTitle: 'ملف الجار',
  neighborIdentityBody:
    'شارك باسمك ومدة إقامتك بحرية، أو سجّل بحساب Google لحفظ ملفك عبر أجهزتك.',
  signInGoogle: 'تسجيل الدخول عبر Google',
  signOut: 'تسجيل الخروج',
  signedInAs: 'مسجّل باسم',
  modalAskTitle: 'اسأل جيرانك',
  modalAskSubtitle: 'اذكر تفاصيل مثل المنطقة أو نوع العمل المطلوب لتحصل على توصيات أدق.',
  fieldQuestionTitle: 'سؤالك',
  fieldQuestionTitlePlaceholder: 'مثال: هل يعرف أحد كهربائياً معتمداً وموثوقاً للمنازل القديمة؟',
  fieldQuestionBody: 'التفاصيل والسياق',
  fieldQuestionBodyPlaceholder: 'اشرح ما تحتاجه والوقت المناسب أو أي تفاصيل إضافية مفيدة...',
  fieldCategory: 'القسم',
  fieldYourName: 'اسمك',
  fieldYourNamePlaceholder: 'مثال: سميرة ح.',
  fieldNeighborhood: 'الحي',
  fieldResidentYears: 'سنوات الإقامة هنا',
  submitQuestion: 'نشر السؤال',
  submitting: 'جارٍ الحفظ...',
  cancel: 'إلغاء',
  close: 'إغلاق',
  promoteEyebrow: 'الرعاية المحلية',
  promoteTitle: 'اعرض نشاطك المحلي أمام جيران يبحثون فعلياً عمّن يتعاملون معه.',
  promoteSubtitle:
    'بطاقة «نشاط محلي مميز» تظهر بوضوح بجانب الأسئلة — شفافة بالكامل وتُراجع يدوياً لدعم الأعمال المحلية الجادة.',
  promoteHowTitle: 'كيف تعمل الرعاية',
  promoteSteps: [
    {
      title: '01. أرسل طلبك',
      detail: 'أخبرنا عن نشاطك والأحياء التي تخدمها وأي عرض خاص تود تقديمه للجيران.',
    },
    {
      title: '02. مراجعة وتواصل مباشر',
      detail: 'نتحقق من النشاط المحلي ونتواصل معك مباشرة عبر البريد لتأكيد الفترة وإرسال الفاتورة يدوياً.',
    },
    {
      title: '03. ظهور بارز في الحي',
      detail: 'يظهر نشاطك في بطاقة النشاط المحلي المميز مع وسائل التواصل المباشرة.',
    },
  ],
  promoteFormTitle: 'اطلب مساحة النشاط المميز',
  promoteFormNote: 'لا يُطلب دفع مسبق الآن. نراجع الطلبات يدوياً ونرد خلال يومي عمل.',
  fieldBusinessName: 'اسم النشاط التجاري',
  fieldContactName: 'اسم المسؤول',
  fieldEmail: 'البريد الإلكتروني',
  fieldPhone: 'رقم الهاتف (اختياري)',
  fieldWebsite: 'رابط الموقع (اختياري)',
  fieldPitch: 'حدث الجيران عما يميز خدماتك',
  submitInquiry: 'إرسال طلب الرعاية',
  inquirySuccessTitle: 'تم استلام طلبك بنجاح',
  inquirySuccessBody:
    'شكراً لك — تم حفظ طلب الرعاية في لوحة المراجعة وسنتواصل معك مباشرة عبر البريد الإلكتروني.',
  inquirySubmitAnother: 'إرسال طلب آخر',
  backToFeed: 'العودة إلى الأسئلة',
  adminTitle: 'لوحة الإشراف والرعاية',
  adminSubtitle: 'تثبيت الأسئلة المهمة، اعتماد شارات الجار الموثّق، وإدارة الأنشطة المحلية المميزة.',
  adminLoginTitle: 'دخول المشرف',
  adminSetupTitle: 'إعداد كلمة مرور الإدارة',
  adminSetupBody:
    'لم يتم تعيين متغير ADMIN_PASSWORD بعد. اختر كلمة مرور للإدارة لحماية لوحة الإشراف.',
  adminLoginBody: 'أدخل كلمة مرور الإدارة أو سجّل الدخول بحساب Google المصرّح له.',
  adminPassphraseLabel: 'كلمة مرور الإدارة',
  adminPassphraseConfirmLabel: 'تأكيد كلمة المرور',
  adminSignInBtn: 'دخول لوحة الإدارة',
  adminClaimBtn: 'تعيين كلمة المرور والدخول',
  adminOrGoogle: 'أو الدخول بحساب Google المصرّح له',
  adminSignOutBtn: 'تسجيل الخروج',
  adminTabQuestions: 'الأسئلة والإجابات',
  adminTabNeighbors: 'الجيران',
  adminTabSponsors: 'الرعاة النشطون',
  adminTabInquiries: 'طلبات الرعاية',
  pinAction: 'تثبيت',
  unpinAction: 'إلغاء التثبيت',
  deleteAction: 'حذف',
  verifyAction: 'توثيق الجار',
  unverifyAction: 'إزالة التوثيق',
  activateAction: 'تفعيل',
  pauseAction: 'إيقاف مؤقت',
  addSponsorTitle: 'إضافة نشاط محلي مميز',
  addSponsorBtn: 'نشر الراعي',
  fieldTagline: 'عنوان مختصر',
  fieldDescription: 'وصف النشاط',
  fieldOffer: 'عرض للجيران (اختياري)',
  approveToSponsor: 'اعتماد ونشر',
  markContacted: 'تم التواصل',
  archiveAction: 'أرشفة',
  statusPending: 'قيد المراجعة',
  statusContacted: 'تم التواصل',
  statusApproved: 'معتمد',
  statusArchived: 'مؤرشف',
  loadingFeed: 'جارٍ تحميل أسئلة الحي...',
  errorGeneric: 'حدث خطأ أثناء الاتصال بالخادم.',
  retry: 'إعادة المحاولة',
  footerCopy: 'NeighborKnow — أسئلة وأجوبة محلية مستقلة برعاية الجيران.',
  justNow: 'الآن',
  minutesAgo: (m) => `منذ ${m} د`,
  hoursAgo: (h) => `منذ ${h} س`,
  daysAgo: (d) => `منذ ${d} ي`,
};

export const dictionaries: Record<Locale, Dictionary> = { en, ar };

export function formatRelativeTime(isoDate: string, dict: Dictionary, nowMs = Date.now()): string {
  const then = new Date(isoDate).getTime();
  if (!Number.isFinite(then)) return dict.justNow;
  const diffMin = Math.max(0, Math.floor((nowMs - then) / 60000));
  if (diffMin < 1) return dict.justNow;
  if (diffMin < 60) return dict.minutesAgo(diffMin);
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return dict.hoursAgo(diffHours);
  const diffDays = Math.floor(diffHours / 24);
  return dict.daysAgo(diffDays);
}
