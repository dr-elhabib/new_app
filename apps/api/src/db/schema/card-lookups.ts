import { relations } from 'drizzle-orm';
import {
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { referenceCards, technicalCards } from './cards';
import { diagnoses } from './casework';

// ── 1. Standalone card lookup tables ─────────────────────────────────

export const tcCategories = pgTable('tc_categories', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 100 }).notNull(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  nameEn: varchar('name_en', { length: 100 }).notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const audiences = pgTable('audiences', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const generalObjectives = pgTable('general_objectives', {
  id: serial('id').primaryKey(),
  contentAr: varchar('content_ar', { length: 500 }).notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const subObjectives = pgTable('sub_objectives', {
  id: serial('id').primaryKey(),
  objectiveId: integer('objective_id')
    .notNull()
    .references(() => generalObjectives.id, { onDelete: 'cascade' }),
  contentAr: varchar('content_ar', { length: 500 }).notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const humanTools = pgTable('human_tools', {
  id: serial('id').primaryKey(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  address: varchar('address', { length: 255 }),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});


export const officialTextCategories = pgTable('official_text_categories', {
  id: serial('id').primaryKey(),
  nameAr: varchar('name_ar', { length: 255 }).notNull(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

export const officialTexts = pgTable('official_texts', {
  id: serial('id').primaryKey(),
  number: varchar('number', { length: 50 }).notNull(),
  titleAr: varchar('title_ar', { length: 255 }).notNull(),
  date: date('date', { mode: 'string' }).notNull(),
  categoryId: integer('category_id')
    .notNull()
    .references(() => officialTextCategories.id, { onDelete: 'cascade' }),
  fileUrl: text('file_url'),
  descriptionHtml: text('description_html'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  ...timestamps,
});

// ── 2. Reference card join tables (many-to-many) ──────────────────────

export const referenceCardAudiences = pgTable(
  'reference_card_audiences',
  {
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    audienceId: integer('audience_id')
      .notNull()
      .references(() => audiences.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.referenceCardId, t.audienceId] }),
    index('ref_card_audiences_card_idx').on(t.referenceCardId),
  ],
);

export const referenceCardObjectives = pgTable(
  'reference_card_objectives',
  {
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    objectiveId: integer('objective_id')
      .notNull()
      .references(() => generalObjectives.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.referenceCardId, t.objectiveId] }),
    index('ref_card_obj_card_idx').on(t.referenceCardId),
  ],
);

export const referenceCardHumanTools = pgTable(
  'reference_card_human_tools',
  {
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    humanToolId: integer('human_tool_id')
      .notNull()
      .references(() => humanTools.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.referenceCardId, t.humanToolId] }),
    index('ref_card_human_tools_card_idx').on(t.referenceCardId),
  ],
);

export const referenceCardDiagnoses = pgTable(
  'reference_card_diagnoses',
  {
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.referenceCardId, t.diagnosisId] }),
    index('ref_card_diag_card_idx').on(t.referenceCardId),
  ],
);

export const referenceCardOfficialTexts = pgTable(
  'reference_card_official_texts',
  {
    referenceCardId: integer('reference_card_id')
      .notNull()
      .references(() => referenceCards.id, { onDelete: 'cascade' }),
    officialTextId: integer('official_text_id')
      .notNull()
      .references(() => officialTexts.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.referenceCardId, t.officialTextId] }),
    index('ref_card_off_texts_card_idx').on(t.referenceCardId),
  ],
);

// ── 3. Technical card join tables (many-to-many) ──────────────────────

export const technicalCardAudiences = pgTable(
  'technical_card_audiences',
  {
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    audienceId: integer('audience_id')
      .notNull()
      .references(() => audiences.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.technicalCardId, t.audienceId] }),
    index('tech_card_audiences_card_idx').on(t.technicalCardId),
  ],
);

export const technicalCardObjectives = pgTable(
  'technical_card_objectives',
  {
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    objectiveId: integer('objective_id')
      .notNull()
      .references(() => generalObjectives.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.technicalCardId, t.objectiveId] }),
    index('tech_card_obj_card_idx').on(t.technicalCardId),
  ],
);

export const technicalCardHumanTools = pgTable(
  'technical_card_human_tools',
  {
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    humanToolId: integer('human_tool_id')
      .notNull()
      .references(() => humanTools.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.technicalCardId, t.humanToolId] }),
    index('tech_card_human_tools_card_idx').on(t.technicalCardId),
  ],
);

export const technicalCardDiagnoses = pgTable(
  'technical_card_diagnoses',
  {
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.technicalCardId, t.diagnosisId] }),
    index('tech_card_diag_card_idx').on(t.technicalCardId),
  ],
);

export const technicalCardOfficialTexts = pgTable(
  'technical_card_official_texts',
  {
    technicalCardId: integer('technical_card_id')
      .notNull()
      .references(() => technicalCards.id, { onDelete: 'cascade' }),
    officialTextId: integer('official_text_id')
      .notNull()
      .references(() => officialTexts.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.technicalCardId, t.officialTextId] }),
    index('tech_card_off_texts_card_idx').on(t.technicalCardId),
  ],
);

// ── 4. Relations ──────────────────────────────────────────────────────

export const tcCategoriesRelations = relations(tcCategories, ({ many }) => ({
  referenceCards: many(referenceCards),
  technicalCards: many(technicalCards),
}));

