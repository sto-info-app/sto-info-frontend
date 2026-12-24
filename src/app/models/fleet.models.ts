import type { FleetApplicationRoute } from 'src/app/models/fleet-recruitment.models';

/**
 * Which parts of Fleet Community are currently switched on.
 */
export interface FleetFeatureState {
  isEnabled: boolean;
  registrationEnabled: boolean;
  importsEnabled: boolean;
  chatEnabled: boolean;
}

/**
 * The published access and retention figures, as the server states them.
 *
 * Served rather than held in client code so that the numbers a user reads are
 * the ones the server enforces. A client with its own copy would go on saying
 * "the last four hours" after the server stopped meaning it.
 */
export interface FleetPolicy {
  chatMemberHistoryHours: number;
  chatTranscriptHistoryDays: number;
  customChannelLimit: number;
  chatRetentionDays: number;
  importSourceRetentionDays: number;
}

/**
 * What the client needs to render Fleet Community consistently with the server.
 */
export interface FleetConfiguration {
  features: FleetFeatureState;
  policy: FleetPolicy;
}

/**
 * The feature state assumed before the server has answered, or when it cannot.
 *
 * Everything off. A Fleet control that appeared and then vanished would be
 * worse than one that arrives a moment late, and a client that assumed the
 * feature was on would offer a page the server will refuse.
 */
export const FLEET_FEATURES_DISABLED: FleetFeatureState = {
  isEnabled: false,
  registrationEnabled: false,
  importsEnabled: false,
  chatEnabled: false,
};

/**
 * Lifecycle state of a Community, Fleet or Armada record.
 *
 * A closed scope keeps its web address and stays readable; closure stops new
 * activity rather than removing the record, so the Armada links and roster
 * history recorded against it survive.
 */
export enum FleetScopeStatus {
  /** Operating normally. */
  ACTIVE = 'ACTIVE',
  /** Administratively held; readable, but no new activity is accepted. */
  SUSPENDED = 'SUSPENDED',
  /** Closed by its owner. Retained for history and never reopened in place. */
  CLOSED = 'CLOSED',
}

/**
 * How a Fleet or Community accepts new members.
 *
 * The posture only: it decides whether an application may be started, never
 * whether one is approved.
 */
export enum FleetRecruitmentState {
  /** Anyone eligible may join without an application. */
  OPEN = 'OPEN',
  /** Joining requires an application that an Officer or Admin decides. */
  APPLICATION = 'APPLICATION',
  /** Only an invitation from within the scope can start membership. */
  INVITE_ONLY = 'INVITE_ONLY',
  /** Not recruiting. Existing members are unaffected. */
  CLOSED = 'CLOSED',
}

/**
 * How a directory listing is ordered.
 *
 * `FRESHNESS` is accepted by the Fleet listing alone. Nothing observes a
 * Community or an Armada, so neither has a roster import to be fresh, and the
 * server answers `400` rather than quietly ordering by something else.
 */
export enum FleetDirectorySort {
  /** Exact game name, A–Z, so records answering to one name sit together. */
  NAME = 'NAME',
  /** Most recently registered first. */
  NEWEST = 'NEWEST',
  /** Newest effective roster import first, records with none last. */
  FRESHNESS = 'FRESHNESS',
}

/**
 * Which lifecycle states a directory listing includes.
 *
 * Closed scopes are hidden by default and reachable by filter, because the two
 * people using a directory want opposite things. Somebody looking for a Fleet
 * to join wants the ones that still exist; somebody checking whether a name is
 * already taken wants every record there has ever been, and being shown only
 * the live ones would tell them the name is free when it is not.
 */
export enum FleetDirectoryStatusFilter {
  /** Operating scopes alone. The default. */
  ACTIVE = 'ACTIVE',
  /** Closed scopes alone, for checking what a name once belonged to. */
  CLOSED = 'CLOSED',
  /** Every record, whatever its state, including suspended ones. */
  ANY = 'ANY',
}

/**
 * What every directory card carries, whatever scope it describes.
 *
 * The emblem arrives with its description rather than beside it, because a
 * picture whose alternative text comes in a second request renders without one
 * for as long as that request takes. There is no banner here: a card is a row
 * in a list, and a banner is five times as wide as it is tall.
 */
