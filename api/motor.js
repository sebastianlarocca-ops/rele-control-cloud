const publishCommand = require('./_mqtt');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const token = req.headers['x-api-secret'];
  if (!token || token !== process.env.API_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { state } = req.body;
  if (state !== 'ON' && state !== 'OFF') {
    return res.status(400).json({ error: 'state must be ON or OFF' });
  }

  try {
    await publishCommand('home/motor', state);
    res.json({ ok: true, topic: 'home/motor', payload: state });
  } catch (err) {
    res.status(500).json({ error: 'Failed to publish', detail: err.message });
  }
}