export const audiencesRelations = relations(audiences, ({ many }) => ({
  referenceCards: many(referenceCardAudiences),
  technicalCards: many(technicalCardAudiences),
}));

export const generalObjectivesRelations = relations(generalObjectives, ({ many }) => ({
  referenceCards: many(referenceCardObjectives),
  technicalCards: many(technicalCardObjectives),
  subObjectives: many(subObjectives),
}));

export const subObjectivesRelations = relations(subObjectives, ({ one }) => ({
  generalObjective: one(generalObjectives, {
    fields: [subObjectives.objectiveId],
    references: [generalObjectives.id],
  }),
}));

export const humanToolsRelations = relations(humanTools, ({ many }) => ({
  referenceCards: many(referenceCardHumanTools),
  technicalCards: many(technicalCardHumanTools),
}));

export const officialTextCategoriesRelations = relations(
  officialTextCategories,
  ({ many }) => ({
    officialTexts: many(officialTexts),
  }),
);

export const officialTextsRelations = relations(officialTexts, ({ one, many }) => ({
  category: one(officialTextCategories, {
    fields: [officialTexts.categoryId],
    references: [officialTextCategories.id],
  }),
  referenceCards: many(referenceCardOfficialTexts),
  technicalCards: many(technicalCardOfficialTexts),
}));

export const referenceCardAudiencesRelations = relations(
  referenceCardAudiences,
  ({ one }) => ({
    referenceCard: one(referenceCards, {
      fields: [referenceCardAudiences.referenceCardId],
      references: [referenceCards.id],
    }),
    audience: one(audiences, {
      fields: [referenceCardAudiences.audienceId],
      references: [audiences.id],
    }),
  }),
);

export const referenceCardObjectivesRelations = relations(
  referenceCardObjectives,
  ({ one }) => ({
    referenceCard: one(referenceCards, {
      fields: [referenceCardObjectives.referenceCardId],
      references: [referenceCards.id],
    }),
    objective: one(generalObjectives, {
      fields: [referenceCardObjectives.objectiveId],
      references: [generalObjectives.id],
    }),
  }),
);

export const referenceCardHumanToolsRelations = relations(
  referenceCardHumanTools,
  ({ one }) => ({
    referenceCard: one(referenceCards, {
      fields: [referenceCardHumanTools.referenceCardId],
      references: [referenceCards.id],
    }),
    humanTool: one(humanTools, {
      fields: [referenceCardHumanTools.humanToolId],
      references: [humanTools.id],
    }),
  }),
);

export const referenceCardDiagnosesRelations = relations(
  referenceCardDiagnoses,
  ({ one }) => ({
    referenceCard: one(referenceCards, {
      fields: [referenceCardDiagnoses.referenceCardId],
      references: [referenceCards.id],
    }),
    diagnosis: one(diagnoses, {
      fields: [referenceCardDiagnoses.diagnosisId],
      references: [diagnoses.id],
    }),
  }),
);

export const referenceCardOfficialTextsRelations = relations(
  referenceCardOfficialTexts,
  ({ one }) => ({
    referenceCard: one(referenceCards, {
      fields: [referenceCardOfficialTexts.referenceCardId],
      references: [referenceCards.id],
    }),
    officialText: one(officialTexts, {
      fields: [referenceCardOfficialTexts.officialTextId],
      references: [officialTexts.id],
    }),
  }),
);

export const technicalCardAudiencesRelations = relations(
  technicalCardAudiences,
  ({ one }) => ({
    technicalCard: one(technicalCards, {
      fields: [technicalCardAudiences.technicalCardId],
      references: [technicalCards.id],
    }),
    audience: one(audiences, {
      fields: [technicalCardAudiences.audienceId],
      references: [audiences.id],
    }),
  }),
);

export const technicalCardObjectivesRelations = relations(
  technicalCardObjectives,
  ({ one }) => ({
    technicalCard: one(technicalCards, {
      fields: [technicalCardObjectives.technicalCardId],
      references: [technicalCards.id],
    }),
    objective: one(generalObjectives, {
      fields: [technicalCardObjectives.objectiveId],
      references: [generalObjectives.id],
    }),
  }),
);

export const technicalCardHumanToolsRelations = relations(
  technicalCardHumanTools,
  ({ one }) => ({
    technicalCard: one(technicalCards, {
      fields: [technicalCardHumanTools.technicalCardId],
      references: [technicalCards.id],
    }),
    humanTool: one(humanTools, {
      fields: [technicalCardHumanTools.humanToolId],
      references: [humanTools.id],
    }),
  }),
);

export const technicalCardDiagnosesRelations = relations(
  technicalCardDiagnoses,
  ({ one }) => ({
    technicalCard: one(technicalCards, {
      fields: [technicalCardDiagnoses.technicalCardId],
      references: [technicalCards.id],
    }),
    diagnosis: one(diagnoses, {
      fields: [technicalCardDiagnoses.diagnosisId],
      references: [diagnoses.id],
    }),
  }),
);

export const technicalCardOfficialTextsRelations = relations(
  technicalCardOfficialTexts,
  ({ one }) => ({
    technicalCard: one(technicalCards, {
      fields: [technicalCardOfficialTexts.technicalCardId],
      references: [technicalCards.id],
    }),
    officialText: one(officialTexts, {
      fields: [technicalCardOfficialTexts.officialTextId],
      references: [officialTexts.id],
    }),
  }),
);
