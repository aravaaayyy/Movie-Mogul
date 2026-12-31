export type Genre =
  | 'Action'
  | 'Comedy'
  | 'Drama'
  | 'Horror'
  | 'Romance'
  | 'Thriller'
  | 'Science Fiction'
  | 'Fantasy'
  | 'Historical'
  | 'Crime'
  | 'Family';

export type SeriesFormat =
  | 'Web Series'
  | 'Television Show'
  | 'Drama Series'
  | 'Comedy Show'
  | 'Reality Show'
  | 'Documentary Series'
  | 'Animated Series';

export type TalentRole =
  | 'Actor'
  | 'Director'
  | 'Writer'
  | 'Composer'
  | 'Cinematographer';

export type DistributionStrategy =
  | 'Theatrical + OTT'
  | 'Theatrical Exclusive'
  | 'Direct to OTT'
  | 'Festival First';

export type CommercialVerdict =
  | 'Blockbuster'
  | 'Hit'
  | 'Average'
  | 'Underperformer'
  | 'Disaster';

export type ProjectStage =
  | 'Pre-Production'
  | 'Shooting'
  | 'Post-Production'
  | 'Marketing'
  | 'Ready for Release'
  | 'Released';

export type AcquisitionType =
  | 'Full Acquisition'
  | 'Majority Stake'
  | 'Minority Investment'
  | 'Hostile Takeover'
  | 'Merger'
  | 'Strategic Partnership';

export type ResponseTone =
  | 'Confident'
  | 'Humble'
  | 'Diplomatic'
  | 'Aggressive'
  | 'Funny'
  | 'Evasive'
  | 'Honest';

export type SocialNetwork =
  | 'InstaWorld'
  | 'Chirper'
  | 'ReelRush'
  | 'TubeStar'
  | 'FanSpace';

export type NavSection =
  | 'home'
  | 'productions'
  | 'people'
  | 'studio'
  | 'streaming'
  | 'social'
  | 'press'
  | 'awards'
  | 'lifestyle'
  | 'finance';

export interface ScriptCard {
  id: string;
  title: string;
  genre: Genre;
  logline: string;
  writerId: string;
  language: string;
  runtime: number;
  targetAudience: 'General' | 'Youth' | 'Adult' | 'Family' | 'Prestige';
  storyQuality: number;
  originality: number;
  commercialAppeal: number;
  emotionalDepth: number;
  audienceSuitability: number;
  productionDifficulty: number;
  cost: number;
  suggestedBudget: number;
  franchiseId?: string;
  entryType?: 'Original' | 'Sequel' | 'Prequel' | 'Spin-Off' | 'Reboot' | 'Finale';
  medium?: 'Movie' | 'Series';
  aiGenerated?: boolean;
}

export interface ProjectCollaboration {
  partnerId: string;
  partnerName: string;
  partnerKind: 'Rival Studio' | 'Creator' | 'Influencer';
  costSharePct: number; // % of upfront production+marketing budget funded by partner
  revenueSharePct: number; // % of producer/platform revenue shared with partner
  qualityBonus: number;
  hypeBonus: number;
}

export interface Person {
  id: string;
  name: string;
  role: TalentRole;
  gender: 'F' | 'M' | 'NB';
  age: number;
  ability: number; // 1-100
  popularity: number; // 1-100
  followers: number;
  reliability: number; // 1-100
  ego: number; // 1-100
  reputation: number; // 1-100
  personality: 'Warm' | 'Perfectionist' | 'Method' | 'Charismatic' | 'Pragmatic' | 'Volatile';
  salary: number; // INR per project
  relationship: number; // -100 to 100 with player
  availability: 'Available' | 'Busy' | 'Retired';
  exclusiveContract?: {
    monthsRemaining: number;
    monthlyRetainer: number;
    bonusClause: number;
  };
  agencyName: string;
  careerFilmIds: string[];
  awardWins: number;
  rivalIds: string[];
  friendIds: string[];
  portraitSeed: number;
  bio: string;
  trendDirection: 'rising' | 'steady' | 'declining' | 'comeback';
  isInfluencer?: boolean;
  influencerPlatform?: SocialNetwork;
  actingTrained?: boolean;
  scoutFee?: number;
  niche?: 'Comedy Skits' | 'Travel Vlogs' | 'Dance & Music' | 'Tech & Sci-Fi' | 'Fashion & Drama' | 'Action Stunts';
  talentTier?: 'Prodigy' | 'Average' | 'Weak';
  debutYear?: number;
}

export interface ProductionDecision {
  id: string;
  prompt: string;
  options: Array<{
    id: string;
    label: string;
    description: string;
    cost: number;
    qualityDelta: number;
    buzzDelta: number;
    riskNote: string;
  }>;
  resolved?: boolean;
}

