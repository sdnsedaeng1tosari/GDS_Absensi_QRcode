const { Pool } = require('pg');
const { PGlite } = require('@electric-sql/pglite');
const path = require('path');

const TABLES = [
  'schools',
  'users',
  'user_roles',
  'academic_years',
  'semesters',
  'teachers',
  'classes',
  'students',
  'guardians',
  'student_guardians',
  'attendance_sessions',
  'qr_tokens',
  'student_attendance',
  'teacher_attendance',
  'permission_requests',
  'violation_categories',
  'student_violations',
  'violation_followups',
  'counseling_records',
  'announcements',
  'conversations',
  'conversation_members',
  'messages',
  'notification_jobs',
  'notification_logs',
  'school_settings',
  'audit_logs',
];

async function updateDb(name, queryFn) {
  console.log(`Setting id defaults on ${name}...`);
  for (const t of TABLES) {
    try {
      await queryFn(`ALTER TABLE ${t} ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;`);
      console.log(`  ✓ ${t}.id -> DEFAULT gen_random_uuid()::text`);
    } catch (err) {
      console.warn(`  ⚠ ${t}: ${err.message}`);
    }
  }
}

async function main() {
  // 1. Supabase
  const pool = new Pool({
    connectionString: 'postgresql://postgres.ektutwerkupziymvacuv:%40KhmadShodikin85@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres',
    ssl: { rejectUnauthorized: false },
  });

  try {
    await updateDb('Supabase Cloud Database', async (q) => pool.query(q));
  } finally {
    await pool.end();
  }

  // 2. Local PGlite
  const pglite = new PGlite(path.resolve(process.cwd(), 'data', 'pglite'));
  await updateDb('Local PGlite', async (q) => pglite.query(q));

  console.log('Done!');
}

main().catch(console.error);
