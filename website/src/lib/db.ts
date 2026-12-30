import mysql from 'mysql2/promise';

function readEnv(key: string): string {
  const proc = typeof process !== 'undefined' ? process.env[key] : undefined;
  const meta = (import.meta.env as Record<string, string | undefined> | undefined)?.[key];
  return (proc ?? meta ?? '').trim();
}

export function isDbConfigured(): boolean {
  if (readEnv('DATABASE_URL')) return true;
  return Boolean(
    readEnv('DB_HOST') &&
      readEnv('DB_USER') &&
      readEnv('DB_NAME')
  );
}

let pool: mysql.Pool | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export function getPool(): mysql.Pool | null {
  if (!isDbConfigured()) return null;
  if (!pool) {
    const databaseUrl = readEnv('DATABASE_URL');
    if (databaseUrl) {
      pool = mysql.createPool({
        uri: databaseUrl,
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 0,
        charset: 'utf8mb4',
      });
    } else {
      const portNum = Number(readEnv('DB_PORT') || '3306');
      pool = mysql.createPool({
        host: readEnv('DB_HOST'),
        port: Number.isFinite(portNum) && portNum > 0 ? portNum : 3306,
        user: readEnv('DB_USER'),
        password: readEnv('DB_PASSWORD'),
        database: readEnv('DB_NAME'),
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 0,
        charset: 'utf8mb4',
      });
    }
  }
  return pool;
}

export async function ensureCertificatesTable(): Promise<void> {
  const p = getPool();
  if (!p) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = p
      .query(`
        CREATE TABLE IF NOT EXISTS certificates (
          id INT AUTO_INCREMENT PRIMARY KEY,
          certificate_id VARCHAR(64) NOT NULL UNIQUE,
          client_name VARCHAR(255) NOT NULL,
          industry VARCHAR(180) NOT NULL DEFAULT 'Security & Guarding Services',
          tier VARCHAR(64) NOT NULL DEFAULT 'Operations Verified',
          status ENUM('active', 'expired', 'revoked') NOT NULL DEFAULT 'active',
          issued_date VARCHAR(20) NOT NULL,
          valid_until VARCHAR(20) NOT NULL,
          signatory_name VARCHAR(160) NOT NULL DEFAULT 'Authorized Signatory',
          signatory_title VARCHAR(200) NOT NULL DEFAULT 'Director — TechSeed Lanka (Pvt) Ltd',
          custom_note VARCHAR(500) NULL,
          capabilities_json LONGTEXT NOT NULL,
          custom_capabilities_json LONGTEXT NOT NULL,
          client_logo_base64 MEDIUMTEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_cert_status (status),
          INDEX idx_cert_created (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `)
      .then(() => undefined)
      .catch((err) => {
        schemaReadyPromise = null;
        throw err;
      });
  }
  return schemaReadyPromise;
}