export interface MovieReport {
  openingDay: number;
  openingWeekend: number;
  domesticBoxOffice: number;
  internationalBoxOffice: number;
  worldwideBoxOffice: number;
  audienceRating: number; // 1-10
  criticsRating: number; // 1-100
  productionExpenses: number;
  marketingExpenses: number;
  distributorShare: number;
  producerRevenue: number;
  partnerSharePaid?: number;
  ottLicensingRevenue: number;
  taxPaid: number;
  netProfit: number;
  verdict: CommercialVerdict;
  buzzSummary: string;
  awardsNominated: string[];
  aiReview?: {
    headline: string;
    criticQuote: string;
    audienceQuote: string;
  };
}

export interface OttDeal {
  id: string;
  platformId: string;
  platformName: string;
  licenseFee: number;
  exclusivityMonths: number;
  territory: 'Worldwide' | 'Domestic' | 'International';
  exclusive: boolean;
  revenueSharePct: number;
  releaseWindow: 'Immediate' | '4 Weeks' | '8 Weeks' | '12 Weeks';
  accepted?: boolean;
}

export interface Movie {
  id: string;
  title: string;
  genre: Genre;
  logline: string;
  language: string;
  runtime: number;
  targetAudience: 'General' | 'Youth' | 'Adult' | 'Family' | 'Prestige';
  scriptId: string;
  writerId: string;
  directorId: string;
  leadActorIds: string[];
  supportingActorIds: string[];
  cinematographerId: string;
  composerId: string;
  scriptQuality: number;
  originality: number;
  commercialAppeal: number;
  emotionalDepth: number;
  productionDifficulty: number;
  productionBudget: number;
  marketingBudget: number;
  castCost: number;
  totalWeeks: number;
  weeksElapsed: number;
  stage: ProjectStage;
  distribution: DistributionStrategy;
  hype: number; // 0-100
  productionBoost: number; // accumulated from decisions + upgrades
  posterArt: 'action' | 'drama' | 'scifi' | 'classic';
  pendingDecision?: ProductionDecision;
  releaseWeek?: number;
  releaseYear?: number;
  report?: MovieReport;
  ottOffers?: OttDeal[];
  selectedOttDeal?: OttDeal;
  franchiseId?: string;
  entryType: 'Original' | 'Sequel' | 'Prequel' | 'Spin-Off' | 'Reboot' | 'Finale';
  collaboration?: ProjectCollaboration;
  ownedByPlayer: boolean;
  studioName: string;
  ottSold: boolean;
}

export interface Episode {
  number: number;
  title: string;
  season: number;
  rating: number; // 1-10
  viewership: number; // millions
  retentionPct: number; // 0-100
  criticalScore: number; // 1-100
  socialReaction: string;
  cliffhanger: boolean;
  guestStarName?: string;
}

export interface SeriesReport {
  peakViewership: number; // millions
  avgViewership: number; // millions
  totalViews: number; // millions
  avgRetention: number; // %
  audienceRating: number; // 1-10
  criticsRating: number; // 1-100
  productionExpenses: number;
  marketingExpenses: number;
  platformRevenue: number;
  partnerSharePaid?: number;
  ottLicensingRevenue: number;
  taxPaid: number;
  netProfit: number;
  verdict: CommercialVerdict;
  buzzSummary: string;
  awardsNominated: string[];
  aiReview?: {
    headline: string;
    criticQuote: string;
    audienceQuote: string;
  };
}

export interface Series {
  id: string;
  title: string;
  format: SeriesFormat;
  genre: Genre;
  logline: string;
  showrunnerId: string;
  directorId: string;
  castIds: string[];
  platformId: string;
  platformName: string;
  releaseStrategy: 'Weekly' | 'Binge Drop' | 'Split Season';
  episodeRuntime: number;
  episodesPerSeason: number;
  budgetPerEpisode: number;
  currentSeason: number;
  status: 'Airing' | 'On Break' | 'Renewed' | 'Cancelled' | 'Ended';
  episodes: Episode[];
  totalRevenue: number;
  totalCost: number;
  hype: number;
  avgRating: number;
  createdWeek: number;
  franchiseId?: string;
  hasCliffhangerFinale: boolean;
  spinOffCount: number;
  // Movie-parity fields (optional for backward compatibility with older saves)
  scriptId?: string;
  writerId?: string;
  language?: string;
  targetAudience?: 'General' | 'Youth' | 'Adult' | 'Family' | 'Prestige';
  leadActorIds?: string[];
  supportingActorIds?: string[];
  cinematographerId?: string;
  composerId?: string;
  scriptQuality?: number;
  originality?: number;
  commercialAppeal?: number;
  emotionalDepth?: number;
  productionDifficulty?: number;
  marketingBudget?: number;
  castCost?: number;
  totalWeeks?: number;
  weeksElapsed?: number;
  stage?: ProjectStage;
  productionBoost?: number;
  posterArt?: 'action' | 'drama' | 'scifi' | 'classic';
  pendingDecision?: ProductionDecision;
  releaseWeek?: number;
  releaseYear?: number;
  report?: SeriesReport;
  ottOffers?: OttDeal[];
  selectedOttDeal?: OttDeal;
  ottSold?: boolean;
  entryType?: 'Original' | 'Sequel' | 'Prequel' | 'Spin-Off' | 'Reboot' | 'Finale';
  collaboration?: ProjectCollaboration;
  ownedByPlayer?: boolean;
  studioName?: string;
}

