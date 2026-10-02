const express = require('express');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Sinopia_2026';
const AUTH_COOKIE_NAME = 'sinopia_session';
const AUTH_TOKEN_VAL = 'sinopia_auth_token_secure_val';

// Determine price database path (Railway Volume or local fallback)
let pricesFilePath = path.join(__dirname, 'prices.json');
if (fs.existsSync('/data') && fs.lstatSync('/data').isDirectory()) {
  pricesFilePath = '/data/prices.json';
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Helper: load prices
function loadPrices() {
  const initialPricesPath = path.join(__dirname, 'prices.json');
  try {
    if (fs.existsSync(initialPricesPath)) {
      const fresh = fs.readFileSync(initialPricesPath, 'utf8');
      if (pricesFilePath !== initialPricesPath) {
        try {
          fs.writeFileSync(pricesFilePath, fresh, 'utf8');
        } catch (wErr) {
          console.error('Error syncing to /data/prices.json:', wErr);
        }
      }
      return JSON.parse(fresh);
    }
  } catch (err) {
    console.error('Error reading prices.json:', err);
  }
  
  return {};
}

// Auth Middleware
function authenticateAdmin(req, res, next) {
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME] === AUTH_TOKEN_VAL) {
    return next();
  }
  res.status(401).json({ success: false, message: 'Unauthorized' });
}

// API Routes
app.get('/api/prices', (req, res) => {
  res.json(loadPrices());
});

app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    // Set cookie valid for 30 days
    res.cookie(AUTH_COOKIE_NAME, AUTH_TOKEN_VAL, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/'
    });
    return res.json({ success: true });
  }
  res.status(400).json({ success: false, message: 'Hatalı şifre' });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME);
  res.json({ success: true });
});

app.post('/api/prices', authenticateAdmin, (req, res) => {
  const newPrices = req.body;
  if (!newPrices || typeof newPrices !== 'object') {
    return res.status(400).json({ success: false, message: 'Geçersiz veri' });
  }
  
  // Basic validation: ensure all values are clean strings
  const cleaned = {};
  for (const [k, v] of Object.entries(newPrices)) {
    cleaned[k] = String(v).replace(/[^\d]/g, ''); // digit-only string representation
  }
  
  try {
    fs.writeFileSync(pricesFilePath, JSON.stringify(cleaned, null, 2), 'utf8');
    return res.json({ success: true });
  } catch (err) {
    console.error('Error saving updated prices:', err);
    return res.status(500).json({ success: false, message: 'Dosya kaydetme hatası' });
  }
});

// Admin redirect helper
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// Serve static files
app.use(express.static(path.join(__dirname)));

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📦 Prices DB path: ${pricesFilePath}`);
});
