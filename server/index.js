const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const db = require('./db');
const { architectCore } = require('./architectCore');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());

// Serve static files from the client build (for production)
app.use(express.static(path.join(__dirname, '../client/dist')));


// === API Routes ===

// 1. Verify Password
app.post('/api/verify-password', (req, res) => {
  const { password } = req.body;
  if (password === process.env.ADMIN_PASS) {
    res.json({ success: true });
  } else {
    res.status(401).json({ success: false, message: 'Invalid password' });
  }
});

// 2. Chat Endpoint (Dual-Brain Logic)
app.get('/api/chat/:slug', (req, res) => {
  const { slug } = req.params;
  db.all('SELECT role, content, mode, timestamp FROM chat_history WHERE slug = ? ORDER BY timestamp ASC', [slug], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/chat', async (req, res) => {
  const { slug, provider, mode, content } = req.body;

  if (!slug || !content) {
    return res.status(400).json({ error: 'Slug and content are required' });
  }

  // Fetch project details
  db.get('SELECT * FROM creator_projects WHERE slug = ?', [slug], async (err, project) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    // Fetch chat history
    db.all('SELECT role, content FROM chat_history WHERE slug = ? ORDER BY timestamp ASC', [slug], async (err, history) => {
      if (err) return res.status(500).json({ error: err.message });

      // Save user message
      db.run('INSERT INTO chat_history (slug, role, content, mode) VALUES (?, ?, ?, ?)', [slug, 'user', content, mode]);

      // Call Architect Core
      try {
        const aiResponse = await architectCore({
          provider, // 'gemini' or 'openai'
          mode,     // 'chat' or 'build'
          history,  // Array of { role, content }
          currentCode: project.html_content,
          newInstructions: content
        });

        // Save AI response
        db.run('INSERT INTO chat_history (slug, role, content, mode) VALUES (?, ?, ?, ?)', [slug, 'ai', aiResponse, mode]);

        // If in Build Mode, update project content
        if (mode === 'build') {
            // Check if response contains code block or is raw code.
            // The prompt asks for "raw HTML/Tailwind/JS code with no markdown".
            // So we assume the response IS the code.

            // Update project
            const newVersion = { timestamp: new Date(), content: aiResponse };
            let versionHistory = [];
            try {
                versionHistory = JSON.parse(project.version_history || '[]');
            } catch (e) {}
            versionHistory.push(newVersion);

            db.run('UPDATE creator_projects SET html_content = ?, version_history = ?, last_prompt = ?, preferred_brain = ? WHERE slug = ?',
                [aiResponse, JSON.stringify(versionHistory), content, provider, slug]);
        } else {
            // Update preferred brain only
            db.run('UPDATE creator_projects SET preferred_brain = ? WHERE slug = ?', [provider, slug]);
        }

        res.json({ response: aiResponse });

      } catch (coreError) {
        console.error('Architect Core Error:', coreError);
        res.status(500).json({ error: 'Failed to process request: ' + coreError.message });
      }
    });
  });
});


// === Public Engine Route ===
app.get('/v/:slug', (req, res) => {
  const { slug } = req.params;
  db.get('SELECT html_content FROM creator_projects WHERE slug = ?', [slug], (err, row) => {
    if (err) return res.status(500).send('Internal Server Error');
    if (!row || !row.html_content) return res.status(404).send('Project not found or empty');

    res.send(row.html_content);
  });
});

// === Project Management Routes ===

// List all projects
app.get('/api/projects', (req, res) => {
  db.all('SELECT slug, telegram_id, last_prompt, preferred_brain FROM creator_projects', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get a single project
app.get('/api/projects/:slug', (req, res) => {
  const { slug } = req.params;
  db.get('SELECT * FROM creator_projects WHERE slug = ?', [slug], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Project not found' });
    res.json(row);
  });
});

// Create or Update Project
app.post('/api/projects', (req, res) => {
  const { slug, telegram_id } = req.body;
  if (!slug) return res.status(400).json({ error: 'Slug is required' });

  // Check if project exists
  db.get('SELECT slug FROM creator_projects WHERE slug = ?', [slug], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });

    if (row) {
      // Update
      const sql = 'UPDATE creator_projects SET telegram_id = ? WHERE slug = ?';
      const params = [telegram_id, slug];
      db.run(sql, params, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Project updated', slug });
      });
    } else {
      // Create
      const sql = 'INSERT INTO creator_projects (slug, telegram_id, html_content, version_history, preferred_brain) VALUES (?, ?, ?, ?, ?)';
      const params = [slug, telegram_id, '<!-- New Project -->', '[]', 'gemini'];
      db.run(sql, params, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Project created', slug });
      });
    }
  });
});

// Delete Project
app.delete('/api/projects/:slug', (req, res) => {
  const { slug } = req.params;
  db.run('DELETE FROM creator_projects WHERE slug = ?', [slug], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Project deleted', changes: this.changes });
  });
});

// Undo Project Changes
app.post('/api/projects/:slug/undo', (req, res) => {
  const { slug } = req.params;
  db.get('SELECT version_history FROM creator_projects WHERE slug = ?', [slug], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Project not found' });

    let history = [];
    try { history = JSON.parse(row.version_history || '[]'); } catch (e) {}

    if (history.length === 0) return res.status(400).json({ error: 'No history to undo' });

    history.pop(); // Remove current state
    const previous = history[history.length - 1];
    const newContent = previous ? previous.content : '<!-- New Project -->';

    db.run('UPDATE creator_projects SET html_content = ?, version_history = ? WHERE slug = ?',
      [newContent, JSON.stringify(history), slug], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Undone', html_content: newContent });
    });
  });
});

// Catch-all for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