export interface Franchise {
  id: string;
  name: string;
  genre: Genre;
  movieIds: string[];
  seriesIds: string[];
  audienceLoyalty: number; // 0-100
  fatigue: number; // 0-100
  cumulativeGross: number;
  ipValue: number;
  concluded?: boolean;
  finaleProjectId?: string;
}

export interface PlatformOwner {
  name: string;
  personality: 'Visionary' | 'Shark' | 'Cautious' | 'Sentimental' | 'Opportunist';
  willingnessToSell: number; // 0-100
  attachment: number; // 0-100
  negotiatingStyle: 'Firm' | 'Flexible' | 'Aggressive' | 'Patient';
  minMultiple: number; // multiplier over fair equity value
  preferredStructure: 'Cash' | 'Mixed' | 'Earnout';
}

export interface StreamingPlatform {
  id: string;
  name: string;
  tagline: string;
  tier: 'Dominant' | 'Major' | 'Challenger' | 'Niche';
  subscribers: number; // in millions
  monthlyPrice: number; // INR
  churnRate: number; // % monthly (e.g. 3.2)
  annualRevenue: number; // INR
  operatingExpenses: number; // INR
  annualProfit: number; // INR
  cashReserves: number; // INR
  debt: number; // INR
  contentLibraryValue: number; // INR
  exclusiveIpCount: number;
  brandReputation: number; // 1-100
  internationalPresence: number; // 1-100
  growthRate: number; // annual % e.g. 8.5
  enterpriseValue: number; // INR
  equityValue: number; // INR
  marketShare: number; // %
  playerStakePct: number; // 0-100
  ownedByPlayer: boolean;
  status: 'Thriving' | 'Stable' | 'Struggling' | 'Merged' | 'Collapsed';
  originalsBudget: number; // INR annual
  owner: PlatformOwner;
  ceoName: string;
  acquiredHistory: string[];
  accentColor: string;
  launchedYear?: number;
  exitedYear?: number;
}

export interface AcquisitionNegotiation {
  id: string;
  platformId: string;
  dealType: AcquisitionType;
  targetStakePct: number;
  offerEquityPrice: number; // INR total implied for stake
  cashPct: number;
  sharesPct: number;
  installmentMonths: number;
  earnoutPct: number;
  ownerCounterOffer: number | null;
  round: number;
  maxRounds: number;
  dueDiligenceDone: boolean;
  shareholderApproval: 'Pending' | 'Approved' | 'Rejected';
  regulatoryApproval: 'Pending' | 'Approved' | 'Blocked';
  status: 'Open' | 'Countered' | 'Accepted' | 'Rejected' | 'WalkedAway';
  ownerMessage: string;
}

export interface SocialPost {
  id: string;
  network: SocialNetwork;
  authorName: string;
  authorHandle: string;
  isPlayer: boolean;
  content: string;
  category: 'Announcement' | 'Trailer' | 'Behind the Scenes' | 'Controversy' | 'Promo' | 'Rumor' | 'Fan Buzz' | 'Award';
  likes: number;
  comments: number;
  shares: number;
  sentiment: 'Positive' | 'Neutral' | 'Negative';
  viral: boolean;
  weekLabel: string;
  movieId?: string;
  seriesId?: string;
  aiGenerated?: boolean;
}

export interface PressQuestion {
  id: string;
  journalistName: string;
  outlet: string;
  personality: 'Sharp' | 'Friendly' | 'Sensationalist' | 'Analytical' | 'Veteran';
  question: string;
  followUp?: boolean;
  answered?: boolean;
  selectedTone?: ResponseTone;
  reaction?: string;
  headline?: string;
}

export interface PressConference {
  id: string;
  topic: 'Movie Announcement' | 'Trailer Launch' | 'Box Office Celebration' | 'Series Launch' | 'Award Nomination' | 'Controversy Response' | 'Studio Acquisition' | 'General Press';
  subjectTitle: string;
  movieId?: string;
  seriesId?: string;
  questions: PressQuestion[];
  currentIndex: number;
  reputationDelta: number;
  sentimentDelta: number;
  hypeDelta: number;
  completed: boolean;
  headlineResult?: string;
  aiMode?: boolean;
}