export interface FleetDirectoryCard {
  id: string;
  slug: string;
  status: FleetScopeStatus;
  createdAt: string;
  emblemImageId: string | null;
  emblemImageAlt: string | null;
  /**
   * The emblem's signed addresses, by variant (square100, square300). The API
   * signs them; the browser never builds one (FC-040).
   */
  emblemImageUrls: Record<string, string> | null;
}

/**
 * One Fleet Community in the directory.
 *
 * No duplicate count. A Community names a group of people rather than claiming
 * something the game holds exactly once, so two Communities sharing a name are
 * not two records of one thing.
 */
export interface FleetCommunityCard extends FleetDirectoryCard {
  name: string;
  description: string | null;
  recruitmentState: FleetRecruitmentState;
}

/**
 * A card describing a record of something that exists in game.
 *
 * `exactGameName` is held exactly as the game writes it, edge spaces included.
 * Those spaces must stay visible wherever the name is shown: they may be the
 * only thing telling two records apart.
 */
export interface InGameScopeCard extends FleetDirectoryCard {
  exactGameName: string;
  communityId: string | null;
  communityName: string | null;
  communitySlug: string | null;
  platformId: string;
  platformName: string;
  platformSegment: string;

  /**
   * How many *other* listed records answer to the same name on the same
   * platform. Zero for all but a handful.
   */
  duplicateCount: number;
}

/**
 * The Armada a listed Fleet sits in, and where (FC-056). The Armada is in
 * the Fleet's own Community and on its platform, so its page is addressed
 * from the card's Community and platform segments with the slug here.
 */
export interface FleetCardArmada {
  id: string;
  /** Its name, exactly as the game has it. */
  name: string;
  slug: string;
  /** Where the Fleet sits in it: ALPHA, BETA or GAMMA. */
  position: string;
}

/**
 * One Fleet in the directory.
 */
export interface StoFleetCard extends InGameScopeCard {
  recruitmentState: FleetRecruitmentState;
  allegianceFactionId: string | null;

  /** The Armada it sits in and where, or null for a Fleet in none. */
  armada: FleetCardArmada | null;

  /**
   * Whether the game provides a fleet roster export on the Fleet's platform.
   * False means no roster can ever be imported for it.
   */
  platformProvidesRosterExport: boolean;

  /**
   * Export instant of its newest effective roster import, which is how fresh
   * the record is. Null means nothing has ever been imported for it.
   */
  lastEffectiveImportAt: string | null;
}

/**
 * One Armada in the directory.
 *
 * An Armada always has a Community, so the inherited Community fields are
 * never null here. They stay nullable rather than being narrowed, because a
 * type that differed from the Fleet card only in nullability would make one
 * component into two.
 */
export interface StoArmadaCard extends InGameScopeCard {
  displayName: string | null;
}

/**
 * A page of directory cards.
 *
 * Offset paging, matching every other listing in the application. The total is
 * part of the answer: "17 Fleets answer to this" is most of what a search for
 * a duplicate is asking.
 */
