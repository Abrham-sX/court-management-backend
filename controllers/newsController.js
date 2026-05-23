const { upload } = require('../utils/helpers');

let nextId = 4;

let newsItems = [
  {
    id: 1,
    title: 'New Court Schedule Released',
    summary: 'Court sessions will follow a revised schedule starting next month.',
    content: 'The court will shift to a new schedule starting next month. All lawyers are advised to check the updated calendar.',
    category: 'Schedule',
    image_url: null,
    created_at: new Date('2026-03-20'),
    created_by: 'System',
  },
  {
    id: 2,
    title: 'System Maintenance Notice',
    summary: 'The online portal will be temporarily unavailable for scheduled maintenance.',
    content: 'The online portal will be unavailable on Saturday from 2-4 AM for regular maintenance.',
    category: 'System',
    image_url: null,
    created_at: new Date('2026-04-01'),
    created_by: 'System',
  },
  {
    id: 3,
    title: 'Holiday Closure',
    summary: 'Court offices will close for Labour Day and affected cases will be rescheduled.',
    content: 'The court will be closed on May 1st for Labour Day. All cases scheduled for that day will be rescheduled.',
    category: 'Closure',
    image_url: null,
    created_at: new Date('2026-04-10'),
    created_by: 'System',
  },
];

const clean = (value) => String(value || '').trim();

exports.uploadNewsImage = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

exports.getNews = (req, res) => {
  const sorted = [...newsItems].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(sorted);
};

exports.generateNewsDraft = (req, res) => {
  const topic = clean(req.body.topic);
  const category = clean(req.body.category) || 'Announcement';
  const audience = clean(req.body.audience) || 'court users';
  const tone = clean(req.body.tone) || 'formal';

  if (!topic) {
    return res.status(400).json({ message: 'Topic is required' });
  }

  const title = `${category}: ${topic}`;
  const summary = `${topic} update for ${audience}.`;
  const content = [
    `This ${tone} announcement is to inform ${audience} about ${topic}.`,
    `Please review the details carefully and follow any instructions issued by the court administration.`,
    `For questions or urgent concerns, contact the appropriate court office through the official support channels.`,
  ].join('\n\n');

  res.json({ title, summary, content, category });
};

exports.createNews = (req, res) => {
  const title = clean(req.body.title);
  const summary = clean(req.body.summary);
  const content = clean(req.body.content);
  const category = clean(req.body.category) || 'Announcement';

  if (!title || !content) {
    return res.status(400).json({ message: 'Title and content required' });
  }

  if (req.file && !/\.(jpe?g|png)$/i.test(req.file.originalname)) {
    return res.status(400).json({ message: 'News image must be a JPG or PNG file' });
  }

  const newItem = {
    id: nextId,
    title,
    summary: summary || content.slice(0, 160),
    content,
    category,
    image_url: req.file ? `/uploads/${req.file.filename}` : null,
    created_at: new Date(),
    created_by: req.user?.username || 'Admin',
  };

  nextId += 1;
  newsItems.unshift(newItem);
  res.status(201).json(newItem);
};

exports.deleteNews = (req, res) => {
  const id = Number(req.params.id);
  const existing = newsItems.find((item) => item.id === id);

  if (!existing) {
    return res.status(404).json({ message: 'News item not found' });
  }

  newsItems = newsItems.filter((item) => item.id !== id);
  res.json({ message: 'News item deleted' });
};
