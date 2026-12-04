const { Pool } = require('pg');
const { PGlite } = require('@electric-sql/pglite');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SCHOOL_ID = 'sch-kandangan-tosari-01';

const TEACHERS_DATA = [
  {
    no: 1,
    fullName: 'Ireliya Austina Prahesti',
    nip: '199906092024212038',
    gender: 'P',
    position: 'Guru Kelas 6',
    status: 'PPPK',
    classId: 'cls-06',
    phone: '088989540295',
    email: 'pireliya9@gmail.com',
    username: 'walikelas6',
  },
  {
    no: 2,
    fullName: 'Lestari Handayani',
    nip: '198412212022212013',
    gender: 'P',
    position: 'Guru Kelas 4',
    status: 'PPPK',
    classId: 'cls-04',
    phone: '082257180688',
    email: 'handayanilestari842@gmail.com',
    username: 'walikelas4',
  },
  {
    no: 3,
    fullName: 'LULUK MUNZIYAH',
    nip: '199511242020122009',
    gender: 'P',
    position: 'Guru Pendidikan Agama Islam (PAI)',
    status: 'PNS',
    classId: null,
    phone: '085895739248',
    email: 'munziyah7@gmail.com',
    username: 'gurupai',
  },
  {
    no: 4,
    fullName: 'MARTHA DIMAS LELY OKTA WIDHANA',
    nip: '199603052020121011',
    gender: 'L',
    position: 'Guru Kelas 5',
    status: 'PNS',
    classId: 'cls-05',
    phone: '082336467927',
    email: 'marthadimas778@gmail.com',
    username: 'walikelas5',
  },
  {
    no: 5,
    fullName: 'Nevilia Yunitasari',
    nip: '199006042024212051',
    gender: 'P',
    position: 'Guru Kelas 1',
    status: 'PPPK',
    classId: 'cls-01',
    phone: '085755739160',
    email: 'safanita00@gmail.com',
    username: 'walikelas1',
  },
  {
    no: 6,
    fullName: 'Nurul Afifah',
    nip: '198903122020122013',
    gender: 'P',
    position: 'Guru Kelas 3',
    status: 'PNS',
    classId: 'cls-03',
    phone: '082131403050',
    email: 'fifadaipa@gmail.com',
    username: 'walikelas3',
  },
];

