import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './access/access.module';
import { AdminModule } from './admin/admin.module';
import { AliasesModule } from './aliases/aliases.module';
import { CaseworkModule } from './casework/casework.module';
import { AuthGuard } from './access/auth.guard';
import { CsrfGuard } from './access/csrf.guard';
import { AppThrottlerGuard, RATE_LIMITS } from './access/throttler.guard';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { DbModule } from './db/db.module';
import { FilesModule } from './files/files.module';
import { HealthModule } from './health/health.module';
import { GradesModule } from './grades/grades.module';
import { ImportsModule } from './imports/imports.module';
import { JobsModule } from './jobs/jobs.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrientationModule } from './orientation/orientation.module';
import { ProgressiveOrientationModule } from './orientation/progressive/progressive.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { ProfileModule } from './profile/profile.module';
import { ProfessorsModule } from './professors/professors.module';
import { ReviewCardsModule } from './review-cards/review-cards.module';
import { SchoolYearsModule } from './school-years/school-years.module';
import { StudentsModule } from './students/students.module';
import { SubjectsModule } from './subjects/subjects.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { CardsModule } from './cards/cards.module';
import { ProgramsModule } from './programs/programs.module';
import { JournalModule } from './journal/journal.module';
import { TypstModule } from './typst/typst.module';
import { AnalysesModule } from './analyses/analyses.module';
import { HelpModule } from './help/help.module';
import { HelpdeskModule } from './helpdesk/helpdesk.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { StatisticsModule } from './statistics/statistics.module';
import { TelemetryModule } from './telemetry/telemetry.module';

/**
 * Root module. Feature modules are added here one per proposal module
 * (accounts, school data, planning, casework, orientation, …).
 *
 * Global guards run in the order listed: rate limit → CSRF header → auth.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot([{ name: 'default', ...RATE_LIMITS.default }]),
    CommonModule,
    DbModule,
    AccessModule,
    AdminModule,
    AliasesModule,
    MailModule,
    SubscriptionsModule,
    AuthModule,
    ProfileModule,
    StudentsModule,
    SubjectsModule,
    ProfessorsModule,
    GradesModule,
    CardsModule,
    ProgramsModule,
    JournalModule,
    TypstModule,
    AnalysesModule,
    HelpModule,
    HelpdeskModule,
    DashboardModule,
    CaseworkModule,
    HealthModule,
    ImportsModule,
    FilesModule,
    JobsModule,
    NotificationsModule,
    OrientationModule,
    ProgressiveOrientationModule,
    AnnouncementsModule,
    SchoolYearsModule,
    StatisticsModule,
    TelemetryModule,
    ReviewCardsModule,
  ],


  providers: [
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
