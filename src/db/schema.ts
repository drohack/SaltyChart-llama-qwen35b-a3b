import { sqliteTable, text, integer, blob } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(new Date()),
});

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().unique().references(() => users.id),
  theme: text('theme').default('light'),
  titleLanguage: text('title_language').default('romaji'),
  autoplay: integer('autoplay', { mode: 'boolean' }).notNull().default(true),
  hideFromCompare: integer('hide_from_compare', { mode: 'boolean' }).notNull().default(false),
});

export const seasonCache = sqliteTable('season_cache', {
  key: text('key').notNull().primaryKey(),
  payload: text('payload').notNull(),
  fetchedAt: integer('fetched_at', { mode: 'timestamp' }).notNull().default(new Date()),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserSettings = typeof settings.$inferSelect;
export type NewUserSettings = typeof settings.$inferInsert;
export type CacheEntry = typeof seasonCache.$inferSelect;
export type NewCacheEntry = typeof seasonCache.$inferInsert;
