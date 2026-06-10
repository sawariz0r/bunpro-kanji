import type { Access } from 'payload'

/** Single-user app: every read/write requires an authenticated admin user. */
export const authenticated: Access = ({ req: { user } }) => Boolean(user)