export interface NewsItem {
  id: string;
  week: number;
  year: number;
  category: 'Box Office' | 'Streaming' | 'Celebrity' | 'Awards' | 'Business' | 'Controversy' | 'Trend';
  headline: string;
  summary: string;
  impactNote?: string;
  aiGenerated?: boolean;
}

export interface AwardNomination {
  category: string;
  nomineeName: string;
  projectTitle?: string;
  isPlayer: boolean;
  won: boolean;
}

export interface AwardCeremony {
  year: number;
  ceremonyName: string;
  nominations: AwardNomination[];
  playerWins: number;
  completed: boolean;
}

export interface StudioUpgrade {
  id: string;
  name: string;
  category: 'Facility' | 'Department' | 'Tech' | 'Distribution';
  description: string;
  cost: number;
  monthlyUpkeep: number;
  qualityBonus: number;
  marketingBonus: number;
  slotBonus: number;
  level: number;
  maxLevel: number;
}

export interface RivalStudio {
  id: string;
  name: string;
  valuation: number;
  annualRevenue: number;
  reputation: number;
  filmsReleased: number;
  specialty: Genre;
  ownedByPlayer: boolean;
  acquisitionPrice: number;
  type: 'Production House' | 'Talent Agency' | 'Distribution Company' | 'Animation Studio' | 'TV Network';
}

export interface LifestyleAsset {
  id: string;
  name: string;
  category: 'Home' | 'Car' | 'Jet' | 'Luxury';
  cost: number;
  monthlyUpkeep: number;
  fameBonus: number;
  networkingBonus: number;
  owned: boolean;
  description: string;
}

export interface PersonalRelationship {
  id: string;
  name: string;
  kind: 'Family' | 'Romantic' | 'Friend' | 'Business Partner';
  closeness: number; // 0-100
  status: string;
  perk: string;
  isSpouse?: boolean;
}

export interface FinancialRecord {
  week: number;
  year: number;
  studioCash: number;
  personalCash: number;
  debt: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  label: string;
}

export interface PlayerProfile {
  name: string;
  age: number;
  background: 'Indie Auteur' | 'Screenwriter' | 'Film Student' | 'Assistant Director';
  personalCash: number;
  fame: number; // 1-100
  reputation: number; // 1-100
  creativity: number; // 1-100
  leadership: number; // 1-100
  negotiation: number; // 1-100
  networking: number; // 1-100
  businessIntelligence: number; // 1-100
  socialFollowers: number;
  engagementRate: number;
  verified: boolean;
  publicSentiment: number; // 0-100
  married: boolean;
  spouseName?: string;
  children: Array<{ name: string; age: number; interest: string }>;
  generation: number;
  legacyBonus: number;
  awardsWon: number;
}

export interface StudioState {
  name: string;
  tagline: string;
  cash: number;
  debt: number;
  interestRateAnnual: number;
  valuation: number;
  staffCount: number;
  maxConcurrentProjects: number;
  reputation: number;
  taxesPaidTotal: number;
  lifetimeRevenue: number;
  lifetimeProfit: number;
  upgrades: StudioUpgrade[];
  monthlyOverhead: number;
  foundedYear: number;
}

export interface GenreTrend {
  genre: Genre;
  demand: number; // 0.65 - 1.45
}

export interface HistoryRecord {
  id: string;
  year: number;
  week: number;
  type: 'Movie' | 'Series' | 'Award' | 'Acquisition' | 'Milestone' | 'Legacy';
  title: string;
  summary: string;
  value?: number;
}

export interface GameNotification {
  id: string;
  title: string;
  message: string;
  tone: 'gold' | 'green' | 'red' | 'neutral';
  weekLabel: string;
  read: boolean;
}

export interface GameState {
  version: number;
  started: boolean;
  week: number; // 1-52
  year: number; // starts 2026
  totalWeeksPlayed: number;
  taxRatePct: number;
  player: PlayerProfile;
  studio: StudioState;
  people: Person[];
  influencerPool?: Person[];
  scripts: ScriptCard[];
  movies: Movie[];
  series: Series[];
  franchises: Franchise[];
  platforms: StreamingPlatform[];
  rivals: RivalStudio[];
  socialPosts: SocialPost[];
  news: NewsItem[];
  awardsHistory: AwardCeremony[];
  assets: LifestyleAsset[];
  relationships: PersonalRelationship[];
  ledger: FinancialRecord[];
  history: HistoryRecord[];
  genreTrends: GenreTrend[];
  notifications: GameNotification[];
  activePressConference: PressConference | null;
  activeNegotiation: AcquisitionNegotiation | null;
  awardCampaignBoost: number;
  difficultyNote: string;
  lastSavedAt?: string;
  nextOttShakeupYear?: number;
  nextTalentShakeupYear?: number;
}
