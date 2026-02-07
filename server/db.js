const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Could not connect to database', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

db.serialize(() => {
  // Create creator_projects table
  db.run(`CREATE TABLE IF NOT EXISTS creator_projects (
    slug TEXT PRIMARY KEY,
    html_content TEXT,
    last_prompt TEXT,
    telegram_id TEXT,
    version_history TEXT, -- stored as JSON string
    preferred_brain TEXT
  )`, (err) => {
    if (err) {
      console.error('Error creating creator_projects table', err);
    } else {
      console.log('creator_projects table ready');
    }
  });

  // Create chat_history table
  db.run(`CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT,
    role TEXT, -- 'user' or 'ai'
    content TEXT,
    mode TEXT, -- 'chat' or 'build'
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(slug) REFERENCES creator_projects(slug)
  )`, (err) => {
    if (err) {
      console.error('Error creating chat_history table', err);
    } else {
      console.log('chat_history table ready');
    }
  });
});

module.exports = db;
