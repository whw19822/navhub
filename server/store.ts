import { DatabaseSync } from 'node:sqlite'
import { initialCategories, defaults, type Directory, type Admin, type Category, type Site } from '../catalog.ts'

export function connect(file: string) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000')
  const version = Number(db.prepare('PRAGMA user_version').get()?.user_version)
  if (version < 3) {
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec(`
        CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, position INTEGER NOT NULL);
        CREATE TABLE catalog_state (revision INTEGER NOT NULL);
        INSERT INTO catalog_state VALUES (1);
        CREATE TABLE links (
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, url TEXT UNIQUE NOT NULL,
          categoryId INTEGER NOT NULL REFERENCES categories(id), position INTEGER NOT NULL,
          tags TEXT NOT NULL DEFAULT '[]', icon TEXT
        )`)
      const add = db.prepare('INSERT INTO categories (name, position) VALUES (?, ?)')
      initialCategories.forEach((name, i) => add.run(name, i))
      if (!version) {
        const insert = db.prepare('INSERT INTO links (name,url,categoryId,position,tags) VALUES (?,?,?,?,?)')
        defaults.forEach(([name, host, category, tags], i) =>
          insert.run(name, 'https://' + host + '/', initialCategories.indexOf(category) + 1, i, JSON.stringify(tags)))
      } else {
        // Keep existing IDs and order when moving from text labels to category IDs.
        if (version === 1) {
          db.exec("ALTER TABLE sites ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'")
          const tag = db.prepare('UPDATE sites SET tags=? WHERE url=?')
          for (const [, host, , tags] of defaults) tag.run(JSON.stringify(tags), 'https://' + host + '/')
        }
        db.exec(`
          INSERT INTO categories(name,position)
            SELECT DISTINCT category, 100 FROM sites WHERE category NOT IN (SELECT name FROM categories);
          INSERT INTO links (id,name,url,categoryId,position,tags)
            SELECT s.id,s.name,s.url,c.id,s.position,s.tags FROM sites s JOIN categories c ON s.category=c.name;
          DROP TABLE sites;`)
      }
      db.exec('ALTER TABLE links RENAME TO sites; PRAGMA user_version = 3; COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  if (version < 4) {
    // Preserve the symbols originally assigned by ID, even after renaming or sorting.
    db.exec(`BEGIN IMMEDIATE;
      ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT 'folder';
      UPDATE categories SET icon = CASE id
        WHEN 1 THEN 'sparkles' WHEN 2 THEN 'palette' WHEN 3 THEN 'code'
        WHEN 4 THEN 'briefcase' WHEN 5 THEN 'gamepad' ELSE 'folder' END;
      UPDATE catalog_state SET revision = revision + 1;
      PRAGMA user_version = 4;
      COMMIT;`)
  }
  if (version < 5) {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE admins (ip TEXT PRIMARY KEY NOT NULL, note TEXT NOT NULL);
      INSERT INTO admins VALUES ('109.131.16.44', '默认管理员');
      UPDATE catalog_state SET revision = revision + 1;
      PRAGMA user_version = 5;
      COMMIT;`)
  }
  if (version < 6) {
    db.exec(`BEGIN IMMEDIATE;
      ALTER TABLE sites ADD COLUMN creatorIp TEXT;
      CREATE INDEX sites_creator_ip ON sites(creatorIp);
      UPDATE catalog_state SET revision = revision + 1;
      PRAGMA user_version = 6;
      COMMIT;`)
  }
  return db
}

export function readAdmins(db: DatabaseSync): Admin[] {
  return db.prepare('SELECT ip,note FROM admins ORDER BY rowid').all() as Admin[]
}

export function readCatalog(db: DatabaseSync): Directory {
  const revision = Number(db.prepare('SELECT revision FROM catalog_state').get()?.revision)
  const categories = db.prepare('SELECT id,name,icon FROM categories ORDER BY position,id').all() as Category[]
  const sites = db.prepare('SELECT id,name,url,categoryId,tags,icon FROM sites ORDER BY position,id DESC')
    .all().map(row => ({ ...row, tags: JSON.parse(String(row.tags)) })) as Site[]
  return { revision, categories, sites }
}