async function syncTeachers(dbName, queryFn) {
  console.log(`\n========================================`);
  console.log(`🚀 Sinkronisasi Data Guru ke ${dbName}...`);
  console.log(`========================================`);

  const passwordHash = await bcrypt.hash('guru123', 10);

  for (const t of TEACHERS_DATA) {
    // 1. Akun Pengguna (users & user_roles)
    let userId;
    const existingUser = await queryFn(
      `SELECT id FROM users WHERE username = $1 OR email = $2;`,
      [t.username, t.email]
    );

    if (existingUser.rows && existingUser.rows.length > 0) {
      userId = existingUser.rows[0].id;
      await queryFn(
        `UPDATE users
         SET full_name = $1, email = $2, phone = $3, password_hash = $4, is_active = true, updated_at = NOW()
         WHERE id = $5;`,
        [t.fullName, t.email, t.phone, passwordHash, userId]
      );
    } else {
      userId = crypto.randomUUID();
      await queryFn(
        `INSERT INTO users (
           id, school_id, username, email, phone, password_hash, full_name, is_active, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW(), NOW());`,
        [userId, SCHOOL_ID, t.username, t.email, t.phone, passwordHash, t.fullName]
      );
    }

    // Role
    const roleId = t.classId ? 'WALI_KELAS' : 'GURU_PIKET';
    await queryFn(
      `INSERT INTO user_roles (id, user_id, role_id, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT DO NOTHING;`,
      [crypto.randomUUID(), userId, roleId]
    );

    // 2. Data Guru (teachers)
    let teacherId;
    const existingTeacher = await queryFn(
      `SELECT id FROM teachers WHERE school_id = $1 AND (nip = $2 OR full_name = $3);`,
      [SCHOOL_ID, t.nip, t.fullName]
    );

    const address = 'Kecamatan Tosari, Kabupaten Pasuruan';

    if (existingTeacher.rows && existingTeacher.rows.length > 0) {
      teacherId = existingTeacher.rows[0].id;
      await queryFn(
        `UPDATE teachers
         SET full_name = $1, nip = $2, gender = $3, position = $4, status = $5, phone = $6, email = $7, address = $8, user_id = $9, is_active = true, updated_at = NOW()
         WHERE id = $10;`,
        [t.fullName, t.nip, t.gender, t.position, t.status, t.phone, t.email, address, userId, teacherId]
      );
    } else {
      teacherId = crypto.randomUUID();
      await queryFn(
        `INSERT INTO teachers (
           id, school_id, user_id, nip, full_name, gender, phone, email, address, position, status, is_active, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, true, NOW(), NOW());`,
        [teacherId, SCHOOL_ID, userId, t.nip, t.fullName, t.gender, t.phone, t.email, address, t.position, t.status]
      );
    }

    // 3. Penugasan Wali Kelas (classes.homeroom_teacher_id)
    if (t.classId) {
      await queryFn(
        `UPDATE classes
         SET homeroom_teacher_id = $1, updated_at = NOW()
         WHERE id = $2;`,
        [teacherId, t.classId]
      );
    }

    // 4. Penerbitan QR Token Guru (qr_tokens)
    const existingQr = await queryFn(
      `SELECT id FROM qr_tokens WHERE entity_type = 'TEACHER' AND entity_id = $1 AND is_revoked = false;`,
      [teacherId]
    );

    if (!existingQr.rows || existingQr.rows.length === 0) {
      const token = `TOSARI-TCH-${crypto.randomBytes(16).toString('hex').toUpperCase()}`;
      await queryFn(
        `INSERT INTO qr_tokens (
           id, school_id, entity_type, entity_id, token, version, is_revoked, issued_at, created_at
         ) VALUES ($1, $2, 'TEACHER', $3, $4, 1, false, NOW(), NOW());`,
        [crypto.randomUUID(), SCHOOL_ID, teacherId, token]
      );
    }
  }

  // Tampilkan data guru dan penugasan kelas yang sudah tersimpan
  const result = await queryFn(`
    SELECT 
      t.nip,
      t.full_name as nama_guru,
      t.gender as jk,
      t.status,
      t.position as tugas,
      c.name as wali_kelas,
      u.username as akun_login,
      t.phone as whatsapp
    FROM teachers t
    LEFT JOIN users u ON u.id = t.user_id
    LEFT JOIN classes c ON c.homeroom_teacher_id = t.id
    WHERE t.school_id = $1
    ORDER BY c.grade_level ASC NULLS LAST, t.full_name ASC;
  `, [SCHOOL_ID]);

  console.log(`\n📋 Daftar Dewan Guru Terdaftar di [${dbName}]:`);
  console.table(result.rows);
}

async function main() {
  console.log(`Menambahkan 6 guru SDN Sedaeng I Tosari ke Supabase & PGlite...`);

  // 1. Supabase Cloud Database
  const supabaseUrl = 'postgresql://postgres.ektutwerkupziymvacuv:%40KhmadShodikin85@aws-0-ap-northeast-1.pooler.supabase.com:5432/postgres';
  const pool = new Pool({
    connectionString: supabaseUrl,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });

  try {
    await syncTeachers('Supabase Cloud Database (Production)', async (text, params) => {
      return await pool.query(text, params);
    });
  } catch (err) {
    console.error('❌ Gagal sinkronisasi guru ke Supabase:', err);
  } finally {
    await pool.end();
  }

  // 2. Local PGlite Database
  const pgliteDir = path.resolve(process.cwd(), 'data', 'pglite');
  const pglite = new PGlite(pgliteDir);

  try {
    await syncTeachers('Local PGlite Database (Development)', async (text, params) => {
      return await pglite.query(text, params);
    });
  } catch (err) {
    console.error('❌ Gagal sinkronisasi guru ke PGlite:', err);
  }

  console.log('\n🎉 SEMUA DATA GURU TELAH BERHASIL DIMASUKKAN!');
}

main().catch(console.error);
