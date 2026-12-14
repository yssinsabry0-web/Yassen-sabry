import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const neighborhoods = pgTable('neighborhoods', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull().unique(),
  city: text('city').notNull().default('New Cairo'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  neighborhood: text('neighborhood'),
  residentYears: integer('resident_years').notNull().default(1),
  isVerified: boolean('is_verified').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const neighbors = pgTable('neighbors', {
  id: serial('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  userUid: text('user_uid'),
  name: text('name').notNull(),
  neighborhood: text('neighborhood').notNull().default('First Settlement - New Cairo'),
  residentYears: integer('resident_years').notNull().default(1),
  isVerified: boolean('is_verified').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  neighborId: integer('neighbor_id')
    .references(() => neighbors.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  category: text('category').notNull(),
  neighborhood: text('neighborhood').notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const answers = pgTable('answers', {
  id: serial('id').primaryKey(),
  questionId: integer('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull(),
  neighborId: integer('neighbor_id')
    .references(() => neighbors.id, { onDelete: 'cascade' })
    .notNull(),
  body: text('body').notNull(),
  helpfulCount: integer('helpful_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const helpfulVotes = pgTable(
  'helpful_votes',
  {
    id: serial('id').primaryKey(),
    answerId: integer('answer_id')
      .references(() => answers.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('helpful_votes_answer_client_idx').on(table.answerId, table.clientId),
  ],
);

export const sponsors = pgTable('sponsors', {
  id: serial('id').primaryKey(),
  businessName: text('business_name').notNull(),
  category: text('category').notNull(),
  tagline: text('tagline').notNull(),
  description: text('description').notNull(),
  offerText: text('offer_text'),
  websiteUrl: text('website_url'),
  phone: text('phone'),
  neighborhood: text('neighborhood').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sponsorInquiries = pgTable('sponsor_inquiries', {
  id: serial('id').primaryKey(),
  businessName: text('business_name').notNull(),
  contactName: text('contact_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  category: text('category').notNull(),
  neighborhood: text('neighborhood').notNull(),
  websiteUrl: text('website_url'),
  message: text('message').notNull(),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminSettings = pgTable('admin_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const neighborsRelations = relations(neighbors, ({ many }) => ({
  questions: many(questions),
  answers: many(answers),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  author: one(neighbors, {
    fields: [questions.neighborId],
    references: [neighbors.id],
  }),
  answers: many(answers),
}));

export const answersRelations = relations(answers, ({ one, many }) => ({
  question: one(questions, {
    fields: [answers.questionId],
    references: [questions.id],
  }),
  author: one(neighbors, {
    fields: [answers.neighborId],
    references: [neighbors.id],
  }),
  votes: many(helpfulVotes),
}));

export const helpfulVotesRelations = relations(helpfulVotes, ({ one }) => ({
  answer: one(answers, {
    fields: [helpfulVotes.answerId],
    references: [answers.id],
  }),
}));