export interface FleetDirectoryPage<TCard> {
  items: TCard[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * What every directory listing accepts.
 *
 * Anything a particular scope has of its own is declared on its own query,
 * because the server refuses a parameter it does not recognise rather than
 * ignoring it — which is the point: asking an Armada listing for a recruitment
 * state is a misunderstanding, and a `400` says so where a quietly dropped
 * parameter would hand back a list that looks filtered and is not.
 */
export interface FleetDirectoryQuery {
  search?: string;
  status?: FleetDirectoryStatusFilter;
  page?: number;
  pageSize?: number;
}

/**
 * Query parameters accepted by the Fleet Community directory.
 */
export interface FleetCommunityDirectoryQuery extends FleetDirectoryQuery {
  sort?: FleetDirectorySort;
  recruitmentState?: FleetRecruitmentState;
}

/**
 * Query parameters accepted by the Fleet directory.
 *
 * The platform filter matters more than it looks. Two records with the same
 * name on Windows and on Xbox are different Fleets, so narrowing by platform
 * is how a reader stops comparing records that were never the same thing.
 */
export interface StoFleetDirectoryQuery extends FleetDirectoryQuery {
  sort?: FleetDirectorySort;
  platformId?: string;
  recruitmentState?: FleetRecruitmentState;
  allegianceFactionId?: string;

  /**
   * True for Fleets a roster has ever been imported for, false for those none
   * has. Left unset, both are listed.
   */
  withRoster?: boolean;

  /**
   * Only Fleets whose newest effective roster import is within this many days.
   * Implies a roster exists, so it cannot be combined with `withRoster: false`.
   */
  freshWithinDays?: number;
}

/**
 * Query parameters accepted by the Armada directory.
 *
 * No recruitment state and no freshness, because an Armada has neither: it
 * groups Fleets rather than recruiting players, and nothing imports a roster
 * for one.
 */
export interface StoArmadaDirectoryQuery extends FleetDirectoryQuery {
  sort?: FleetDirectorySort;
  platformId?: string;
}

/**
 * Who may see a scope record.
 *
 * A Fleet and a Community each carry one of these; an Armada does not, and
 * is seen exactly as far as the Community holding it.
 */
export enum FleetAudience {
  /** Anyone, including signed-out visitors. */
  PUBLIC = 'PUBLIC',
  /** Subscribers to and members of the owning Community. */
  COMMUNITY = 'COMMUNITY',
  /** Approved members of the Fleet itself. */
  FLEET_MEMBERS = 'FLEET_MEMBERS',
  /** The owning user alone. */
  PRIVATE = 'PRIVATE',
}

/** The artwork every scope can carry, and what each picture shows. */
export interface FleetScopeArtwork {
  bannerImageId: string | null;
  bannerImageAlt: string | null;
  /** The banner's signed address (FC-040). */
  bannerImageUrl: string | null;
  emblemImageId: string | null;
  emblemImageAlt: string | null;
  /**
   * The emblem's signed addresses, by variant (square100, square300). The API
   * signs them; the browser never builds one (FC-040).
   */
  emblemImageUrls: Record<string, string> | null;
}

/**
 * A Fleet Community as a reader sees it.
 */
export interface FleetCommunity extends FleetScopeArtwork {
  id: string;
  /** Null for a closed Community whose Owner's account was erased (FC-038). */
  ownerUserId: string | null;
  name: string;
  slug: string;
  description: string | null;
  recruitmentState: FleetRecruitmentState;
  visibility: FleetAudience;
  preferredTimezone: string;
  status: FleetScopeStatus;
  closedAt: string | null;

  /**
   * The authorisation revision, which is a hint that a cached view is stale
   * and never an access decision of its own.
   */
  revision: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * A Fleet as a reader sees it.
 *
 * `exactGameName` is held exactly as the game writes it, edge spaces
 * included, and those spaces must stay visible wherever the name is shown.
 */
export interface StoFleet extends FleetScopeArtwork {
  id: string;
  communityId: string | null;
  platformId: string;
  platformName: string;
  platformSegment: string;

  /**
   * Whether the game provides a fleet roster export on this Fleet's
   * platform.
   *
   * False means no roster can ever be imported for it. That is why it has
   * none, rather than because nobody has got round to it, and the page says
   * which of the two it is.
   */
  platformProvidesRosterExport: boolean;
  exactGameName: string;
  allegianceFactionId: string | null;
  slug: string;
  recruitmentState: FleetRecruitmentState;
  visibility: FleetAudience;
  lastEffectiveImportAt: string | null;
  status: FleetScopeStatus;
  closedAt: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * An Armada as a reader sees it.
 *
 * No visibility of its own, and nothing here says which Fleets are in it:
 * membership is a temporal record with its own route, so a Fleet can leave
 * without this shape changing at all.
 */
export interface StoArmada extends FleetScopeArtwork {
  id: string;
  communityId: string;
  platformId: string;
  platformName: string;
  platformSegment: string;
  exactGameName: string;
  displayName: string | null;
  /**
   * Its allegiance, the Federation or Klingon general faction, or null for
   * one registered before either, which takes no Fleets (FC-024).
   */
  allegianceFactionId: string | null;
  slug: string;
  status: FleetScopeStatus;
  closedAt: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * How the caller stands to a Community, Fleet or Armada.
 *
 * Three separate records answer this — a subscription, an unanswered
 * request and an approved membership — and the server reduces them to the
 * one word a page has room for. Display only: following grants no access
 * anywhere, and nothing here is ever a permission.
 */
export enum FleetScopeRelationship {
  /** Nothing at all. */
  NONE = 'NONE',
  /** Follows the owning Community. */
  FOLLOWER = 'FOLLOWER',
  /** Has asked to join and has not been answered. */
  REQUESTED = 'REQUESTED',
  /** An approved member of this exact scope. */
  MEMBER = 'MEMBER',
  /** A member whose access is currently held by an administrator. */
  SUSPENDED = 'SUSPENDED',
}

/**
 * What the caller looking at a scope may do to it.
 *
 * Answered with the record rather than fetched beside it, so a scope page
 * stays one request: a control that arrived after a second round trip would
 * appear once the reader had decided there was not one.
 *
 * **Never an access decision.** It says what the page should offer; the
 * server still says what may happen. The two can disagree — a role withdrawn
 * while somebody had the page open — and when they do the server wins and
 * the reader is told why.
 */
export interface FleetScopeViewer {
  /**
   * The scoped capabilities held here.
   *
   * Empty when signed out, when the scope admits the viewer nothing, and at
   * a Fleet nobody has registered — that has no Community, so there is no
   * scope at which to hold one.
   */
  capabilities: string[];

  /**
   * The role labels held here, those held at the Community included (FC-022).
   *
   * Display only, for telling an Admin from an Officer with delegated
   * capabilities: what a label allows is in `capabilities`.
   */
  roles: string[];

  /** Whether to offer setting or replacing the banner. */
  mayManageBanner: boolean;

  /** Whether to offer setting or replacing the emblem. */
  mayManageEmblem: boolean;

  /**
   * How the caller stands to the scope, for the page to say plainly.
   *
   * What they are, where `capabilities` is what they may do. The two are
   * different questions and neither answers the other: an administrator
   * appointed to run a Fleet holds a role rather than a membership, and is
   * reported as holding no relationship at all.
   */
  relationship: FleetScopeRelationship;

  /**
   * Whether the caller follows the owning Community.
   *
   * Separate from the relationship because both can be true at once. A
   * member who also follows is badged as a member, and the follow control
   * still has to know which way round to draw itself.
   */
  isFollowingCommunity: boolean;

  /**
   * Live followers of the owning Community, or null when there is none.
   *
   * Everything anybody is told about who follows: there is no list. Null is
   * not zero — a Fleet nobody has registered has no Community, so there is
   * nobody to follow rather than nobody following.
   */
  followerCount: number | null;
}

/**
 * A Community reached by URL segment, and whether that segment is still its.
 *
 * Answered as a body rather than as a `301`, because the caller is a
 * single-page application resolving a route it is about to render: it has to
 * replace the address in the history stack, which a transparent HTTP
 * redirect would have already followed without telling it (ADR-0022).
 */
export interface ResolvedFleetCommunity {
  community: FleetCommunity;

  /**
   * The retired segment that was asked for, when it was not the current one.
   * Non-null means the address shown should be replaced.
   */
  redirectedFrom: string | null;

  /** What the caller looking at it may do to it. */
  viewer: FleetScopeViewer;
}

/**
 * A Fleet reached by its canonical URL.
 *
 * The three segments are answered separately rather than as a path, because
 * the caller is a resolver assembling its own route and a string it has to
 * take apart again helps nobody.
 */
export interface ResolvedStoFleet {
  fleet: StoFleet;
  communitySlug: string;

  /**
   * The holding Community's display name, carried here rather than fetched
   * beside it: a page names the Community holding a record, and a slug is a
   * URL read aloud rather than a name.
   *
   * Null for a standalone Fleet, which has no Community to name. The
   * segment above still has a value, because the address has that position
   * filled — by the word standing for its absence.
   */
  communityName: string | null;
  platformSegment: string;

  /** True when the address asked for is no longer the canonical one. */
  redirected: boolean;

  /** What the caller looking at it may do to it. */
  viewer: FleetScopeViewer;
}

/**
 * An Armada reached by its canonical URL.
 */
export interface ResolvedStoArmada {
  armada: StoArmada;
  communitySlug: string;

  /**
   * The holding Community's display name, carried here rather than fetched
   * beside it: a page names the Community holding a record, and a slug is a
   * URL read aloud rather than a name.
   *
   * Null for a standalone Fleet, which has no Community to name. The
   * segment above still has a value, because the address has that position
   * filled — by the word standing for its absence.
   */
  communityName: string | null;
  platformSegment: string;

  /**
   * Federation or Klingon, named here because a signed-out reader cannot
   * ask the character lookup what the id means. Null for an Armada
   * registered before either was required.
   */
  allegianceName: string | null;

  /** True when the address asked for is no longer the canonical one. */
  redirected: boolean;

  /** What the caller looking at it may do to it. */
  viewer: FleetScopeViewer;
}

/**
 * What registering a Fleet Community asks for.
 *
 * Neither the owner nor the lifecycle state is here. The registrant owns
 * what they register, and a Community starts operating — accepting either
 * from a form would make them fields a request could lie about.
 */
export interface CreateFleetCommunity {
  name: string;

  /**
   * A preferred URL segment. Derived from the name when left out, and
   * suffixed when something already holds it.
   */
  slug?: string;
  description?: string;
  recruitmentState?: FleetRecruitmentState;
  visibility?: FleetAudience;

  /**
   * The default IANA zone for presenting this Community's dates.
   * Presentation only — a roster export always carries its own zone.
   */
  preferredTimezone?: string;
}

/**
 * What registering a Fleet under a Community asks for.
 *
 * The name is **not** trimmed anywhere on the way to the server. ADR-0003
 * applies here in a way it does not to a Community: the field has to hold
 * what the game shows, character for character, because a roster export's
 * filename is compared against it and an edge space is used in game
 * precisely so two Fleets can carry almost the same name.
 *
 * The platform is named by identifier rather than by its URL segment. A
 * segment is derived from the catalogue name, so sending one on a write
 * path would mean renaming a platform broke registration as well as every
 * existing link.
 */
export interface CreateStoFleet {
  exactGameName: string;
  platformId: string;

  /** Allegiance, where it is known. Never guessed from a roster. */
  allegianceFactionId?: string;
  slug?: string;
  recruitmentState?: FleetRecruitmentState;
  visibility?: FleetAudience;
}

/**
 * What changing a Community's settings sends: only what changed, and the
 * revision the Owner loaded.
 *
 * A description is cleared with null. The revision turns a blind overwrite
 * into a refusal when somebody else changed it first.
 */
export interface UpdateFleetCommunity {
  name?: string;
  slug?: string;
  description?: string | null;
  recruitmentState?: FleetRecruitmentState;
  visibility?: FleetAudience;
  preferredTimezone?: string;
  revision?: number;
}

/**
 * What changing a Fleet's settings sends.
 *
 * Neither the platform nor the recruitment state: the platform is half of
 * the Fleet's address and cannot change, and how it recruits is changed in
 * its recruitment settings, which version every change (FC-021). The name is
 * sent exactly as typed, as on registration. An allegiance is cleared with
 * null.
 */
export interface UpdateStoFleet {
  exactGameName?: string;
  slug?: string;
  allegianceFactionId?: string | null;
  visibility?: FleetAudience;
  revision?: number;
}

/**
 * What registering an Armada under a Community asks for.
 *
 * No recruitment posture and no audience: an Armada groups Fleets rather
 * than recruiting players, and it is seen exactly as far as its Community.
 */
export interface CreateStoArmada {
  exactGameName: string;
  platformId: string;

  /** Its allegiance: the Federation or Klingon general faction (FC-024). */
  allegianceFactionId: string;

  /** What the Community prefers to call it, where that differs. */
  displayName?: string;
  slug?: string;
}

/**
 * A record that already answers to the name somebody is registering.
 *
 * Shown, never enforced. Two Communities may each hold a record for the
 * same in-game Fleet and neither is authoritative, so this is what tells
 * them apart: whose it is, and — for a Fleet — how current it is.
 */
export interface FleetDuplicate {
  id: string;
  exactGameName: string;
  communityId: string | null;
  communityName: string | null;
  communitySlug: string | null;
  platformId: string;
  platformName: string;
  /** False on a console, where no roster can ever be imported. */
  platformProvidesRosterExport: boolean;
  lastEffectiveImportAt: string | null;
  status: FleetScopeStatus;
}

/**
 * A record that already answers to an Armada's name.
 *
 * Always has a Community — an Armada cannot exist without one — so the
 * Community fields are never null here.
 */
export interface ArmadaDuplicate {
  id: string;
  exactGameName: string;
  communityId: string;
  communityName: string;
  communitySlug: string;
  platformId: string;
  platformName: string;
  status: FleetScopeStatus;
}

/**
 * A newly registered Fleet, with anything that already looked like it.
 *
 * The matches come back *after* the registration succeeded rather than
 * instead of it. A registrant who has just been told what already exists
 * can close their own record; one refused outright has nothing to compare
 * and no way through.
 */
export interface RegisteredStoFleet {
  fleet: StoFleet;
  duplicates: FleetDuplicate[];
}

/**
 * A newly registered Armada, with anything that already looked like it.
 */
export interface RegisteredStoArmada {
  armada: StoArmada;
  duplicates: ArmadaDuplicate[];
}

/**
 * Confirms a Fleet that belongs to no Community.
 *
 * The confirmation flag is not a checkbox for its own sake. Creating one of
 * these is almost always a mistake by somebody who meant to register their
 * own Fleet, and the record has no owner: nobody will be able to change or
 * close it afterwards. An explicit flag is the difference between a
 * considered act and a mis-posted form, and the server refuses a request
 * that does not carry it rather than assuming the caller meant it.
 */
export interface CreateUnregisteredFleet {
  exactGameName: string;
  platformId: string;

  /** Must be true. */
  confirmUnregistered: boolean;
}

/**
 * What established a personal Character-to-Fleet association.
 *
 * Worth showing rather than hiding. A membership somebody typed in and one
 * they confirmed from a Fleet's own roster are worth different amounts, and a
 * history that presents them identically invites the reader to treat their own
 * guess as evidence.
 */
export enum CharacterFleetMembershipSource {
  /** The owner recorded it directly. */
  MANUAL = 'MANUAL',
  /** It followed an approved Fleet application. */
  APPLICATION = 'APPLICATION',
  /** The owner accepted a proposal raised from roster evidence. */
  CONFIRMED_IMPORT = 'CONFIRMED_IMPORT',
}

/**
 * Where a proposal stands, the clock included.
 *
 * `EXPIRED` is not a stored status. The server works it out on every read, so
 * nothing here has to compare a deadline to find out whether the question is
 * still open.
 */
export enum CharacterFleetProposalState {
  /** Unanswered and still answerable. */
  PENDING = 'PENDING',
  /** Accepted by the owner. */
  ACCEPTED = 'ACCEPTED',
  /** Declined by the owner. */
  DECLINED = 'DECLINED',
  /** Never answered, and too late to answer now. */
  EXPIRED = 'EXPIRED',
  /** Never answered, and taken back when the Fleet membership ended. */
  WITHDRAWN = 'WITHDRAWN',
}

/** The Fleet a personal membership or a proposal names. */
export interface CharacterFleetSummary {
  id: string;
  exactGameName: string;
  slug: string;
  platformName: string;
  platformSegment: string;
  communityName: string | null;
  communitySlug: string | null;
}

/**
 * The Fleet on one of a Character's own Fleet cards, with the emblem to draw
 * on it. Both are null for a Fleet with no emblem, and for one the owner may
 * no longer see.
 */
export interface CharacterFleetCard extends CharacterFleetSummary {
  emblemImageAlt: string | null;

  /** The emblem's signed addresses by variant, from the API (FC-040). */
  emblemImageUrls: Record<string, string> | null;
}

/** One entry in a Character's own Fleet history. */
export interface CharacterFleetMembership {
  id: string;
  characterId: string;
  fleet: CharacterFleetCard;
  validFrom: string;

  /** Null while this is the current one. */
  validTo: string | null;
  source: CharacterFleetMembershipSource;
  visibility: FleetAudience;

  /** Set where the owner accepted a proposal to open it. */
  proposalId: string | null;
  recordedAt: string;
}

/** A suggestion, awaiting the owner's answer, that a Character is in a Fleet. */
export interface CharacterFleetProposal {
  id: string;
  characterId: string;
  fleet: CharacterFleetCard;
  state: CharacterFleetProposalState;

  /** When the evidence says the association was true. */
  observedAt: string | null;
  raisedAt: string;
  expiresAt: string;
  answeredAt: string | null;

  /**
   * How the Character came into the Fleet when recruitment raised it, or
   * null when a roster did (FC-021).
   */
  recruitedBy: FleetApplicationRoute | null;
}

/**
 * Recording that a Character is, or was, in a Fleet.
 *
 * Leaving `validTo` out is the only difference between "I am in this Fleet"
 * and "I was in it until then": the server opens a current membership and
 * closes whichever one was open.
 */
export interface RecordCharacterFleet {
  fleetId: string;
  validFrom: string;
  validTo?: string | null;
  visibility?: FleetAudience;
}

/**
 * What following a Community looks like after following or unfollowing it.
 *
 * The state rather than the record. Both routes answer with both fields, so
 * a page can redraw the control and the count from one response.
 */
export interface CommunityFollowState {
  isFollowing: boolean;
  followerCount: number;
}

/** A Community the caller follows, with when they started. */
export interface FollowedCommunity {
  community: FleetCommunity;
  followedAt: string;
}
