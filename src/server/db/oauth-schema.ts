import { boolean, index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { session, user } from './auth-schema'

// Tabelas do @better-auth/oauth-provider: os nomes dos campos são os que a biblioteca espera.
const id = () => text('id').primaryKey()
const cliente = () => text('client_id').notNull().references(() => oauthClient.clientId, { onDelete: 'cascade' })
const pessoa = () => text('user_id').references(() => user.id, { onDelete: 'cascade' })

export const oauthClient = pgTable('oauth_client', {
  id: id(),
  clientId: text('client_id').notNull().unique(),
  clientSecret: text('client_secret'),
  clientDiscoveryId: text('client_discovery_id'),
  disabled: boolean('disabled').default(false),
  skipConsent: boolean('skip_consent'),
  enableEndSession: boolean('enable_end_session'),
  subjectType: text('subject_type'),
  scopes: text('scopes').array(),
  clientCredentialsScopes: text('client_credentials_scopes').array(),
  userId: pessoa(),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
  name: text('name'),
  uri: text('uri'),
  icon: text('icon'),
  contacts: text('contacts').array(),
  tos: text('tos'),
  policy: text('policy'),
  softwareId: text('software_id'),
  softwareVersion: text('software_version'),
  softwareStatement: text('software_statement'),
  redirectUris: text('redirect_uris').array().notNull(),
  postLogoutRedirectUris: text('post_logout_redirect_uris').array(),
  backchannelLogoutUri: text('backchannel_logout_uri'),
  backchannelLogoutSessionRequired: boolean('backchannel_logout_session_required'),
  tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
  applicationType: text('application_type'),
  jwks: text('jwks'),
  jwksUri: text('jwks_uri'),
  grantTypes: text('grant_types').array(),
  responseTypes: text('response_types').array(),
  requirePKCE: boolean('require_pkce'),
  dpopBoundAccessTokens: boolean('dpop_bound_access_tokens').default(false),
  referenceId: text('reference_id'),
  metadata: jsonb('metadata'),
}, (t) => [index().on(t.userId)])

export const oauthResource = pgTable('oauth_resource', {
  id: id(),
  identifier: text('identifier').notNull().unique(),
  name: text('name').notNull(),
  accessTokenTtl: integer('access_token_ttl'),
  refreshTokenTtl: integer('refresh_token_ttl'),
  signingAlgorithm: text('signing_algorithm'),
  signingKeyId: text('signing_key_id'),
  allowedScopes: text('allowed_scopes').array(),
  customClaims: jsonb('custom_claims'),
  dpopBoundAccessTokensRequired: boolean('dpop_bound_access_tokens_required').default(false),
  disabled: boolean('disabled').default(false),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
  policyVersion: integer('policy_version').default(1),
  metadata: jsonb('metadata'),
})

export const oauthClientResource = pgTable('oauth_client_resource', {
  id: id(),
  clientId: cliente(),
  resourceId: text('resource_id').notNull().references(() => oauthResource.identifier, { onDelete: 'cascade' }),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at'),
}, (t) => [index().on(t.clientId), index().on(t.resourceId)])

export const oauthRefreshToken = pgTable('oauth_refresh_token', {
  id: id(),
  token: text('token').notNull().unique(),
  clientId: cliente(),
  sessionId: text('session_id').references(() => session.id, { onDelete: 'set null' }),
  userId: pessoa().notNull(),
  referenceId: text('reference_id'),
  authorizationCodeId: text('authorization_code_id'),
  resources: text('resources').array(),
  requestedUserInfoClaims: text('requested_user_info_claims').array(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull(),
  revoked: timestamp('revoked'),
  rotatedAt: timestamp('rotated_at'),
  rotationReplayResponse: text('rotation_replay_response'),
  rotationReplayExpiresAt: timestamp('rotation_replay_expires_at'),
  authTime: timestamp('auth_time'),
  confirmation: jsonb('confirmation'),
  scopes: text('scopes').array().notNull(),
}, (t) => [index().on(t.clientId), index().on(t.sessionId), index().on(t.userId), index().on(t.authorizationCodeId)])

export const oauthAccessToken = pgTable('oauth_access_token', {
  id: id(),
  token: text('token').notNull().unique(),
  clientId: cliente(),
  sessionId: text('session_id').references(() => session.id, { onDelete: 'set null' }),
  userId: pessoa(),
  referenceId: text('reference_id'),
  authorizationCodeId: text('authorization_code_id'),
  resources: text('resources').array(),
  requestedUserInfoClaims: text('requested_user_info_claims').array(),
  refreshId: text('refresh_id').references(() => oauthRefreshToken.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull(),
  revoked: timestamp('revoked'),
  confirmation: jsonb('confirmation'),
  scopes: text('scopes').array().notNull(),
}, (t) => [index().on(t.clientId), index().on(t.sessionId), index().on(t.userId), index().on(t.authorizationCodeId), index().on(t.refreshId)])

export const oauthConsent = pgTable('oauth_consent', {
  id: id(),
  clientId: cliente(),
  userId: pessoa(),
  referenceId: text('reference_id'),
  resources: text('resources').array(),
  requestedUserInfoClaims: text('requested_user_info_claims').array(),
  scopes: text('scopes').array().notNull(),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
}, (t) => [index().on(t.clientId), index().on(t.userId)])

export const oauthClientAssertion = pgTable('oauth_client_assertion', {
  id: id(),
  expiresAt: timestamp('expires_at').notNull(),
})
